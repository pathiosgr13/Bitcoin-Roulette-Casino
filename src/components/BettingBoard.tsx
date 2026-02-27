import { useState } from 'react'
import { getColor } from '../utils/roulette'
import type { BetType } from '../hooks/useOPWallet'

export interface PlacedBet {
  type: BetType
  value: number | string
  label: string
  amount: number
}

interface BettingBoardProps {
  onBetChange: (bet: PlacedBet | null) => void
  currentBet: PlacedBet | null
  disabled: boolean
  chipAmount: number
  onChipChange: (amount: number) => void
}

const CHIP_OPTIONS = [1000, 5000, 10000, 50000, 100000] // satoshis

function chipLabel(sats: number) {
  if (sats >= 100_000) return `${sats / 100_000} tBTC×10⁻¹`
  if (sats >= 1_000) return `${sats / 1_000}k`
  return `${sats}`
}

const OUTSIDE_BETS: { type: BetType; label: string; value: string | number; color?: string }[] = [
  { type: 'low', label: '1–18', value: 'low' },
  { type: 'even', label: 'EVEN', value: 'even' },
  { type: 'red', label: 'RED', value: 'red', color: 'red' },
  { type: 'black', label: 'BLACK', value: 'black', color: 'black' },
  { type: 'odd', label: 'ODD', value: 'odd' },
  { type: 'high', label: '19–36', value: 'high' },
]

