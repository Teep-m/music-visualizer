export const PEAK_BUCKETS = 400
/** Tracks bigger than this are not decoded for a waveform: decoding would cost too much memory. */
export const MAX_DECODE_BYTES = 150 * 1024 * 1024
const CACHE_KEY = 'visualizer.peaks'
const CACHE_LIMIT = 40

/**
 * Reduces decoded audio to one peak per bucket, scaled so the loudest bucket is 1.
 * Each bucket keeps the largest absolute sample across all channels, so short transients still show.
 */
export function reducePeaks(channels: readonly Float32Array[], buckets: number): Float32Array {
  const peaks = new Float32Array(buckets)
  const length = channels[0]?.length ?? 0
  if (length === 0 || buckets <= 0) return peaks

  const size = length / buckets
  let top = 0
  for (let bucket = 0; bucket < buckets; bucket++) {
    const start = Math.floor(bucket * size)
    const end = Math.min(length, Math.max(start + 1, Math.floor((bucket + 1) * size)))
    let peak = 0
    for (const channel of channels) {
      for (let index = start; index < end; index++) {
        const value = Math.abs(channel[index])
        if (value > peak) peak = value
      }
    }
    peaks[bucket] = peak
    if (peak > top) top = peak
  }

  if (top > 0) {
    for (let bucket = 0; bucket < buckets; bucket++) peaks[bucket] /= top
  }

  return peaks
}

export function canDecode(sizeBytes: number): boolean {
  return sizeBytes <= MAX_DECODE_BYTES
}

export function peaksKey(track: { id: string; size: number; modified: number }): string {
  return `${track.id}:${track.size}:${track.modified}`
}

/** Stores peaks as 0–255 integers to keep the cache small. Corrupt entries are dropped. */
export function readPeaksCache(storage: Pick<Storage, 'getItem'> | undefined): Map<string, Float32Array> {
  const cache = new Map<string, Float32Array>()
  try {
    const raw = storage?.getItem(CACHE_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    if (typeof parsed !== 'object' || parsed === null) return cache

    for (const [key, value] of Object.entries(parsed)) {
      if (Array.isArray(value) && value.length === PEAK_BUCKETS && value.every((item) => typeof item === 'number')) {
        cache.set(key, Float32Array.from(value, (item) => Math.min(255, Math.max(0, item)) / 255))
      }
    }
  } catch {
    // An unreadable cache is ignored, and the waveforms are simply decoded again.
  }

  return cache
}

export function writePeaksCache(storage: Pick<Storage, 'setItem'> | undefined, cache: Map<string, Float32Array>): void {
  const entries = [...cache.entries()].slice(-CACHE_LIMIT)
  const data: Record<string, number[]> = {}
  for (const [key, peaks] of entries) data[key] = Array.from(peaks, (value) => Math.round(value * 255))
  try {
    storage?.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    // A full quota only means the cache is not saved.
  }
}

let decoder: OfflineAudioContext | null = null

/** Fetches and decodes a track, then reduces it to peaks. The decoded buffer is dropped right after. */
export async function loadPeaks(url: string, signal: AbortSignal): Promise<Float32Array> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const bytes = await response.arrayBuffer()
  decoder ??= new OfflineAudioContext(1, 1, 44100)
  const buffer = await decoder.decodeAudioData(bytes)
  const channels: Float32Array[] = []
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) channels.push(buffer.getChannelData(channel))

  return reducePeaks(channels, PEAK_BUCKETS)
}
