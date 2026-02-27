import { ABIDataTypes, BitcoinAbiTypes, OP_NET_ABI } from 'opnet';

export const BitcoinRouletteEvents = [
    {
        name: 'BetPlaced',
        values: [
            { name: 'player', type: ABIDataTypes.ADDRESS },
            { name: 'betType', type: ABIDataTypes.UINT8 },
            { name: 'betValue', type: ABIDataTypes.UINT32 },
            { name: 'amount', type: ABIDataTypes.UINT64 },
        ],
        type: BitcoinAbiTypes.Event,
    },
    {
        name: 'SpinResult',
        values: [
            { name: 'player', type: ABIDataTypes.ADDRESS },
            { name: 'outcome', type: ABIDataTypes.UINT32 },
            { name: 'won', type: ABIDataTypes.BOOL },
            { name: 'payout', type: ABIDataTypes.UINT64 },
        ],
        type: BitcoinAbiTypes.Event,
    },
    {
        name: 'PayoutSent',
        values: [
            { name: 'winner', type: ABIDataTypes.ADDRESS },
            { name: 'amount', type: ABIDataTypes.UINT256 },
        ],
        type: BitcoinAbiTypes.Event,
    },
];

export const BitcoinRouletteAbi = [
    {
        name: 'spin',
        inputs: [
            { name: 'betType', type: ABIDataTypes.UINT8 },
            { name: 'betValue', type: ABIDataTypes.UINT32 },
        ],
        outputs: [
            { name: 'outcome', type: ABIDataTypes.UINT32 },
            { name: 'won', type: ABIDataTypes.BOOL },
            { name: 'payout', type: ABIDataTypes.UINT64 },
        ],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'getPendingClaim',
        inputs: [{ name: 'account', type: ABIDataTypes.ADDRESS }],
        outputs: [{ name: 'pendingPayout', type: ABIDataTypes.UINT256 }],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'processClaim',
        inputs: [{ name: 'winner', type: ABIDataTypes.ADDRESS }],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'getStats',
        inputs: [],
        outputs: [
            { name: 'totalBets', type: ABIDataTypes.UINT256 },
            { name: 'totalPayouts', type: ABIDataTypes.UINT256 },
            { name: 'minBet', type: ABIDataTypes.UINT64 },
            { name: 'maxBet', type: ABIDataTypes.UINT64 },
            { name: 'paused', type: ABIDataTypes.BOOL },
            { name: 'houseAddress', type: ABIDataTypes.STRING },
        ],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'setBetLimits',
        inputs: [
            { name: 'newMin', type: ABIDataTypes.UINT64 },
            { name: 'newMax', type: ABIDataTypes.UINT64 },
        ],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    {
        name: 'setPaused',
        inputs: [{ name: 'isPaused', type: ABIDataTypes.BOOL }],
        outputs: [],
        type: BitcoinAbiTypes.Function,
    },
    ...BitcoinRouletteEvents,
    ...OP_NET_ABI,
];

export default BitcoinRouletteAbi;