export default function BettingBoard({ onBetChange, currentBet, disabled, chipAmount, onChipChange }: BettingBoardProps) {
  const [hovered, setHovered] = useState<string | null>(null)

  function selectBet(type: BetType, value: number | string, label: string) {
    if (disabled) return
    if (currentBet?.type === type && currentBet?.value === value) {
      onBetChange(null)
    } else {
      onBetChange({ type, value, label, amount: chipAmount })
    }
  }

  function isSelected(type: BetType, value: number | string) {
    return currentBet?.type === type && currentBet?.value === value
  }

  return (
    <div style={styles.board}>
      {/* Chip selector */}
      <div style={styles.chipRow}>
        {CHIP_OPTIONS.map(amt => (
          <button
            key={amt}
            onClick={() => onChipChange(amt)}
            style={{
              ...styles.chip,
              background: chipAmount === amt
                ? 'radial-gradient(circle at 40% 35%, #f0d060, #d4af37 60%, #a07820)'
                : 'radial-gradient(circle at 40% 35%, #555, #333 60%, #111)',
              boxShadow: chipAmount === amt
                ? '0 0 12px #d4af37, 0 2px 8px rgba(0,0,0,0.8)'
                : '0 2px 6px rgba(0,0,0,0.6)',
              transform: chipAmount === amt ? 'scale(1.15)' : 'scale(1)',
              color: chipAmount === amt ? '#1a0e00' : '#d4af37',
            }}
          >
            {chipLabel(amt)}
          </button>
        ))}
      </div>

      {/* Zero */}
      <div style={styles.grid}>
        <button
          style={{
            ...styles.cell,
            ...styles.zeroCell,
            ...(isSelected('number', 0) ? styles.selected : {}),
            ...(hovered === 'n0' ? styles.hoverCell : {}),
          }}
          onClick={() => selectBet('number', 0, '0')}
          onMouseEnter={() => setHovered('n0')}
          onMouseLeave={() => setHovered(null)}
          disabled={disabled}
        >
          0
        </button>

        {/* Numbers 1–36 in 3 columns */}
        <div style={styles.numberGrid}>
          {Array.from({ length: 36 }, (_, i) => i + 1).map(n => {
            const c = getColor(n)
            const sel = isSelected('number', n)
            const hov = hovered === `n${n}`
            return (
              <button
                key={n}
                style={{
                  ...styles.cell,
                  background: sel
                    ? '#d4af37'
                    : c === 'red' ? '#8b0000' : '#111',
                  color: sel ? '#1a0e00' : '#fff',
                  boxShadow: sel
                    ? '0 0 10px #d4af37'
                    : hov ? '0 0 8px rgba(255,255,255,0.3)' : undefined,
                  transform: hov || sel ? 'scale(1.08)' : undefined,
                  border: sel ? '2px solid #f0d060' : '1px solid rgba(212,175,55,0.25)',
                }}
                onClick={() => selectBet('number', n, String(n))}
                onMouseEnter={() => setHovered(`n${n}`)}
                onMouseLeave={() => setHovered(null)}
                disabled={disabled}
              >
                {n}
              </button>
            )
          })}
        </div>
      </div>

      {/* Outside bets */}
      <div style={styles.outsideRow}>
        {OUTSIDE_BETS.map(({ type, label, value, color }) => {
          const sel = isSelected(type, value)
          return (
            <button
              key={String(value)}
              style={{
                ...styles.outsideBtn,
                background: sel
                  ? '#d4af37'
                  : color === 'red' ? '#6b0000'
                  : color === 'black' ? '#0d0d0d'
                  : 'rgba(20,15,5,0.8)',
                color: sel ? '#1a0e00' : '#f0e6c8',
                border: sel ? '2px solid #f0d060' : '1px solid rgba(212,175,55,0.3)',
                boxShadow: sel ? '0 0 12px #d4af37' : undefined,
              }}
              onClick={() => selectBet(type, value, label)}
              onMouseEnter={() => setHovered(String(value))}
              onMouseLeave={() => setHovered(null)}
              disabled={disabled}
            >
              {color === 'red' && <span style={{ marginRight: 4 }}>🔴</span>}
              {color === 'black' && <span style={{ marginRight: 4 }}>⚫</span>}
              {label}
            </button>
          )
        })}
      </div>

      {currentBet && (
        <div style={styles.betSummary}>
          Bet: <strong style={{ color: '#d4af37' }}>{currentBet.label}</strong> —{' '}
          <strong style={{ color: '#f7931a' }}>{(currentBet.amount / 1000).toFixed(0)}k sats</strong>
          <button onClick={() => onBetChange(null)} style={styles.clearBtn} disabled={disabled}>✕</button>
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  board: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    padding: '14px',
    background: 'linear-gradient(160deg, #0d2510 0%, #081508 100%)',
    border: '1px solid rgba(212,175,55,0.3)',
    borderRadius: '12px',
    boxShadow: 'inset 0 0 40px rgba(0,0,0,0.5)',
    userSelect: 'none',
  },
  chipRow: {
    display: 'flex',
    gap: '8px',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  chip: {
    width: 52,
    height: 52,
    borderRadius: '50%',
    border: '3px solid rgba(212,175,55,0.6)',
    cursor: 'pointer',
    fontFamily: 'Cinzel, serif',
    fontSize: '0.65rem',
    fontWeight: 700,
    transition: 'all 0.2s ease',
  },
  grid: {
    display: 'flex',
    gap: '4px',
  },
  zeroCell: {
    background: '#1a6b1a',
    color: '#fff',
    width: 32,
    flexShrink: 0,
    writingMode: 'vertical-rl',
    textAlign: 'center',
  },
  numberGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(12, 1fr)',
    gap: '3px',
    flex: 1,
  },
  cell: {
    height: 38,
    borderRadius: '4px',
    border: '1px solid rgba(212,175,55,0.25)',
    cursor: 'pointer',
    fontFamily: 'Cinzel, serif',
    fontSize: '0.72rem',
    fontWeight: 600,
    transition: 'all 0.15s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    background: '#d4af37',
    color: '#1a0e00',
    border: '2px solid #f0d060',
    boxShadow: '0 0 10px #d4af37',
  },
  hoverCell: {
    transform: 'scale(1.08)',
  },
  outsideRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(6, 1fr)',
    gap: '4px',
  },
  outsideBtn: {
    padding: '8px 4px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontFamily: 'Cinzel, serif',
    fontSize: '0.68rem',
    fontWeight: 700,
    transition: 'all 0.15s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  betSummary: {
    textAlign: 'center',
    fontSize: '0.82rem',
    color: '#a09070',
    padding: '6px',
    background: 'rgba(0,0,0,0.3)',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
  },
  clearBtn: {
    background: 'none',
    border: 'none',
    color: '#8a5a5a',
    cursor: 'pointer',
    fontSize: '0.9rem',
    padding: '0 4px',
    marginLeft: 4,
  },
}
