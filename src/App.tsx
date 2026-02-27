import { useState, useCallback, useRef } from 'react'
import RouletteWheel3D from './components/RouletteWheel3D'
import BettingBoard from './components/BettingBoard'
import WalletPanel from './components/WalletPanel'
import ResultOverlay from './components/ResultOverlay'
import { useOPWallet } from './hooks/useOPWallet'
import { useRouletteContract } from './hooks/useRouletteContract'
import type { SpinResult } from './utils/roulette'
import type { PlacedBet } from './components/BettingBoard'

type GameState = 'idle' | 'betting' | 'spinning' | 'result'

export default function App() {
  const wallet = useOPWallet()
  const roulette = useRouletteContract()

  const [gameState, setGameState] = useState<GameState>('idle')
  const [currentBet, setCurrentBet] = useState<PlacedBet | null>(null)
  const [chipAmount, setChipAmount] = useState(10_000)
  const [spinResult, setSpinResult] = useState<SpinResult | null>(null)
  const [wonAmount, setWonAmount] = useState(0)
  const [didWin, setDidWin] = useState(false)
  const [targetAngle, setTargetAngle] = useState(0)
  const [txid, setTxid] = useState<string | null>(null)
  const [lastTxid, setLastTxid] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState('')
  const spinTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleSpin = useCallback(async () => {
    if (!wallet.connected) {
      setStatusMsg('Please connect your wallet first.')
      return
    }
    if (!currentBet) {
      setStatusMsg('Please place a bet on the board first.')
      return
    }
    if (currentBet.amount > wallet.balance) {
      setStatusMsg('Insufficient balance for this bet.')
      return
    }

    const label = roulette.contractDeployed ? 'Broadcasting to OP_NET...' : 'Spinning (demo mode)...'
    setStatusMsg(label)
    setGameState('spinning')

    try {
      const receipt = await roulette.spin(
        { type: currentBet.type, value: currentBet.value, amount: currentBet.amount },
        wallet.address ?? '',
      )

      setTxid(receipt.txid)
      setLastTxid(receipt.txid)

      // Animate wheel to the on-chain outcome
      setTargetAngle(receipt.spinResult.finalAngle)
      setSpinResult(receipt.spinResult)

      if (spinTimer.current) clearTimeout(spinTimer.current)
      spinTimer.current = setTimeout(() => {
        setDidWin(receipt.won)
        setWonAmount(receipt.payout)
        setStatusMsg(receipt.won ? `You won ${receipt.payout} sats!` : 'Better luck next time.')
        setGameState('result')
        wallet.refreshBalance()
      }, 5000)
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : 'Transaction failed.')
      setGameState('betting')
    }
  }, [wallet, currentBet])

  const handleDismissResult = useCallback(() => {
    setGameState('betting')
    setSpinResult(null)
    setCurrentBet(null)
    setStatusMsg('')
    setTxid(null)
  }, [])

  const canSpin = wallet.connected && !!currentBet && gameState !== 'spinning'

  return (
    <div style={styles.root}>
      {/* Background ambiance */}
      <div style={styles.bgGlow} />
      <div style={styles.bgPattern} />

      {/* Header */}
      <header style={styles.header}>
        <div style={styles.logo}>
          <span style={styles.logoBtc}>₿</span>
          <div>
            <div style={styles.logoTitle}>Bitcoin Roulette</div>
            <div style={styles.logoSub}>Powered by OP_NET Testnet</div>
          </div>
        </div>
        <div style={styles.headerRight}>
          {wallet.connected && (
            <div style={styles.balancePill}>
              <span style={{ color: '#f7931a' }}>₿</span>{' '}
              {(wallet.balance / 100_000_000).toFixed(6)} tBTC
            </div>
          )}
        </div>
      </header>

      {/* Main layout */}
      <main style={styles.main}>
        {/* Left sidebar */}
        <aside style={styles.sidebar}>
          <WalletPanel
            connected={wallet.connected}
            address={wallet.address}
            balance={wallet.balance}
            network={wallet.network}
            connecting={wallet.connecting}
            onConnect={wallet.connect}
            onDisconnect={wallet.disconnect}
            lastTxid={lastTxid}
          />

          {wallet.error && (
            <div style={styles.errorBox}>{wallet.error}</div>
          )}

          <div style={styles.oddsBox}>
            <div style={styles.oddsTitle}>Payouts</div>
            {[
              ['Single number', '35:1'],
              ['Red / Black', '1:1'],
              ['Even / Odd', '1:1'],
              ['1–18 / 19–36', '1:1'],
            ].map(([label, odds]) => (
              <div key={label} style={styles.oddsRow}>
                <span style={styles.oddsLabel}>{label}</span>
                <span style={styles.oddsValue}>{odds}</span>
              </div>
            ))}
          </div>
        </aside>

        {/* Center — 3D wheel */}
        <section style={styles.wheelSection}>
          <div style={styles.wheelContainer}>
            <RouletteWheel3D
              targetAngle={targetAngle}
              spinning={gameState === 'spinning'}
            />
          </div>

          {statusMsg && (
            <div style={styles.statusBar}>{statusMsg}</div>
          )}

          <button
            onClick={handleSpin}
            disabled={!canSpin}
            style={{
              ...styles.spinBtn,
              opacity: canSpin ? 1 : 0.5,
              cursor: canSpin ? 'pointer' : 'not-allowed',
              animation: canSpin ? 'glow-pulse 2s infinite' : 'none',
            }}
          >
            {gameState === 'spinning' ? '⟳ Spinning...' : '🎰 SPIN'}
          </button>
        </section>

        {/* Right sidebar — betting board */}
        <aside style={styles.rightSide}>
          <div style={styles.sectionTitle}>Place Your Bet</div>
          <BettingBoard
            onBetChange={setCurrentBet}
            currentBet={currentBet}
            disabled={gameState === 'spinning'}
            chipAmount={chipAmount}
            onChipChange={setChipAmount}
          />
          {!wallet.connected && (
            <div style={styles.connectHint}>
              Connect wallet to enable betting
            </div>
          )}
        </aside>
      </main>

      {/* Result overlay */}
      {gameState === 'result' && spinResult && (
        <ResultOverlay
          result={spinResult}
          won={didWin}
          payout={wonAmount}
          txid={txid}
          onDismiss={handleDismissResult}
        />
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  root: {
    width: '100vw',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: '#0a0704',
    overflow: 'hidden',
    position: 'relative',
  },
  bgGlow: {
    position: 'absolute',
    top: '20%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: 600,
    height: 600,
    background: 'radial-gradient(circle, rgba(212,175,55,0.06) 0%, transparent 70%)',
    pointerEvents: 'none',
    zIndex: 0,
  },
  bgPattern: {
    position: 'absolute',
    inset: 0,
    backgroundImage: `
      repeating-linear-gradient(
        45deg,
        rgba(212,175,55,0.015) 0px,
        rgba(212,175,55,0.015) 1px,
        transparent 1px,
        transparent 40px
      )
    `,
    pointerEvents: 'none',
    zIndex: 0,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 24px',
    borderBottom: '1px solid rgba(212,175,55,0.2)',
    background: 'rgba(10,7,4,0.9)',
    backdropFilter: 'blur(10px)',
    zIndex: 10,
    flexShrink: 0,
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  logoBtc: {
    fontSize: '2rem',
    color: '#f7931a',
    textShadow: '0 0 20px #f7931a80',
  },
  logoTitle: {
    fontFamily: 'Cinzel Decorative, serif',
    fontSize: '1.1rem',
    color: '#d4af37',
    letterSpacing: '0.05em',
  },
  logoSub: {
    fontSize: '0.68rem',
    color: '#8a7a5a',
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  balancePill: {
    background: 'rgba(247,147,26,0.1)',
    border: '1px solid rgba(247,147,26,0.3)',
    borderRadius: '20px',
    padding: '4px 14px',
    fontSize: '0.85rem',
    color: '#f0e6c8',
    fontFamily: 'monospace',
  },
  main: {
    display: 'flex',
    flex: 1,
    gap: '16px',
    padding: '16px',
    overflow: 'hidden',
    zIndex: 1,
    position: 'relative',
  },
  sidebar: {
    width: 240,
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    overflowY: 'auto',
  },
  errorBox: {
    background: 'rgba(192,57,43,0.15)',
    border: '1px solid rgba(192,57,43,0.4)',
    borderRadius: '8px',
    padding: '10px 12px',
    fontSize: '0.78rem',
    color: '#e74c3c',
  },
  oddsBox: {
    background: 'linear-gradient(160deg, #120d04 0%, #0a0702 100%)',
    border: '1px solid rgba(212,175,55,0.25)',
    borderRadius: '12px',
    padding: '14px',
  },
  oddsTitle: {
    fontFamily: 'Cinzel Decorative, serif',
    fontSize: '0.8rem',
    color: '#d4af37',
    marginBottom: '10px',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
  },
  oddsRow: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '5px 0',
    borderBottom: '1px solid rgba(212,175,55,0.1)',
  },
  oddsLabel: { fontSize: '0.75rem', color: '#8a7a5a' },
  oddsValue: { fontSize: '0.75rem', color: '#d4af37', fontWeight: 700 },
  wheelSection: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '14px',
    minWidth: 0,
  },
  wheelContainer: {
    width: '100%',
    flex: 1,
    borderRadius: '16px',
    overflow: 'hidden',
    border: '1px solid rgba(212,175,55,0.2)',
    boxShadow: '0 0 40px rgba(212,175,55,0.08)',
    minHeight: 0,
  },
  statusBar: {
    background: 'rgba(0,0,0,0.5)',
    border: '1px solid rgba(212,175,55,0.2)',
    borderRadius: '8px',
    padding: '8px 20px',
    fontSize: '0.82rem',
    color: '#d4af37',
    textAlign: 'center',
    maxWidth: 400,
    width: '100%',
  },
  spinBtn: {
    background: 'linear-gradient(135deg, #d4af37 0%, #a07820 50%, #d4af37 100%)',
    backgroundSize: '200% 200%',
    border: 'none',
    color: '#1a0e00',
    borderRadius: '12px',
    padding: '14px 48px',
    fontFamily: 'Cinzel Decorative, serif',
    fontSize: '1.1rem',
    fontWeight: 900,
    letterSpacing: '0.1em',
    boxShadow: '0 0 20px rgba(212,175,55,0.4), 0 4px 20px rgba(0,0,0,0.5)',
    transition: 'all 0.2s ease',
    textTransform: 'uppercase',
  },
  rightSide: {
    width: 380,
    flexShrink: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    overflowY: 'auto',
  },
  sectionTitle: {
    fontFamily: 'Cinzel Decorative, serif',
    fontSize: '0.85rem',
    color: '#d4af37',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    textAlign: 'center',
  },
  connectHint: {
    textAlign: 'center',
    fontSize: '0.75rem',
    color: '#8a7a5a',
    padding: '8px',
    background: 'rgba(0,0,0,0.2)',
    borderRadius: '6px',
    border: '1px dashed rgba(212,175,55,0.2)',
  },
}
