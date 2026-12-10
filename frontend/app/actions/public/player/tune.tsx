import { css, on, ref } from 'remix/component'

import { VISUALIZERS } from '../visualizer/effects.ts'
import { THEME_NAMES, type ThemeName } from '../visualizer/theme.ts'
import { BEAT_CHOICES } from './prefs.ts'
import { fillPercent } from './format.ts'
import { dialogHeadStyle, dialogStyle, dialogTitleStyle, type HelpDialogProps } from './overlays.tsx'
import { chipStyle, horizontalRangeStyle, iconButtonStyle, rangeStyle, sectionTitleStyle } from './styles.ts'

export interface TuneProps extends HelpDialogProps {
  theme: ThemeName
  sensitivity: number
  smoothing: number
  autoSwitch: boolean
  autoSwitchBeats: number
  onTheme: (theme: ThemeName) => void
  onSensitivity: (value: number) => void
  onSmoothing: (value: number) => void
  onAutoSwitchBeats: (beats: number) => void
}

/** Visual tuning: colour theme, how strongly the spectrum responds, how smooth it is, and how often to switch. */
export function TunePanel(props: TuneProps) {
  return (
    <dialog mix={[dialogStyle, ref((node) => props.bind(node))]} aria-labelledby="tune-title">
      <div mix={dialogHeadStyle}>
        <h2 id="tune-title" mix={dialogTitleStyle}>
          Tune
        </h2>
        <button type="button" aria-label="Close" mix={[iconButtonStyle, on('click', () => props.close())]}>
          ✕
        </button>
      </div>

      <div mix={sectionStyle}>
        <h3 mix={sectionTitleStyle}>Theme</h3>
        <div mix={chipRowStyle}>
          {THEME_NAMES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={props.theme === name ? 'true' : 'false'}
              mix={[chipStyle, on('click', () => props.onTheme(name))]}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div mix={sectionStyle}>
        <label mix={sliderRowStyle}>
          <span mix={sectionTitleStyle}>Sensitivity</span>
          <span mix={valueStyle}>×{props.sensitivity.toFixed(2)}</span>
          <input
            type="range"
            min="0.5"
            max="2"
            step="0.05"
            value={props.sensitivity}
            style={{ '--fill': fillPercent(props.sensitivity, 0.5, 2) }}
            mix={[
              rangeStyle,
              horizontalRangeStyle,
              on('input', (event) => props.onSensitivity(Number(event.currentTarget.value))),
            ]}
          />
        </label>
        <p mix={hintStyle}>Scales how far the spectrum moves. Beat and pitch detection stay the same.</p>
      </div>

      <div mix={sectionStyle}>
        <label mix={sliderRowStyle}>
          <span mix={sectionTitleStyle}>Smoothing</span>
          <span mix={valueStyle}>{Math.round(props.smoothing * 100)}%</span>
          <input
            type="range"
            min="0"
            max="0.95"
            step="0.05"
            value={props.smoothing}
            style={{ '--fill': fillPercent(props.smoothing, 0, 0.95) }}
            mix={[rangeStyle, horizontalRangeStyle, on('input', (event) => props.onSmoothing(Number(event.currentTarget.value)))]}
          />
        </label>
      </div>

      <div mix={sectionStyle}>
        <h3 mix={sectionTitleStyle}>Auto-switch every</h3>
        <div mix={chipRowStyle}>
          {BEAT_CHOICES.map((beats) => (
            <button
              key={beats}
              type="button"
              aria-pressed={props.autoSwitchBeats === beats ? 'true' : 'false'}
              mix={[chipStyle, on('click', () => props.onAutoSwitchBeats(beats))]}
            >
              {beats} beats
            </button>
          ))}
        </div>
        <p mix={hintStyle}>{props.autoSwitch ? 'Auto-switch is on.' : 'Turn on Auto-switch in the library panel to use this.'}</p>
      </div>
    </dialog>
  )
}

export interface GalleryProps extends HelpDialogProps {
  current: number
  bindPreview: (index: number, node: HTMLCanvasElement) => void
  onChoose: (index: number) => void
}

/** Every visualizer drawn live in a small tile. Pick one to switch to it. */
export function GalleryPanel(props: GalleryProps) {
  return (
    <dialog mix={[dialogStyle, ref((node) => props.bind(node))]} aria-labelledby="gallery-title">
      <div mix={dialogHeadStyle}>
        <h2 id="gallery-title" mix={dialogTitleStyle}>
          Visualizers
        </h2>
        <button type="button" aria-label="Close" mix={[iconButtonStyle, on('click', () => props.close())]}>
          ✕
        </button>
      </div>

      <div mix={tilesStyle}>
        {VISUALIZERS.map((item, index) => (
          <button
            key={item.name}
            type="button"
            aria-pressed={props.current === index ? 'true' : 'false'}
            mix={[tileStyle, on('click', () => props.onChoose(index))]}
          >
            <canvas mix={[tileCanvasStyle, ref((node) => props.bindPreview(index, node))]} aria-hidden="true" />
            <span mix={tileLabelStyle}>{item.name}</span>
          </button>
        ))}
      </div>
      <p mix={hintStyle}>Live previews, so they show what is playing right now.</p>
    </dialog>
  )
}

const sectionStyle = css({ display: 'grid', gap: '8px', marginBottom: '18px' })

const chipRowStyle = css({ display: 'flex', flexWrap: 'wrap', gap: '8px' })

const sliderRowStyle = css({ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: '10px' })

const valueStyle = css({ fontSize: '12px', opacity: 0.7, fontVariantNumeric: 'tabular-nums' })

const hintStyle = css({ margin: 0, fontSize: '12px', opacity: 0.55 })

const tilesStyle = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: '12px',
  marginBottom: '12px',
  '@media (max-width: 640px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
})

const tileStyle = css({
  display: 'grid',
  gap: '6px',
  padding: '6px',
  borderRadius: '14px',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  background: 'rgba(255, 255, 255, 0.03)',
  color: 'inherit',
  font: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'border-color 160ms ease, transform 160ms ease',
  '&:hover': { transform: 'translateY(-1px)' },
  '&[aria-pressed="true"]': { borderColor: 'var(--accent)' },
  '&:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '2px' },
})

const tileCanvasStyle = css({
  display: 'block',
  width: '100%',
  aspectRatio: '16 / 9',
  borderRadius: '9px',
  background: '#000',
})

const tileLabelStyle = css({ fontSize: '12px', opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' })
