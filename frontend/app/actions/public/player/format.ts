export function formatTime(seconds: number): string {
  const whole = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const rest = String(whole % 60).padStart(2, '0')

  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}

export function formatFrequency(hz: number): string {
  return hz >= 1000 ? `${hz / 1000}k` : `${hz}`
}

export function formatGain(db: number): string {
  return `${db > 0 ? '+' : ''}${db.toFixed(1)}`
}

export function formatPan(pan: number): string {
  if (pan === 0) return 'C'
  const amount = Math.round(Math.abs(pan) * 100)

  return pan < 0 ? `L${amount}` : `R${amount}`
}

/** The filled share of a range input, for the `--fill` custom property that paints its track. */
export function fillPercent(value: number, min: number, max: number): string {
  const share = max === min ? 0 : ((value - min) / (max - min)) * 100

  return `${Math.min(100, Math.max(0, share)).toFixed(2)}%`
}
