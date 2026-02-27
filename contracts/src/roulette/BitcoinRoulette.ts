import { u256 } from '@btc-vision/as-bignum/assembly';
import {
    Address,
    Blockchain,
    BytesWriter,
    Calldata,
    EMPTY_POINTER,
    OP_NET,
    Revert,
    SafeMath,
    StoredBoolean,
    StoredMapU256,
    StoredString,
    StoredU256,
    TransactionOutput,
    U32_BYTE_LENGTH,
    U64_BYTE_LENGTH,
    U256_BYTE_LENGTH,
} from '@btc-vision/btc-runtime/runtime';

import { BetPlacedEvent, SpinResultEvent, PayoutSentEvent } from './events/RouletteEvents';

// ─── Storage pointer slots (module-level, allocated once) ────────────────────
const houseAddressPointer:  u16 = Blockchain.nextPointer; // bech32m string of deployer
const houseBankPointer:     u16 = Blockchain.nextPointer;
const totalBetsPointer:     u16 = Blockchain.nextPointer;
const totalPayoutsPointer:  u16 = Blockchain.nextPointer;
const minBetPointer:        u16 = Blockchain.nextPointer;
const maxBetPointer:        u16 = Blockchain.nextPointer;
const pendingClaimsPointer: u16 = Blockchain.nextPointer;
const pausedPointer:        u16 = Blockchain.nextPointer;

// ─────────────────────────────────────────────────────────────────────────────
//  BitcoinRoulette — European single-zero roulette on OP_NET testnet
//
//  Bet types:
//    0 = straight up  (single number 0-36)  pays 35:1  (returns 36×)
//    1 = red                                pays 1:1   (returns 2×)
//    2 = black                              pays 1:1
//    3 = even                               pays 1:1
//    4 = odd                                pays 1:1
//    5 = low  (1-18)                        pays 1:1
//    6 = high (19-36)                       pays 1:1
//
//  Payment flow:
//    1. Player includes a BTC output to the house p2tr address in their tx.
//    2. Contract reads that output, validates amount, spins the wheel.
//    3. On a win, the owed sats are recorded in pendingClaims on-chain.
//    4. The house calls processClaim() to mark the claim settled after
//       sending the actual BTC to the winner in a separate tx.
// ─────────────────────────────────────────────────────────────────────────────
@final
export class BitcoinRoulette extends OP_NET {
    // ── Bet type constants ──────────────────────────────────────────────────
    private static readonly BET_STRAIGHT: u8 = 0;
    private static readonly BET_RED:      u8 = 1;
    private static readonly BET_BLACK:    u8 = 2;
    private static readonly BET_EVEN:     u8 = 3;
    private static readonly BET_ODD:      u8 = 4;
    private static readonly BET_LOW:      u8 = 5;
    private static readonly BET_HIGH:     u8 = 6;

    // Default bet limits (satoshis)
    private static readonly DEFAULT_MIN_BET: u64 = 1_000;       // 1 000 sats
    private static readonly DEFAULT_MAX_BET: u64 = 1_000_000;   // 1 000 000 sats ≈ 0.01 tBTC

    // ── Persistent storage ──────────────────────────────────────────────────
    // houseAddress: bech32m p2tr string of the deployer, used to validate
    // BTC payments embedded as tx outputs.
    private readonly houseAddress:   StoredString;
    private readonly houseBank:      StoredU256;
    private readonly totalBets:      StoredU256;
    private readonly totalPayouts:   StoredU256;
    private readonly minBet:         StoredU256;
    private readonly maxBet:         StoredU256;
    private readonly pendingClaims:  StoredMapU256;  // address-as-u256 → owed sats
    private readonly paused:         StoredBoolean;

