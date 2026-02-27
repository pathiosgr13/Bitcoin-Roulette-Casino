import { useState, useCallback, useEffect, useRef } from 'react'
import { getContract, JSONRpcProvider } from 'opnet'
import { ABIDataTypes } from '@btc-vision/transaction'
import { BitcoinAbiTypes } from 'opnet'
import { networks } from '@btc-vision/bitcoin'
import { spinResultFromNumber, spinWheel, resolveBet } from '../utils/roulette'
import type { SpinResult } from '../utils/roulette'
import type { Bet } from './useOPWallet'

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS as string | undefined
const TESTNET_RPC = 'https://testnet.opnet.org'

// Minimal ABI using root @btc-vision/transaction (avoids contracts/ version mismatch)
const ROULETTE_ABI = [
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
]

export interface SpinReceipt {
  txid: string
  spinResult: SpinResult
  won: boolean
  payout: number   // satoshis
  isDemo: boolean
}

export interface RouletteStats {
  minBet: number
  maxBet: number
  houseAddress: string
  paused: boolean
}

const DEFAULT_STATS: RouletteStats = {
  minBet: 1_000,
  maxBet: 10_000_000,
  houseAddress: '',
  paused: false,
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RouletteContract = any

function getRouletteContract(): RouletteContract | null {
  if (!CONTRACT_ADDRESS) return null
  const provider = new JSONRpcProvider(TESTNET_RPC, networks.testnet)
  return getContract(CONTRACT_ADDRESS, ROULETTE_ABI as never, provider, networks.testnet)
}

// Map frontend bet type + value → contract betType (u8) and betValue (u32)
function encodeBet(bet: Bet): { betType: number; betValue: number } {
  switch (bet.type) {
    case 'number': return { betType: 0, betValue: Number(bet.value) }
    case 'red':    return { betType: 1, betValue: 0 }
    case 'black':  return { betType: 2, betValue: 0 }
    case 'even':   return { betType: 3, betValue: 0 }
    case 'odd':    return { betType: 4, betValue: 0 }
    case 'low':    return { betType: 5, betValue: 0 }
    case 'high':   return { betType: 6, betValue: 0 }
    default:       return { betType: 1, betValue: 0 }
  }
}

export function useRouletteContract() {
  const [stats, setStats] = useState<RouletteStats>(DEFAULT_STATS)
  const [loadingStats, setLoadingStats] = useState(false)
  const contractDeployed = !!(CONTRACT_ADDRESS && CONTRACT_ADDRESS.length > 0)
  const contractRef = useRef<RouletteContract | null>(getRouletteContract())

  const fetchStats = useCallback(async () => {
    const contract = contractRef.current
    if (!contract) return
    setLoadingStats(true)
    try {
      const result = await contract.getStats()
      const p = result.properties
      if (p) {
        setStats({
          minBet: Number(p.minBet),
          maxBet: Number(p.maxBet),
          houseAddress: p.houseAddress ?? '',
          paused: p.paused ?? false,
        })
      }
    } catch (e) {
      console.warn('getStats failed:', e)
    } finally {
      setLoadingStats(false)
    }
  }, [])

  useEffect(() => {
    if (contractDeployed) fetchStats()
  }, [contractDeployed, fetchStats])

  const spin = useCallback(async (
    bet: Bet,
    playerAddress: string,
  ): Promise<SpinReceipt> => {
    // --- Demo mode (no contract deployed) ---
    if (!contractDeployed || !contractRef.current) {
      await new Promise(r => setTimeout(r, 1400))
      const spinResult = spinWheel()
      const { won, payout } = resolveBet(bet.type, bet.value, bet.amount, spinResult)
      return {
        txid: `demo_${Date.now().toString(16)}`,
        spinResult,
        won,
        payout,
        isDemo: true,
      }
    }

    const contract = contractRef.current
    const { betType, betValue } = encodeBet(bet)

    // 1. Simulate call → get outcome + payout from contract
    const callResult = await contract.spin(betType, betValue)

    if (callResult.revert) {
      throw new Error(callResult.revert)
    }

    const p = callResult.properties
    const outcome: number = p.outcome
    const won: boolean = p.won
    const payoutSats: number = Number(p.payout)

    // 2. Sign + broadcast; extraOutputs embeds BTC payment to house in same tx
    const extraOutputs = stats.houseAddress
      ? [{ address: stats.houseAddress, value: BigInt(bet.amount) }]
      : []

    const signed = await callResult.signTransaction({
      signer: null,       // routes through window.opnet.web3 natively
      mldsaSigner: null,
      refundTo: playerAddress,
      network: networks.testnet,
      maximumAllowedSatToSpend: BigInt(bet.amount) * 4n,
      extraOutputs,
    })

    const receipt = await callResult.sendPresignedTransaction(signed)
    const txid: string = receipt.transactionId ?? `pending_${Date.now().toString(16)}`

    return {
      txid,
      spinResult: spinResultFromNumber(outcome),
      won,
      payout: payoutSats,
      isDemo: false,
    }
  }, [contractDeployed, stats.houseAddress])

  return {
    contractDeployed,
    stats,
    loadingStats,
    fetchStats,
    spin,
  }
}
