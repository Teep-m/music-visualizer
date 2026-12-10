import type { Frame } from './audio-analysis.ts'
import { AmbientSource } from './ambient.ts'
import type { Visualizer } from './effects.ts'

const FADE_SECONDS = 0.6
/** How quickly the stage eases between the ambient look and the live signal. */
const EASE_RATE = 6

interface Layer {
  node: HTMLCanvasElement
  context: CanvasRenderingContext2D
}

function createLayer(): Layer {
  const node = document.createElement('canvas')
  const context = node.getContext('2d')
  if (!context) throw new Error('2D canvas is not available')

  return { node, context }
}

/**
 * Draws the active visualizer on the stage canvas. It handles three things:
 * - a crossfade when the visualizer changes (the outgoing one keeps running for FADE_SECONDS),
 * - the ambient idle look, eased in and out as playback starts and stops,
 * - sensitivity, which scales only the spectrum that is drawn and never the beat detection.
 */
export class Stage {
  readonly node: HTMLCanvasElement
  sensitivity = 1
  private effect: Visualizer
  private outgoing: Visualizer | null = null
  private fadeLeft = 0
  private live = 0
  private readonly ambient = new AmbientSource()
  private readonly layers = [createLayer(), createLayer()]
  private readonly spectrum = new Uint8Array(2048)
  private readonly wave = new Uint8Array(4096)

  constructor(node: HTMLCanvasElement, effect: Visualizer) {
    this.node = node
    this.effect = effect
  }

  setEffect(next: Visualizer) {
    if (next === this.effect) return

    // Reduced motion switches at once instead of crossfading.
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    this.outgoing = reduced ? null : this.effect
    this.fadeLeft = reduced ? 0 : FADE_SECONDS
    this.effect = next
    for (const layer of this.layers) layer.context.clearRect(0, 0, layer.node.width, layer.node.height)
  }

  /** Switches without a crossfade. Used when saved preferences are applied on load. */
  jump(next: Visualizer) {
    this.effect = next
    this.outgoing = null
    this.fadeLeft = 0
  }

  /** Draws one frame and returns the frame that was shown, so the gallery previews can match it. */
  render(source: Frame, playing: boolean, dt: number): Frame {
    this.live += ((playing ? 1 : 0) - this.live) * (1 - Math.exp(-EASE_RATE * dt))
    const frame = this.blend(source, this.ambient.next(dt))

    const dpr = window.devicePixelRatio || 1
    const width = this.node.clientWidth
    const height = this.node.clientHeight
    const pixelWidth = Math.floor(width * dpr)
    const pixelHeight = Math.floor(height * dpr)
    if (this.node.width !== pixelWidth || this.node.height !== pixelHeight) {
      this.node.width = pixelWidth
      this.node.height = pixelHeight
      for (const layer of this.layers) {
        layer.node.width = pixelWidth
        layer.node.height = pixelHeight
      }
    }

    const context = this.node.getContext('2d')
    if (!context) return frame

    if (this.outgoing && this.fadeLeft > 0) {
      this.fadeLeft -= dt
      const progress = Math.min(1, Math.max(0, 1 - this.fadeLeft / FADE_SECONDS))
      this.drawLayer(this.layers[0], this.effect, width, height, dpr, frame)
      this.drawLayer(this.layers[1], this.outgoing, width, height, dpr, frame)

      context.setTransform(1, 0, 0, 1, 0, 0)
      context.globalAlpha = 1
      context.fillStyle = '#000'
      context.fillRect(0, 0, pixelWidth, pixelHeight)
      context.drawImage(this.layers[1].node, 0, 0)
      context.globalAlpha = progress
      context.drawImage(this.layers[0].node, 0, 0)
      context.globalAlpha = 1
    } else {
      this.outgoing = null
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      this.effect.draw(context, width, height, frame)
    }

    return frame
  }

  /** Paints one visualizer into a small canvas, used by the gallery. */
  static paintPreview(node: HTMLCanvasElement, effect: Visualizer, frame: Frame) {
    const width = node.clientWidth
    const height = node.clientHeight
    if (node.width !== width || node.height !== height) {
      node.width = width
      node.height = height
    }

    const context = node.getContext('2d')
    if (!context) return
    context.setTransform(1, 0, 0, 1, 0, 0)
    effect.draw(context, width, height, frame)
  }

  private drawLayer(layer: Layer, effect: Visualizer, width: number, height: number, dpr: number, frame: Frame) {
    layer.context.setTransform(dpr, 0, 0, dpr, 0, 0)
    effect.draw(layer.context, width, height, frame)
  }

  /** Mixes the live signal and the ambient signal by the ease weight. Sensitivity scales only the live spectrum. */
  private blend(source: Frame, ambient: Frame): Frame {
    const live = this.live
    const gain = this.sensitivity
    for (let i = 0; i < this.spectrum.length; i++) {
      const drawn = Math.min(255, source.spectrum[i] * gain)
      this.spectrum[i] = drawn * live + ambient.spectrum[i] * (1 - live)
    }
    for (let i = 0; i < this.wave.length; i++) {
      this.wave[i] = source.wave[i] * live + ambient.wave[i] * (1 - live)
    }

    const liveHalf = live > 0.5
    return {
      time: source.time,
      dt: source.dt,
      spectrum: this.spectrum,
      wave: this.wave,
      bass: source.bass * live + ambient.bass * (1 - live),
      mid: source.mid * live + ambient.mid * (1 - live),
      treble: source.treble * live + ambient.treble * (1 - live),
      level: source.level * live + ambient.level * (1 - live),
      beat: source.beat * live,
      beatCount: source.beatCount,
      hue: liveHalf ? source.hue : ambient.hue,
      bpm: liveHalf ? source.bpm : 0,
      note: liveHalf ? source.note : -1,
    }
  }
}
