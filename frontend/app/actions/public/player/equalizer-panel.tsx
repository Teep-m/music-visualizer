import { css, on } from 'remix/component'

import { BANDS, PRESETS, sanitizeSettings, type EffectSettings } from '../visualizer/audio-effects.ts'
import { formatFrequency, formatGain, formatPan, fillPercent } from './format.ts'
import {
  accent,
  chipStyle,
  eyebrowStyle,
  horizontalRangeStyle,
  hairline,
  rangeStyle,
  toggleStyle,
} from './styles.ts'

const DYNAMICS_OPTIONS = ['off', 'compressor', 'limiter'] as const

export interface EqualizerProps {
  open: boolean
  settings: EffectSettings
  response: string
  onUpdate: (changes: Partial<EffectSettings>) => void
}

export function EqualizerPanel(props: EqualizerProps) {
  const { open, settings, response, onUpdate } = props
  const activePreset =
    Object.keys(PRESETS).find((name) => PRESETS[name].every((gain, index) => gain === settings.gains[index])) ??
    'Custom'

  return (
    <div mix={drawerStyle} data-open={open ? 'true' : 'false'} aria-hidden={open ? undefined : 'true'} inert={!open}>
      <div mix={drawerInnerStyle}>
        <section mix={panelStyle} aria-label="Equalizer">
          <div mix={headerStyle}>
            <span mix={eyebrowStyle}>Equalizer</span>
            <div mix={chipRowStyle}>
              {Object.keys(PRESETS).map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={name === activePreset ? 'true' : 'false'}
                  mix={[
                    chipStyle,
                    on('click', () => {
                      onUpdate({ gains: [...PRESETS[name]] })
                    }),
                  ]}
                >
                  {name}
                </button>
              ))}
            </div>
            <button
              type="button"
              mix={[
                chipStyle,
                on('click', () => {
                  onUpdate(sanitizeSettings(undefined))
                }),
              ]}
            >
              Reset
            </button>
          </div>

          <div mix={bandsStyle}>
            {BANDS.map((frequency, index) => {
              const gain = settings.gains[index]

              return (
                <label key={frequency} mix={bandStyle}>
                  <span mix={readoutStyle}>{formatGain(gain)}</span>
                  <input
                    type="range"
                    min="-12"
                    max="12"
                    step="0.5"
                    value={gain}
                    aria-label={`${formatFrequency(frequency)} Hz`}
                    style={{ '--dir': 'to top', '--fill': fillPercent(gain, -12, 12) }}
                    mix={[
                      rangeStyle,
                      verticalRangeStyle,
                      on('input', (event) => {
                        const gains = [...settings.gains]
                        gains[index] = Number(event.currentTarget.value)
                        onUpdate({ gains })
                      }),
                    ]}
                  />
                  <span mix={readoutStyle}>{formatFrequency(frequency)}</span>
                </label>
              )
            })}
          </div>

          <svg viewBox="0 0 300 80" preserveAspectRatio="none" mix={curveStyle} aria-hidden="true">
            <line x1="0" x2="300" y1="40" y2="40" stroke="rgba(255, 255, 255, 0.12)" />
            <polyline points={response} mix={curveLineStyle} />
          </svg>

          <div mix={controlsStyle}>
            <div mix={fieldStyle}>
              <span>Reverb {Math.round(settings.reverb * 100)}%</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={settings.reverb}
                aria-label="Reverb"
                style={{ '--fill': fillPercent(settings.reverb, 0, 1) }}
                mix={[
                  rangeStyle,
                  horizontalRangeStyle,
                  on('input', (event) => onUpdate({ reverb: Number(event.currentTarget.value) })),
                ]}
              />
            </div>

            <div mix={fieldStyle}>
              <span>Dynamics</span>
              <div mix={chipRowStyle}>
                {DYNAMICS_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={settings.dynamics === option ? 'true' : 'false'}
                    mix={[
                      chipStyle,
                      on('click', () => {
                        onUpdate({ dynamics: option })
                      }),
                    ]}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div mix={fieldStyle}>
              <span>Pan {formatPan(settings.pan)}</span>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.05"
                value={settings.pan}
                aria-label="Pan"
                style={{ '--fill': fillPercent(settings.pan, -1, 1) }}
                mix={[
                  rangeStyle,
                  horizontalRangeStyle,
                  on('input', (event) => onUpdate({ pan: Number(event.currentTarget.value) })),
                ]}
              />
            </div>

            <div mix={fieldStyle}>
              <span>Speed {settings.speed.toFixed(2)}x</span>
              <input
                type="range"
                min="0.5"
                max="1.5"
                step="0.05"
                value={settings.speed}
                aria-label="Speed"
                style={{ '--fill': fillPercent(settings.speed, 0.5, 1.5) }}
                mix={[
                  rangeStyle,
                  horizontalRangeStyle,
                  on('input', (event) => onUpdate({ speed: Number(event.currentTarget.value) })),
                ]}
              />
              <label mix={toggleStyle}>
                <input
                  type="checkbox"
                  checked={settings.keepPitch}
                  mix={on('change', (event) => onUpdate({ keepPitch: event.currentTarget.checked }))}
                />
                Keep pitch
              </label>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

/** Samples the combined response of the EQ bands, in dB, as SVG polyline points. */
export function curvePoints(response: Float32Array<ArrayBuffer>): string {
  return Array.from(response, (db, index) => {
    const x = (index / (response.length - 1)) * 300
    const y = 40 - db * 3

    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
}

const drawerStyle = css({
  display: 'grid',
  gridTemplateRows: '0fr',
  transition: 'grid-template-rows 320ms cubic-bezier(0.2, 0.8, 0.2, 1)',
  '&[data-open="true"]': { gridTemplateRows: '1fr' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
})

const drawerInnerStyle = css({ minHeight: 0, overflow: 'hidden' })

const panelStyle = css({
  display: 'grid',
  gap: '14px',
  margin: '12px 0 0',
  padding: '16px 18px',
  borderRadius: '20px',
  background: 'rgba(14, 16, 24, 0.85)',
  backdropFilter: 'blur(14px)',
  border: `1px solid ${hairline}`,
  opacity: 0,
  transform: 'translateY(10px)',
  transition: 'opacity 240ms ease, transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1)',
  '[data-open="true"] &': { opacity: 1, transform: 'none' },
  '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
})

const headerStyle = css({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '12px',
  flexWrap: 'wrap',
})

const chipRowStyle = css({ display: 'flex', flexWrap: 'wrap', gap: '6px' })

const bandsStyle = css({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-end',
  gap: '6px',
  fontSize: '11px',
  fontVariantNumeric: 'tabular-nums',
})

const bandStyle = css({ display: 'grid', justifyItems: 'center', gap: '6px', minWidth: 0 })

const readoutStyle = css({ opacity: 0.7 })

const verticalRangeStyle = css({
  writingMode: 'vertical-lr',
  direction: 'rtl',
  width: '24px',
  height: '140px',
  '&:focus-visible::-webkit-slider-thumb': {
    boxShadow: `0 0 0 4px color-mix(in oklch, ${accent} 45%, transparent)`,
  },
})

const curveStyle = css({ width: '100%', height: '80px', display: 'block' })

const curveLineStyle = css({
  fill: 'none',
  stroke: accent,
  strokeWidth: 2,
  vectorEffect: 'non-scaling-stroke',
  filter: `drop-shadow(0 0 6px color-mix(in oklch, ${accent} 70%, transparent))`,
})

const controlsStyle = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: '16px',
  '@media (max-width: 900px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
})

const fieldStyle = css({ display: 'grid', gap: '6px', fontSize: '12px', alignContent: 'start' })
