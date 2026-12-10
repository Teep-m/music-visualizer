import { css, on } from 'remix/component'

import type { Track } from './types.ts'

/** The two hues of a track's generated art, derived from its title so each song keeps its look. */
export function artHues(seed: string): { hue: number; shifted: number } {
  const hue = hash(seed) % 360

  return { hue, shifted: (hue + 48) % 360 }
}

export function artGradient(seed: string): string {
  const { hue, shifted } = artHues(seed)

  return [
    `radial-gradient(circle at 28% 22%, hsl(${hue} 95% 70%), transparent 58%)`,
    `linear-gradient(140deg, hsl(${hue} 80% 34%), hsl(${shifted} 88% 12%))`,
  ].join(', ')
}

function hash(text: string): number {
  let value = 0
  for (const character of text) {
    value = (value * 31 + (character.codePointAt(0) ?? 0)) >>> 0
  }

  return value
}

interface TrackArtProps {
  track: Track | undefined
  src: string | null
  size: number
}

export function TrackArt(props: TrackArtProps) {
  const { track, src, size } = props

  return (
    <span
      mix={artStyle}
      style={{ width: `${size}px`, height: `${size}px`, background: artGradient(track?.title ?? 'visualizer') }}
    >
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          mix={[
            imageStyle,
            on('error', (event) => {
              event.currentTarget.hidden = true
            }),
          ]}
        />
      ) : null}
    </span>
  )
}

const artStyle = css({
  position: 'relative',
  flex: 'none',
  display: 'block',
  overflow: 'hidden',
  borderRadius: '10px',
  boxShadow: '0 10px 24px -12px rgba(0, 0, 0, 0.7), inset 0 0 0 1px rgba(255, 255, 255, 0.08)',
})

const imageStyle = css({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
})
