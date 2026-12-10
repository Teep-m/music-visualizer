const MIN_INTERVAL_SECONDS = 0.25
const MAX_INTERVAL_SECONDS = 2
const MIN_BPM = 70
const MAX_BPM = 180
const MIN_BEATS = 3

/**
 * Estimates tempo from the times of recent beats. The median interval resists the odd
 * false beat, and the result is folded into 70–180 BPM so half-time and double-time read naturally.
 */
export function estimateBpm(beatTimes: readonly number[]): number | null {
  const intervals: number[] = []
  for (let i = 1; i < beatTimes.length; i++) {
    const interval = beatTimes[i] - beatTimes[i - 1]
    if (interval >= MIN_INTERVAL_SECONDS && interval <= MAX_INTERVAL_SECONDS) intervals.push(interval)
  }
  if (beatTimes.length < MIN_BEATS || intervals.length < MIN_BEATS - 1) return null

  const sorted = [...intervals].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  let bpm = 60 / median
  while (bpm < MIN_BPM) bpm *= 2
  while (bpm >= MAX_BPM) bpm /= 2

  return Math.round(bpm)
}
