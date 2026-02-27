export const ROULETTE_NUMBERS = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36,
  11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9,
  22, 18, 29, 7, 28, 12, 35, 3, 26,
]

const RED_NUMBERS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36])

export function getColor(n: number): 'red' | 'black' | 'green' {
  if (n === 0) return 'green'
  return RED_NUMBERS.has(n) ? 'red' : 'black'
}

export interface SpinResult {
  number: number
  color: 'red' | 'black' | 'green'
  wheelIndex: number   // position in ROULETTE_NUMBERS array
  finalAngle: number   // final rotation angle in degrees
}

export function spinWheel(): SpinResult {
  const number = Math.floor(Math.random() * 37) // 0–36
  return spinResultFromNumber(number)
}

export function spinResultFromNumber(number: number): SpinResult {
  const color = getColor(number)
  const wheelIndex = ROULETTE_NUMBERS.indexOf(number)
  const pocketAngle = (360 / 37) * wheelIndex
  const extraSpins = (5 + Math.floor(Math.random() * 4)) * 360
  const finalAngle = extraSpins + pocketAngle
  return { number, color, wheelIndex, finalAngle }
}

export interface BetResult {
  won: boolean
  payout: number  // in satoshis (includes original stake if win)
}

export function resolveBet(
  betType: string,
  betValue: number | string,
  betAmount: number,
  result: SpinResult
): BetResult {
  const { number, color } = result

  switch (betType) {
    case 'number': {
      const won = number === Number(betValue)
      return { won, payout: won ? betAmount * 36 : 0 }
    }
    case 'red':
    case 'black': {
      const won = color === betType
      return { won, payout: won ? betAmount * 2 : 0 }
    }
    case 'even': {
      const won = number !== 0 && number % 2 === 0
      return { won, payout: won ? betAmount * 2 : 0 }
    }
    case 'odd': {
      const won = number !== 0 && number % 2 !== 0
      return { won, payout: won ? betAmount * 2 : 0 }
    }
    case 'low': {  // 1–18
      const won = number >= 1 && number <= 18
      return { won, payout: won ? betAmount * 2 : 0 }
    }
    case 'high': {  // 19–36
      const won = number >= 19 && number <= 36
      return { won, payout: won ? betAmount * 2 : 0 }
    }
    default:
      return { won: false, payout: 0 }
  }
}

export function formatSats(sats: number): string {
  if (sats >= 100_000_000) return `${(sats / 100_000_000).toFixed(4)} tBTC`
  if (sats >= 1_000) return `${(sats / 1_000).toFixed(0)}k sats`
  return `${sats} sats`
}

export function formatShortAddr(addr: string): string {
  if (!addr) return ''
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`
}
