import {
    Address,
    BytesWriter,
    NetEvent,
} from '@btc-vision/btc-runtime/runtime';
import { u256 } from '@btc-vision/as-bignum/assembly';

// ─────────────────────────────────────────────────────────────────────────────
//  BetPlaced — emitted when a player submits a bet
// ─────────────────────────────────────────────────────────────────────────────
@final
export class BetPlacedEvent extends NetEvent {
    constructor(
        player: Address,
        betType: u8,
        betValue: u32,
        amount: u64,
    ) {
        // 32 (address) + 1 (betType) + 4 (betValue) + 8 (amount)
        const data: BytesWriter = new BytesWriter(45);
        data.writeAddress(player);
        data.writeU8(betType);
        data.writeU32(betValue);
        data.writeU64(amount);
        super('BetPlaced', data);
    }
}

// ─────────────────────────────────────────────────────────────────────────────
//  SpinResult — emitted with the wheel outcome after each spin
// ─────────────────────────────────────────────────────────────────────────────
@final
export class SpinResultEvent extends NetEvent {
    constructor(
        player: Address,
        outcome: u32,
        won: boolean,
        payout: u64,
    ) {
        // 32 (address) + 4 (outcome) + 1 (won) + 8 (payout)
        const data: BytesWriter = new BytesWriter(45);
        data.writeAddress(player);
        data.writeU32(outcome);
        data.writeBoolean(won);
        data.writeU64(payout);
        super('SpinResult', data);
    }
}

// ─────────────────────────────────────────────────────────────────────────────
//  PayoutSent — emitted by house when a claim is processed
// ─────────────────────────────────────────────────────────────────────────────
@final
export class PayoutSentEvent extends NetEvent {
    constructor(winner: Address, amount: u256) {
        // 32 (address) + 32 (u256 amount)
        const data: BytesWriter = new BytesWriter(64);
        data.writeAddress(winner);
        data.writeU256(amount);
        super('PayoutSent', data);
    }
}
