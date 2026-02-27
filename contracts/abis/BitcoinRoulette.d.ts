import { Address, AddressMap, ExtendedAddressMap, SchnorrSignature } from '@btc-vision/transaction';
import { CallResult, OPNetEvent, IOP_NETContract } from 'opnet';

// ------------------------------------------------------------------
// Event Definitions
// ------------------------------------------------------------------
export type BetPlacedEvent = {
    readonly player: Address;
    readonly betType: number;
    readonly betValue: number;
    readonly amount: bigint;
};
export type SpinResultEvent = {
    readonly player: Address;
    readonly outcome: number;
    readonly won: boolean;
    readonly payout: bigint;
};
export type PayoutSentEvent = {
    readonly winner: Address;
    readonly amount: bigint;
};

// ------------------------------------------------------------------
// Call Results
// ------------------------------------------------------------------

/**
 * @description Represents the result of the spin function call.
 */
export type Spin = CallResult<
    {
        outcome: number;
        won: boolean;
        payout: bigint;
    },
    OPNetEvent<BetPlacedEvent | SpinResultEvent>[]
>;

/**
 * @description Represents the result of the getPendingClaim function call.
 */
export type GetPendingClaim = CallResult<
    {
        pendingPayout: bigint;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the processClaim function call.
 */
export type ProcessClaim = CallResult<{}, OPNetEvent<PayoutSentEvent>[]>;

/**
 * @description Represents the result of the getStats function call.
 */
export type GetStats = CallResult<
    {
        totalBets: bigint;
        totalPayouts: bigint;
        minBet: bigint;
        maxBet: bigint;
        paused: boolean;
        houseAddress: string;
    },
    OPNetEvent<never>[]
>;

/**
 * @description Represents the result of the setBetLimits function call.
 */
export type SetBetLimits = CallResult<{}, OPNetEvent<never>[]>;

/**
 * @description Represents the result of the setPaused function call.
 */
export type SetPaused = CallResult<{}, OPNetEvent<never>[]>;

// ------------------------------------------------------------------
// IBitcoinRoulette
// ------------------------------------------------------------------
export interface IBitcoinRoulette extends IOP_NETContract {
    spin(betType: number, betValue: number): Promise<Spin>;
    getPendingClaim(account: Address): Promise<GetPendingClaim>;
    processClaim(winner: Address): Promise<ProcessClaim>;
    getStats(): Promise<GetStats>;
    setBetLimits(newMin: bigint, newMax: bigint): Promise<SetBetLimits>;
    setPaused(isPaused: boolean): Promise<SetPaused>;
}
