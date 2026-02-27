import { useEffect, useState } from 'react'
import type { SpinResult } from '../utils/roulette'
import { formatSats } from '../utils/roulette'

interface ResultOverlayProps {
  result: SpinResult | null
  won: boolean
  payout: number
  txid: string | null
  onDismiss: () => void
}

export default function ResultOverlay({ result, won, payout, txid, onDismiss }: ResultOverlayProps) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (result) {
      const t = setTimeout(() => setVisible(true), 100)
      return () => clearTimeout(t)
    } else {
      setVisible(false)
    }
  }, [result])

  if (!result) return null

  const COLOR_MAP = {
    red: '#c0392b',
    black: '#c8c8c8',
    green: '#27ae60',
  }

  return (
    <div
      style={{
        ...styles.overlay,
        opacity: visible ? 1 : 0,
        transform: visible ? 'scale(1)' : 'scale(0.85)',
      }}
      onClick={onDismiss}
    >
      <div style={styles.card} onClick={e => e.stopPropagation()}>
        {/* Number badge */}
        <div style={{
          ...styles.numberBadge,
          background: `radial-gradient(circle at 40% 35%, ${COLOR_MAP[result.color]}dd, ${COLOR_MAP[result.color]}88)`,
          boxShadow: `0 0 40px ${COLOR_MAP[result.color]}80`,
        }}>
          {result.number}
        </div>

        <div style={styles.colorLabel} data-color={result.color}>
          {result.color.toUpperCase()}
        </div>

        {won ? (
          <div style={styles.winSection}>
            <div style={styles.winText}>YOU WIN!</div>
            <div style={styles.payoutText}>{formatSats(payout)}</div>
          </div>
        ) : (
          <div style={styles.loseSection}>
            <div style={styles.loseText}>Better Luck Next Time</div>
          </div>
        )}

        {txid && (
          <div style={styles.txSection}>
            <div style={styles.txLabel}>On-Chain TX</div>
            <a
              href={`https://testnet.opnet.org/tx/${txid}`}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.txLink}
            >
              {txid.startsWith('demo') ? '[demo] ' : ''}
              {txid.slice(0, 20)}…
            </a>
          </div>
        )}

        <button onClick={onDismiss} style={styles.playAgainBtn}>
          ↺ Play Again
        </button>
      </div>
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.75)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    transition: 'opacity 0.4s ease, transform 0.4s ease',
    backdropFilter: 'blur(4px)',
  },
  card: {
    background: 'linear-gradient(160deg, #1a1208 0%, #0a0702 100%)',
    border: '2px solid rgba(212,175,55,0.5)',
    borderRadius: '20px',
    padding: '40px 48px',
    textAlign: 'center',
    boxShadow: '0 0 60px rgba(212,175,55,0.2), 0 20px 60px rgba(0,0,0,0.8)',
    maxWidth: 380,
    width: '90%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '16px',
  },
  numberBadge: {
    width: 100,
    height: 100,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '3rem',
    fontWeight: 900,
    fontFamily: 'Cinzel Decorative, serif',
    color: '#fff',
    border: '3px solid rgba(255,255,255,0.3)',
  },
  colorLabel: {
    fontFamily: 'Cinzel, serif',
    fontSize: '1rem',
    letterSpacing: '0.2em',
    color: '#a09070',
  },
  winSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
  },
  winText: {
    fontFamily: 'Cinzel Decorative, serif',
    fontSize: '2rem',
    color: '#d4af37',
    textShadow: '0 0 20px #d4af37',
    letterSpacing: '0.1em',
  },
  payoutText: {
    fontFamily: 'Cinzel, serif',
    fontSize: '1.4rem',
    color: '#f7931a',
    fontWeight: 700,
  },
  loseSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  loseText: {
    fontFamily: 'Cinzel, serif',
    fontSize: '1.1rem',
    color: '#8a7a5a',
    letterSpacing: '0.05em',
  },
  txSection: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '4px',
    padding: '10px 16px',
    background: 'rgba(0,0,0,0.3)',
    borderRadius: '8px',
    width: '100%',
  },
  txLabel: {
    fontSize: '0.7rem',
    color: '#8a7a5a',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
  },
  txLink: {
    fontSize: '0.78rem',
    color: '#d4af37',
    fontFamily: 'monospace',
    textDecoration: 'none',
    wordBreak: 'break-all',
  },
  playAgainBtn: {
    background: 'linear-gradient(135deg, #d4af37, #a07820)',
    border: 'none',
    color: '#1a0e00',
    borderRadius: '10px',
    padding: '12px 32px',
    fontFamily: 'Cinzel, serif',
    fontSize: '1rem',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 0 20px rgba(212,175,55,0.4)',
    marginTop: 4,
    transition: 'all 0.2s ease',
  },
}
