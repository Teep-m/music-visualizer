import { artHues } from './art.tsx'
import type { Track } from './types.ts'

export interface MediaActions {
  play: () => void
  pause: () => void
  previous: () => void
  next: () => void
  seekTo: (seconds: number) => void
  seekBy: (seconds: number) => void
}

/** Connects hardware media keys and system media controls to the player. Does nothing where unsupported. */
export function bindMediaActions(actions: MediaActions, signal: AbortSignal): void {
  const session = mediaSession()
  if (!session) return

  const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
    ['play', () => actions.play()],
    ['pause', () => actions.pause()],
    ['previoustrack', () => actions.previous()],
    ['nexttrack', () => actions.next()],
    ['seekto', (details) => actions.seekTo(details.seekTime ?? 0)],
    ['seekbackward', () => actions.seekBy(-10)],
    ['seekforward', () => actions.seekBy(10)],
  ]

  for (const [action, handler] of handlers) {
    try {
      session.setActionHandler(action, handler)
    } catch {
      // Browsers that do not know an action throw here; the others still work.
    }
  }

  signal.addEventListener('abort', () => {
    for (const [action] of handlers) {
      try {
        session.setActionHandler(action, null)
      } catch {
        // Nothing to clean up for actions the browser never accepted.
      }
    }
  })
}

export function showTrack(track: Track | undefined, artwork: string | null): void {
  const session = mediaSession()
  if (!session || !track) return

  const sources = artwork ? [{ src: artwork, sizes: '512x512' }] : [{ src: generatedArtwork(track.title), sizes: '512x512', type: 'image/png' }]
  session.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist ?? '',
    album: track.album ?? '',
    artwork: sources,
  })
}

export function showPlayback(playing: boolean, position: number, duration: number): void {
  const session = mediaSession()
  if (!session) return

  session.playbackState = playing ? 'playing' : 'paused'
  if (!Number.isFinite(duration) || duration <= 0) return

  try {
    session.setPositionState({
      duration,
      playbackRate: 1,
      position: Math.min(position, duration),
    })
  } catch {
    // Some browsers reject a position that is not yet loaded.
  }
}

const artworkCache = new Map<string, string>()

/** A square PNG of the generated gradient, for system media controls that need an image. */
function generatedArtwork(seed: string): string {
  const cached = artworkCache.get(seed)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const context = canvas.getContext('2d')
  if (!context) return ''

  const { hue, shifted } = artHues(seed)
  const diagonal = context.createLinearGradient(0, 0, 512, 512)
  diagonal.addColorStop(0, `hsl(${hue} 80% 34%)`)
  diagonal.addColorStop(1, `hsl(${shifted} 88% 12%)`)
  context.fillStyle = diagonal
  context.fillRect(0, 0, 512, 512)

  const glow = context.createRadialGradient(144, 112, 0, 144, 112, 360)
  glow.addColorStop(0, `hsla(${hue}, 95%, 70%, 0.9)`)
  glow.addColorStop(1, `hsla(${hue}, 95%, 70%, 0)`)
  context.fillStyle = glow
  context.fillRect(0, 0, 512, 512)

  const url = canvas.toDataURL('image/png')
  artworkCache.set(seed, url)

  return url
}

function mediaSession(): MediaSession | null {
  return typeof navigator !== 'undefined' && 'mediaSession' in navigator && typeof MediaMetadata !== 'undefined'
    ? navigator.mediaSession
    : null
}
