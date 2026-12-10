import type { Track } from './types.ts'

export type RepeatMode = 'off' | 'all' | 'one'

export const REPEAT_MODES: readonly RepeatMode[] = ['off', 'all', 'one']

export interface QueueState {
  count: number
  current: number
  /** The play order as library indices, or null to play in library order. */
  order: number[] | null
  repeat: RepeatMode
}

export function libraryOrder(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index)
}

/** A random order that starts with `first`, so turning shuffle on keeps the current track playing. */
export function shuffledOrder(count: number, first: number, random: () => number = Math.random): number[] {
  const rest = libraryOrder(count).filter((index) => index !== first)

  for (let index = rest.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1))
    ;[rest[index], rest[swap]] = [rest[swap], rest[index]]
  }

  return first >= 0 && first < count ? [first, ...rest] : rest
}

/** The library index one step forward or back, or null at the end of the queue unless repeat is `all`. */
export function trackAt(state: QueueState, step: 1 | -1): number | null {
  const order = state.order ?? libraryOrder(state.count)
  if (order.length === 0) return null

  const position = order.indexOf(state.current)
  if (position < 0) return step === 1 ? order[0] : order[order.length - 1]

  const target = position + step
  if (target >= 0 && target < order.length) return order[target]
  if (state.repeat !== 'all') return null

  return order[(target + order.length) % order.length]
}

/** The next tracks in play order, for the "Up next" list. */
export function upNext(state: QueueState, limit: number): number[] {
  const order = state.order ?? libraryOrder(state.count)
  const position = order.indexOf(state.current)
  if (position < 0) return order.slice(0, limit)

  const after = order.slice(position + 1)
  const wrapped = state.repeat === 'all' ? order.slice(0, position + 1) : []

  return [...after, ...wrapped].slice(0, limit)
}

/** Library indices whose title or artist contains every word of the query. */
export function filterLibrary(tracks: readonly Pick<Track, 'title' | 'artist'>[], query: string): number[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)

  return tracks.flatMap((track, index) => {
    const text = `${track.title} ${track.artist ?? ''}`.toLowerCase()

    return words.every((word) => text.includes(word)) ? [index] : []
  })
}

export function nextRepeatMode(mode: RepeatMode): RepeatMode {
  return REPEAT_MODES[(REPEAT_MODES.indexOf(mode) + 1) % REPEAT_MODES.length]
}
