import { formatSats, formatShortAddr } from '../utils/roulette'

interface WalletPanelProps {
  connected: boolean
  address: string | null
  balance: number
  network: string
  connecting: boolean
  onConnect: () => void
  onDisconnect: () => void
  lastTxid?: string | null
}

export default function WalletPanel({
  connected, address, balance, network,
  connecting, onConnect, onDisconnect, lastTxid
}: WalletPanelProps) {
  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <span style={styles.btcIcon}>₿</span>
        <span style={styles.title}>OP_NET Wallet</span>
        <span style={{
          ...styles.badge,
          background: connected ? 'rgba(39,174,96,0.2)' : 'rgba(180,60,30,0.2)',
          color: connected ? '#27ae60' : '#c0392b',
          border: `1px solid ${connected ? '#27ae60' : '#c0392b'}`,
        }}>
          {connected ? '● LIVE' : '○ OFF'}
        </span>
      </div>

      {connected && address ? (
        <div style={styles.info}>
          <div style={styles.row}>
            <span style={styles.label}>Address</span>
            <span style={styles.value} title={address}>{formatShortAddr(address)}</span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Balance</span>
            <span style={{ ...styles.value, color: '#f7931a', fontWeight: 700 }}>
              {formatSats(balance)}
            </span>
          </div>
          <div style={styles.row}>
            <span style={styles.label}>Network</span>
            <span style={{ ...styles.value, color: '#d4af37' }}>{network}</span>
          </div>

          {lastTxid && (
            <div style={styles.txRow}>
              <span style={styles.label}>Last TX</span>
              <a
                href={`https://testnet.opnet.org/tx/${lastTxid}`}
                target="_blank"
                rel="noopener noreferrer"
                style={styles.txLink}
                title={lastTxid}
              >
                {lastTxid.startsWith('demo') ? '(demo) ' : ''}
                {lastTxid.slice(0, 12)}…
              </a>
            </div>
          )}

          <button onClick={onDisconnect} style={styles.disconnectBtn}>
            Disconnect
          </button>
        </div>
      ) : (
        <div style={styles.connectSection}>
          <p style={styles.hint}>
            Connect your <strong style={{ color: '#d4af37' }}>OP_WALLET</strong> or{' '}
            <strong style={{ color: '#d4af37' }}>UniSat</strong> to play with real tBTC.
          </p>
          <p style={{ ...styles.hint, fontSize: '0.72rem', marginTop: 4 }}>
            No wallet detected? Demo mode enabled.
          </p>
          <button
            onClick={onConnect}
            disabled={connecting}
            style={{
              ...styles.connectBtn,
              opacity: connecting ? 0.7 : 1,
              cursor: connecting ? 'wait' : 'pointer',
            }}
          >
            {connecting ? (
              <span>Connecting<span style={styles.dots}>...</span></span>
            ) : (
              <span>⚡ Connect Wallet</span>
            )}
          </button>
        </div>
      )}
    </div>
  )
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    background: 'linear-gradient(160deg, #120d04 0%, #0a0702 100%)',
    border: '1px solid rgba(212,175,55,0.35)',
    borderRadius: '12px',
    padding: '16px',
    boxShadow: '0 4px 24px rgba(0,0,0,0.6)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '12px',
  },
  btcIcon: {
    fontSize: '1.4rem',
    color: '#f7931a',
  },
  title: {
    fontFamily: 'Cinzel Decorative, serif',
    fontSize: '0.85rem',
    color: '#d4af37',
    flex: 1,
  },
  badge: {
    fontSize: '0.65rem',
    padding: '2px 7px',
    borderRadius: '20px',
    fontFamily: 'monospace',
    letterSpacing: '0.05em',
  },
  info: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  txRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  label: {
    fontSize: '0.72rem',
    color: '#8a7a5a',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  value: {
    fontSize: '0.82rem',
    color: '#f0e6c8',
    fontFamily: 'monospace',
  },
  txLink: {
    fontSize: '0.75rem',
    color: '#d4af37',
    fontFamily: 'monospace',
    textDecoration: 'none',
    borderBottom: '1px dotted #d4af37',
  },
  disconnectBtn: {
    marginTop: 8,
    background: 'rgba(180,60,30,0.15)',
    border: '1px solid rgba(180,60,30,0.4)',
    color: '#c0392b',
    borderRadius: '6px',
    padding: '6px 12px',
    cursor: 'pointer',
    fontFamily: 'Cinzel, serif',
    fontSize: '0.75rem',
    width: '100%',
  },
  connectSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  hint: {
    fontSize: '0.78rem',
    color: '#8a7a5a',
    lineHeight: 1.5,
  },
  connectBtn: {
    background: 'linear-gradient(135deg, #d4af37, #a07820)',
    border: 'none',
    color: '#1a0e00',
    borderRadius: '8px',
    padding: '10px 16px',
    fontFamily: 'Cinzel, serif',
    fontSize: '0.85rem',
    fontWeight: 700,
    boxShadow: '0 0 16px rgba(212,175,55,0.4)',
    transition: 'all 0.2s ease',
    marginTop: 4,
  },
  dots: {
    display: 'inline-block',
    animation: 'none',
  },
}
