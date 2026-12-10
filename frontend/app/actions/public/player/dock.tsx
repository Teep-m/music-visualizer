import { css, on } from 'remix/component'

import { EQUALIZER_PATH, FULLSCREEN_PATH, MUTED_PATH, NEXT_PATH, PAUSE_PATH, PLAY_PATH, PREVIOUS_PATH, REPEAT_PATH, SHUFFLE_PATH, THEATER_PATH, VOLUME_PATH, icon } from './icons.tsx'
import { TrackArt } from './art.tsx'
import { Seekbar } from './seekbar.tsx'
import { fillPercent, formatTime } from './format.ts'
import { eyebrowStyle, hairline, horizontalRangeStyle, iconButtonStyle, playButtonStyle, rangeStyle, tipStyle } from './styles.ts'
import type { RepeatMode } from './queue.ts'
import type { Track } from './types.ts'

export interface DockProps {
  track: Track | undefined
  coverSrc: string | null
  playing: boolean
  position: number
  duration: number
  volume: number
  muted: boolean
  equalizerOpen: boolean
  theater: boolean
  shuffle: boolean
  repeat: RepeatMode
  onPrevious: () => void
  onTogglePlayback: () => void
  onNext: () => void
  onSeek: (seconds: number) => void
  peaks: Float32Array | null
  bindSeek: (node: HTMLCanvasElement) => void
  onVolume: (volume: number) => void
  onToggleMute: () => void
  onToggleEqualizer: () => void
  onToggleTheater: () => void
  onToggleShuffle: () => void
  onCycleRepeat: () => void
  onFullscreen: () => void
  onOpenHelp: () => void
}

export function Dock(props: DockProps) {
  const { track, playing, position, duration, volume, shuffle, repeat } = props
  const repeatLabel = `Repeat: ${repeat}`

  return (
    <footer mix={dockStyle}>
      <div mix={nowStyle}>
        {TrackArt({ track, src: props.coverSrc, size: 44 })}
        <div mix={nowTextStyle}>
          <p mix={[eyebrowStyle, ellipsisStyle]}>{track ? 'Now playing' : 'Nothing playing'}</p>
          <p mix={[titleStyle, ellipsisStyle]}>{track?.title ?? 'Pick a track from the library'}</p>
          <p mix={[mutedStyle, ellipsisStyle]}>{track?.artist ?? ''}</p>
        </div>
      </div>

      <div mix={transportStyle}>
        <button
          type="button"
          aria-label="Shuffle"
          aria-pressed={shuffle ? 'true' : 'false'}
          data-tip={shuffle ? 'Shuffle: on' : 'Shuffle: off'}
          mix={[iconButtonStyle, tipStyle, on('click', props.onToggleShuffle)]}
        >
          {icon(SHUFFLE_PATH, { stroke: true })}
        </button>
        <button
          type="button"
          aria-label="Previous"
          data-tip="Previous"
          mix={[iconButtonStyle, tipStyle, on('click', props.onPrevious)]}
        >
          {icon(PREVIOUS_PATH)}
        </button>
        <button
          type="button"
          aria-label={playing ? 'Pause' : 'Play'}
          data-tip={playing ? 'Pause' : 'Play'}
          mix={[iconButtonStyle, playButtonStyle, tipStyle, on('click', props.onTogglePlayback)]}
        >
          {icon(playing ? PAUSE_PATH : PLAY_PATH)}
        </button>
        <button type="button" aria-label="Next" data-tip="Next" mix={[iconButtonStyle, tipStyle, on('click', props.onNext)]}>
          {icon(NEXT_PATH)}
        </button>
        <button
          type="button"
          aria-label={repeatLabel}
          aria-pressed={repeat === 'off' ? 'false' : 'true'}
          data-tip={repeatLabel}
          mix={[iconButtonStyle, tipStyle, on('click', props.onCycleRepeat)]}
        >
          {icon(REPEAT_PATH, { stroke: true })}
          {repeat === 'one' ? <span mix={repeatOneStyle}>1</span> : null}
        </button>
      </div>

      <div mix={timelineStyle}>
        <span>{formatTime(position)}</span>
        {Seekbar({ position, duration, peaks: props.peaks, onSeek: props.onSeek, bind: props.bindSeek })}
        <span>{formatTime(duration)}</span>
      </div>

      <div mix={utilityStyle}>
        <div mix={volumeStyle}>
          <button
            type="button"
            aria-label={props.muted ? 'Unmute' : 'Mute'}
            aria-pressed={props.muted ? 'true' : 'false'}
            data-tip={props.muted ? 'Unmute (M)' : 'Mute (M)'}
            mix={[iconButtonStyle, tipStyle, on('click', props.onToggleMute)]}
          >
            {icon(props.muted ? MUTED_PATH : VOLUME_PATH, { stroke: true })}
          </button>
          <input
            type="range"
            aria-label="Volume"
            min="0"
            max="1"
            step="0.01"
            value={props.muted ? 0 : volume}
            style={{ '--fill': fillPercent(props.muted ? 0 : volume, 0, 1) }}
            mix={[
              rangeStyle,
              horizontalRangeStyle,
              on('input', (event) => {
                props.onVolume(Number(event.currentTarget.value))
              }),
            ]}
          />
        </div>

        <button
          type="button"
          aria-label="Equalizer"
          aria-pressed={props.equalizerOpen ? 'true' : 'false'}
          data-tip="Equalizer (E)"
          mix={[iconButtonStyle, tipStyle, on('click', props.onToggleEqualizer)]}
        >
          {icon(EQUALIZER_PATH, { stroke: true })}
        </button>

        <button
          type="button"
          aria-label="Theater mode"
          aria-pressed={props.theater ? 'true' : 'false'}
          data-tip="Theater (T)"
          mix={[iconButtonStyle, tipStyle, on('click', props.onToggleTheater)]}
        >
          {icon(THEATER_PATH, { stroke: true })}
        </button>

        <button
          type="button"
          aria-label="Fullscreen"
          data-tip="Fullscreen (F)"
          mix={[iconButtonStyle, tipStyle, on('click', props.onFullscreen)]}
        >
          {icon(FULLSCREEN_PATH, { stroke: true })}
        </button>

        <button
          type="button"
          aria-label="Keyboard shortcuts"
          data-tip="Shortcuts (?)"
          mix={[iconButtonStyle, tipStyle, helpButtonStyle, on('click', props.onOpenHelp)]}
        >
          ?
        </button>
      </div>
    </footer>
  )
}