    public constructor() {
        super();
        this.houseAddress  = new StoredString(houseAddressPointer);
        this.houseBank     = new StoredU256(houseBankPointer,    EMPTY_POINTER);
        this.totalBets     = new StoredU256(totalBetsPointer,    EMPTY_POINTER);
        this.totalPayouts  = new StoredU256(totalPayoutsPointer, EMPTY_POINTER);
        this.minBet        = new StoredU256(minBetPointer,       EMPTY_POINTER);
        this.maxBet        = new StoredU256(maxBetPointer,       EMPTY_POINTER);
        this.pendingClaims = new StoredMapU256(pendingClaimsPointer);
        this.paused        = new StoredBoolean(pausedPointer, false);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  Deployment — runs ONCE when the contract is first deployed
    // ─────────────────────────────────────────────────────────────────────────
    public override onDeployment(_calldata: Calldata): void {
        // tx.origin is ExtendedAddress which has p2tr(); tx.sender is plain Address.
        // We store the deployer's taproot address so we can match it against
        // TransactionOutput.to (which is also a bech32m string).
        this.houseAddress.value = Blockchain.tx.origin.p2tr();

        this.minBet.value = u256.fromU64(BitcoinRoulette.DEFAULT_MIN_BET);
        this.maxBet.value = u256.fromU64(BitcoinRoulette.DEFAULT_MAX_BET);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  spin() — place a bet and spin the wheel in a single transaction
    //
    //  The caller must include a BTC output of betAmount sats to the house
    //  taproot address in the same Bitcoin transaction as this contract call.
    // ─────────────────────────────────────────────────────────────────────────
    @method(
        { name: 'betType',  type: ABIDataTypes.UINT8  },
        { name: 'betValue', type: ABIDataTypes.UINT32 },
    )
    @emit('BetPlaced')
    @emit('SpinResult')
    @returns(
        { name: 'outcome', type: ABIDataTypes.UINT32 },
        { name: 'won',     type: ABIDataTypes.BOOL   },
        { name: 'payout',  type: ABIDataTypes.UINT64 },
    )
    public spin(calldata: Calldata): BytesWriter {
        if (this.paused.value) throw new Revert('Contract is paused');

        const betType:  u8  = calldata.readU8();
        const betValue: u32 = calldata.readU32();

        if (betType > 6) throw new Revert('Invalid bet type (must be 0-6)');
        if (betType === BitcoinRoulette.BET_STRAIGHT && betValue > 36) {
            throw new Revert('Straight bet: number must be 0-36');
        }

        // Validate the BTC payment embedded in this transaction
        const betAmount: u64 = this.getPaymentToHouse();
        if (betAmount < this.minBet.value.toU64()) throw new Revert('Bet is below the minimum');
        if (betAmount > this.maxBet.value.toU64()) throw new Revert('Bet exceeds the maximum');

        // Spin the wheel
        const outcome: u32     = this.spinWheel();
        const won:     boolean = this.checkWin(betType, betValue, outcome);
        let   payout:  u64     = 0;

        if (won) {
            payout = this.calculatePayout(betType, betAmount);

            // Record pending claim; house pays it back in a separate tx then
            // calls processClaim() to clear the on-chain record.
            const key:      u256 = BitcoinRoulette.addrToU256(Blockchain.tx.sender);
            const existing: u256 = this.pendingClaims.get(key);
            this.pendingClaims.set(key, SafeMath.add(existing, u256.fromU64(payout)));
            this.totalPayouts.value = SafeMath.add(
                this.totalPayouts.value,
                u256.fromU64(payout),
            );
        }

        this.totalBets.value = SafeMath.add(this.totalBets.value, u256.fromU64(betAmount));

        this.emitEvent(new BetPlacedEvent(Blockchain.tx.sender, betType, betValue, betAmount));
        this.emitEvent(new SpinResultEvent(Blockchain.tx.sender, outcome, won, payout));

        const response: BytesWriter = new BytesWriter(U32_BYTE_LENGTH + 1 + U64_BYTE_LENGTH);
        response.writeU32(outcome);
        response.writeBoolean(won);
        response.writeU64(payout);
        return response;
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  getPendingClaim() — query how many sats are owed to an address
    // ─────────────────────────────────────────────────────────────────────────
    @method({ name: 'account', type: ABIDataTypes.ADDRESS })
    @returns({ name: 'pendingPayout', type: ABIDataTypes.UINT256 })
    public getPendingClaim(calldata: Calldata): BytesWriter {
        const account: Address = calldata.readAddress();
        const key:     u256    = BitcoinRoulette.addrToU256(account);
        const pending: u256    = this.pendingClaims.get(key);

        const response: BytesWriter = new BytesWriter(U256_BYTE_LENGTH);
        response.writeU256(pending);
        return response;
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  processClaim() — house marks a winner's claim as settled (deployer only)
    //
    //  Send the BTC to the winner in a separate transaction, then call this
    //  method to clear the pending claim from the contract's state.
    // ─────────────────────────────────────────────────────────────────────────
    @method({ name: 'winner', type: ABIDataTypes.ADDRESS })
    @emit('PayoutSent')
    public processClaim(calldata: Calldata): BytesWriter {
        this.onlyDeployer(Blockchain.tx.sender);

        const winner: Address = calldata.readAddress();
        const key:    u256    = BitcoinRoulette.addrToU256(winner);
        const amount: u256    = this.pendingClaims.get(key);

        if (amount.isZero()) throw new Revert('No pending claim for this address');

        this.pendingClaims.set(key, u256.Zero);
        this.emitEvent(new PayoutSentEvent(winner, amount));

        return new BytesWriter(0);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  getStats() — read-only contract statistics
    // ─────────────────────────────────────────────────────────────────────────
    @method()
    @returns(
        { name: 'totalBets',    type: ABIDataTypes.UINT256 },
        { name: 'totalPayouts', type: ABIDataTypes.UINT256 },
        { name: 'minBet',       type: ABIDataTypes.UINT64  },
        { name: 'maxBet',       type: ABIDataTypes.UINT64  },
        { name: 'paused',       type: ABIDataTypes.BOOL    },
        { name: 'houseAddress', type: ABIDataTypes.STRING  },
    )
    public getStats(_: Calldata): BytesWriter {
        const addrStr: string = this.houseAddress.value;
        const response: BytesWriter = new BytesWriter(
            U256_BYTE_LENGTH * 2 + U64_BYTE_LENGTH * 2 + 1 + 4 + addrStr.length * 2,
        );
        response.writeU256(this.totalBets.value);
        response.writeU256(this.totalPayouts.value);
        response.writeU64(this.minBet.value.toU64());
        response.writeU64(this.maxBet.value.toU64());
        response.writeBoolean(<boolean>this.paused.value);
        response.writeStringWithLength(addrStr);
        return response;
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  setBetLimits() — update min/max bet in satoshis (deployer only)
    // ─────────────────────────────────────────────────────────────────────────
    @method(
        { name: 'newMin', type: ABIDataTypes.UINT64 },
        { name: 'newMax', type: ABIDataTypes.UINT64 },
    )
    public setBetLimits(calldata: Calldata): BytesWriter {
        this.onlyDeployer(Blockchain.tx.sender);

        const newMin: u64 = calldata.readU64();
        const newMax: u64 = calldata.readU64();

        if (newMin === 0)     throw new Revert('Min bet must be > 0');
        if (newMin >= newMax) throw new Revert('Min must be less than max');

        this.minBet.value = u256.fromU64(newMin);
        this.maxBet.value = u256.fromU64(newMax);

        return new BytesWriter(0);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  setPaused() — pause or unpause betting (deployer only)
    // ─────────────────────────────────────────────────────────────────────────
    @method({ name: 'isPaused', type: ABIDataTypes.BOOL })
    public setPaused(calldata: Calldata): BytesWriter {
        this.onlyDeployer(Blockchain.tx.sender);
        this.paused.value = calldata.readBoolean();
        return new BytesWriter(0);
    }

    // ─────────────────────────────────────────────────────────────────────────
    //  Private helpers
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * Deterministic wheel spin 0-36.
     *
     * Mixes block.number with the last 4 bytes of the sender address.
     * Address extends Uint8Array so we can index directly.
     *
     * NOTE: Not cryptographically secure. For production use a commit-reveal
     * or threshold VRF scheme to prevent miner manipulation.
     */
    private spinWheel(): u32 {
        const blockNum: u64 = Blockchain.block.number;
        const sender:   Address = Blockchain.tx.sender;  // Address extends Uint8Array

        // Pack last 4 bytes of the 32-byte sender address into a u64
        const len: i32 = sender.byteLength;
        let senderEntropy: u64 = 0;
        if (len >= 1) senderEntropy |= u64(sender[len - 1]);
        if (len >= 2) senderEntropy |= u64(sender[len - 2]) << 8;
        if (len >= 3) senderEntropy |= u64(sender[len - 3]) << 16;
        if (len >= 4) senderEntropy |= u64(sender[len - 4]) << 24;

        // Knuth multiplicative hash to spread entropy
        const entropy: u64 = (blockNum * 2654435761) ^ senderEntropy;
        return u32(entropy % 37);
    }

    /** True when betType/betValue wins against the given wheel outcome. */
    private checkWin(betType: u8, betValue: u32, outcome: u32): boolean {
        if (betType === BitcoinRoulette.BET_STRAIGHT) return outcome === betValue;
        if (outcome === 0) return false; // zero (green) loses all outside bets
        switch (betType) {
            case BitcoinRoulette.BET_RED:   return BitcoinRoulette.isRed(outcome);
            case BitcoinRoulette.BET_BLACK: return !BitcoinRoulette.isRed(outcome);
            case BitcoinRoulette.BET_EVEN:  return (outcome & 1) === 0;
            case BitcoinRoulette.BET_ODD:   return (outcome & 1) === 1;
            case BitcoinRoulette.BET_LOW:   return outcome >= 1 && outcome <= 18;
            case BitcoinRoulette.BET_HIGH:  return outcome >= 19 && outcome <= 36;
            default: return false;
        }
    }

    /**
     * European roulette red numbers:
     * 1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36
     */
    @inline
    private static isRed(n: u32): boolean {
        switch (n) {
            case 1: case 3: case 5: case 7: case 9:
            case 12: case 14: case 16: case 18:
            case 19: case 21: case 23: case 25: case 27:
            case 30: case 32: case 34: case 36:
                return true;
            default:
                return false;
        }
    }

    /**
     * Gross payout including the returned stake.
     *   Straight up : 36× (35:1 net)
     *   Outside bets:  2× ( 1:1 net)
     */
    private calculatePayout(betType: u8, betAmount: u64): u64 {
        if (betType === BitcoinRoulette.BET_STRAIGHT) {
            return SafeMath.mul64(betAmount, 36);
        }
        return SafeMath.mul64(betAmount, 2);
    }

    /**
     * Sum all outputs in the current tx going to the house taproot address.
     * TransactionOutput.to is already a bech32m string (or null for OP_RETURN etc.).
     */
    private getPaymentToHouse(): u64 {
        const houseAddr: string            = this.houseAddress.value;
        const outputs:   TransactionOutput[] = Blockchain.tx.outputs;
        let total: u64 = 0;

        for (let i: i32 = 0; i < outputs.length; i++) {
            const out: TransactionOutput = outputs[i];
            if (!out.to) continue;
            if (out.to === houseAddr) {
                total = SafeMath.add64(total, out.value);
            }
        }

        return total;
    }

    /**
     * Convert an Address (32-byte Uint8Array) to u256 for use as a map key.
     * Mirrors the pattern used in OP_721: u256.fromUint8ArrayBE(addr)
     */
    @inline
    private static addrToU256(addr: Address): u256 {
        return u256.fromUint8ArrayBE(addr);
    }
}
