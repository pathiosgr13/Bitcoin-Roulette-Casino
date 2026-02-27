import { useState, useCallback, useEffect } from 'react'

export interface OPWalletState {
  connected: boolean
  address: string | null
  balance: number  // in tBTC satoshis
  network: string
  connecting: boolean
  error: string | null
}

declare global {
  interface Window {
    opnet?: {
      // OP_WALLET uses requestAccounts() — there is no .connect() method
      requestAccounts: () => Promise<string[]>
      getAccounts: () => Promise<string[]>
      getBalance: () => Promise<{ confirmed: number; unconfirmed: number; total: number }>
      getNetwork: () => Promise<string>
      signPsbt: (psbtHex: string, opts?: { autoFinalized?: boolean }) => Promise<string>
      pushPsbt: (psbtHex: string) => Promise<string>
      signAndBroadcast: (psbt: string) => Promise<{ txid: string }>
      web3?: { signInteraction: (params: unknown) => Promise<unknown> }
      on: (event: string, cb: (...args: unknown[]) => void) => void
      removeListener: (event: string, cb: (...args: unknown[]) => void) => void
    }
    unisat?: {
      requestAccounts: () => Promise<string[]>
      getBalance: () => Promise<{ confirmed: number; unconfirmed: number; total: number }>
      getNetwork: () => Promise<string>
      signPsbt: (psbtHex: string, opts?: { autoFinalized?: boolean }) => Promise<string>
      pushPsbt: (psbtHex: string) => Promise<string>
      on: (event: string, cb: (...args: unknown[]) => void) => void
      removeListener: (event: string, cb: (...args: unknown[]) => void) => void
    }
  }
}

export type BetType = 'number' | 'red' | 'black' | 'even' | 'odd' | 'low' | 'high'

export interface Bet {
  type: BetType
  value: number | string
  amount: number // satoshis
}

function getWalletProvider() {
  if (window.opnet) return 'opnet'
  if (window.unisat) return 'unisat'
  return null
}

export function useOPWallet() {
  const [state, setState] = useState<OPWalletState>({
    connected: false,
    address: null,
    balance: 0,
    network: 'testnet',
    connecting: false,
    error: null,
  })

  const connect = useCallback(async () => {
    setState(s => ({ ...s, connecting: true, error: null }))
    try {
      const provider = getWalletProvider()

      if (provider === 'opnet' && window.opnet) {
        // OP_WALLET exposes requestAccounts(), not connect()
        const accounts = await window.opnet.requestAccounts()
        const network = await window.opnet.getNetwork()
        const bal = await window.opnet.getBalance()
        setState({
          connected: true,
          address: accounts[0],
          balance: bal.confirmed,
          network,
          connecting: false,
          error: null,
        })
      } else if (provider === 'unisat' && window.unisat) {
        const accounts = await window.unisat.requestAccounts()
        const bal = await window.unisat.getBalance()
        const network = await window.unisat.getNetwork()
        setState({
          connected: true,
          address: accounts[0],
          balance: bal.confirmed,
          network,
          connecting: false,
          error: null,
        })
      } else {
        // Demo mode — simulate wallet for testing
        await new Promise(r => setTimeout(r, 800))
        setState({
          connected: true,
          address: 'tb1qmockopnet0000000000000000000000demo',
          balance: 100_000_000, // 1 tBTC in sats
          network: 'testnet',
          connecting: false,
          error: null,
        })
      }
    } catch (err: unknown) {
      setState(s => ({
        ...s,
        connecting: false,
        error: err instanceof Error ? err.message : 'Failed to connect wallet',
      }))
    }
  }, [])

  const disconnect = useCallback(() => {
    setState({
      connected: false,
      address: null,
      balance: 0,
      network: 'testnet',
      connecting: false,
      error: null,
    })
  }, [])

  const refreshBalance = useCallback(async () => {
    if (!state.connected || !state.address) return
    try {
      const provider = getWalletProvider()
      if (provider === 'opnet' && window.opnet) {
        const bal = await window.opnet.getBalance()
        setState(s => ({ ...s, balance: bal.confirmed }))
      } else if (provider === 'unisat' && window.unisat) {
        const bal = await window.unisat.getBalance()
        setState(s => ({ ...s, balance: bal.confirmed }))
      }
    } catch { /* ignore */ }
  }, [state.connected, state.address])

  // Listen for account changes
  useEffect(() => {
    const provider = getWalletProvider()
    if (!provider) return

    const handleChange = () => { disconnect() }

    if (provider === 'unisat' && window.unisat) {
      window.unisat.on('accountsChanged', handleChange)
      return () => window.unisat?.removeListener('accountsChanged', handleChange)
    }
    if (provider === 'opnet' && window.opnet) {
      window.opnet.on('accountsChanged', handleChange)
      return () => window.opnet?.removeListener('accountsChanged', handleChange)
    }
  }, [disconnect])

  return { ...state, connect, disconnect, refreshBalance }
}