const dockStyle = css({
  position: 'relative',
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 240px) auto minmax(0, 1fr) auto',
  alignItems: 'center',
  gap: '18px',
  padding: '14px 18px',
  borderRadius: '20px',
  background: 'rgba(14, 16, 24, 0.72)',
  backdropFilter: 'blur(14px)',
  border: `1px solid ${hairline}`,
  boxShadow: '0 24px 60px -30px rgba(0, 0, 0, 0.8)',
  transition: 'opacity 320ms ease',
  '[data-idle="true"] &': { opacity: 0, pointerEvents: 'none' },
  '@media (max-width: 900px)': {
    gridTemplateColumns: 'minmax(0, 1fr) auto',
    gridTemplateAreas: '"now controls" "seek seek" "utility utility"',
    gap: '12px',
    padding: '12px 14px',
  },
  // Phones give the track its own row, so the title is not squeezed beside the transport.
  '@media (max-width: 600px)': {
    gridTemplateColumns: 'minmax(0, 1fr)',
    gridTemplateAreas: '"now" "controls" "seek" "utility"',
  },
})

const repeatOneStyle = css({
  position: 'absolute',
  top: '6px',
  right: '6px',
  fontSize: '9px',
  lineHeight: 1,
  fontWeight: 700,
})

const nowStyle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  minWidth: 0,
  '@media (max-width: 900px)': { gridArea: 'now' },
})

const nowTextStyle = css({ display: 'grid', gap: '2px', minWidth: 0 })

const ellipsisStyle = css({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', margin: 0 })

const titleStyle = css({ margin: 0, fontSize: '14px', fontWeight: 700 })

const mutedStyle = css({ margin: 0, fontSize: '12px', opacity: 0.6 })

const transportStyle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  '@media (max-width: 900px)': { gridArea: 'controls', justifySelf: 'center' },
})

const timelineStyle = css({
  display: 'grid',
  gridTemplateColumns: 'auto minmax(0, 1fr) auto',
  alignItems: 'center',
  gap: '10px',
  fontSize: '12px',
  fontVariantNumeric: 'tabular-nums',
  opacity: 0.85,
  '@media (max-width: 900px)': { gridArea: 'seek' },
})

const utilityStyle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  '@media (max-width: 900px)': { gridArea: 'utility' },
})

const volumeStyle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '190px',
  opacity: 0.85,
  '@media (max-width: 900px)': { width: 'auto', flex: '1 1 auto' },
})

const helpButtonStyle = css({ fontSize: '15px', fontWeight: 700 })

