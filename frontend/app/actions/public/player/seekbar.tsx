import { css, on, ref } from 'remix/component'

import { formatTime } from './format.ts'

export interface SeekbarProps {
  position: number
  duration: number
  peaks: Float32Array | null
  onSeek: (seconds: number) => void
  bind: (node: HTMLCanvasElement) => void
}

/** A waveform that doubles as the seek control. The played part is drawn in the accent colour. */
export function Seekbar(props: SeekbarProps) {
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(props.duration)}
      aria-valuenow={Math.round(props.position)}
      aria-valuetext={`${formatTime(props.position)} of ${formatTime(props.duration)}`}
      mix={[
        seekStyle,
        on('pointerdown', (event) => {
          if (!props.duration) return
          event.currentTarget.setPointerCapture(event.pointerId)
          props.onSeek(fractionOf(event.currentTarget, event) * props.duration)
        }),
        on('pointermove', (event) => {
          const target = event.currentTarget
          updateTooltip(target, event, props.duration)
          if (target.hasPointerCapture(event.pointerId) && props.duration) {
            props.onSeek(fractionOf(target, event) * props.duration)
          }
        }),
        on('pointerenter', (event) => setTooltipVisible(event.currentTarget, true)),
        on('pointerleave', (event) => setTooltipVisible(event.currentTarget, false)),
        on('keydown', (event) => {
          const step = event.shiftKey ? 15 : 5
          let next: number | null = null
          if (event.key === 'ArrowLeft') next = props.position - step
          else if (event.key === 'ArrowRight') next = props.position + step
          else if (event.key === 'Home') next = 0
          else if (event.key === 'End') next = props.duration
          if (next === null || !props.duration) return

          event.preventDefault()
          props.onSeek(Math.min(props.duration, Math.max(0, next)))
        }),
      ]}
    >
      <canvas mix={[waveStyle, ref((node) => props.bind(node))]} aria-hidden="true" />
      <span mix={tooltipStyle} data-seek-tip="" aria-hidden="true">
        0:00
      </span>
    </div>
  )
}

/**
 * Paints the waveform, with the part before `progress` in `played` and the rest in `unplayed`.
 * With no peaks yet, it draws a thin progress bar instead.
 */
export function paintWaveform(
  node: HTMLCanvasElement,
  peaks: Float32Array | null,
  progress: number,
  played: string,
  unplayed: string,
) {
  const dpr = window.devicePixelRatio || 1
  const width = node.clientWidth
  const height = node.clientHeight
  if (width === 0 || height === 0) return

  const pixelWidth = Math.floor(width * dpr)
  const pixelHeight = Math.floor(height * dpr)
  if (node.width !== pixelWidth || node.height !== pixelHeight) {
    node.width = pixelWidth
    node.height = pixelHeight
  }

  const context = node.getContext('2d')
  if (!context) return
  context.setTransform(dpr, 0, 0, dpr, 0, 0)
  context.clearRect(0, 0, width, height)

  const middle = height / 2
  if (!peaks || peaks.length === 0) {
    context.fillStyle = unplayed
    context.fillRect(0, middle - 1, width, 2)
    context.fillStyle = played
    context.fillRect(0, middle - 1, width * progress, 2)
    return
  }

  const slot = width / peaks.length
  const barWidth = Math.max(1, slot * 0.62)
  for (let index = 0; index < peaks.length; index++) {
    const barHeight = Math.max(0.06, peaks[index]) * height * 0.9
    context.fillStyle = index / peaks.length <= progress ? played : unplayed
    context.fillRect(index * slot, middle - barHeight / 2, barWidth, barHeight)
  }
}

function fractionOf(target: HTMLElement, event: { clientX: number }): number {
  const rect = target.getBoundingClientRect()
  if (rect.width <= 0) return 0

  return Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
}

/** Moves the hover tooltip without re-rendering the dock, since this runs on every pointer move. */
function updateTooltip(target: HTMLElement, event: { clientX: number }, duration: number) {
  const tooltip = target.querySelector<HTMLElement>('[data-seek-tip]')
  if (!tooltip) return

  const fraction = fractionOf(target, event)
  tooltip.textContent = formatTime(fraction * duration)
  tooltip.style.left = `${fraction * 100}%`
}

function setTooltipVisible(target: HTMLElement, visible: boolean) {
  const tooltip = target.querySelector<HTMLElement>('[data-seek-tip]')
  if (tooltip) tooltip.dataset.show = visible ? 'true' : 'false'
}

const seekStyle = css({
  position: 'relative',
  height: '40px',
  minWidth: 0,
  cursor: 'pointer',
  touchAction: 'none',
  borderRadius: '8px',
  '&:focus-visible': { outline: '2px solid var(--accent)', outlineOffset: '3px' },
})

const waveStyle = css({ display: 'block', width: '100%', height: '100%' })

const tooltipStyle = css({
  position: 'absolute',
  top: '-24px',
  transform: 'translateX(-50%)',
  padding: '2px 7px',
  borderRadius: '6px',
  background: 'rgba(7, 8, 13, 0.9)',
  border: '1px solid rgba(255, 255, 255, 0.12)',
  fontSize: '11px',
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap',
  pointerEvents: 'none',
  opacity: 0,
  transition: 'opacity 120ms ease',
  '&[data-show="true"]': { opacity: 1 },
})
