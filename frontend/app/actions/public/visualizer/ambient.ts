import type { Frame } from './audio-analysis.ts'

const SPECTRUM_BINS = 2048
const WAVE_SAMPLES = 4096

/** A synthetic signal that breathes and drifts in hue. The stage shows it while nothing is playing. */
export class AmbientSource {
  private readonly spectrum = new Uint8Array(SPECTRUM_BINS)
  private readonly wave = new Uint8Array(WAVE_SAMPLES)
  private time = 0

  next(dt: number): Frame {
    this.time += dt
    const breath = 0.5 + 0.5 * Math.sin(this.time * 0.9)

    for (let i = 0; i < SPECTRUM_BINS; i++) {
      const shape = Math.pow(1 - i / SPECTRUM_BINS, 2.2)
      const ripple = 0.5 + 0.5 * Math.sin(this.time * 1.7 + i * 0.09)
      this.spectrum[i] = Math.round(255 * (0.04 + 0.2 * breath * shape * ripple))
    }
    for (let i = 0; i < WAVE_SAMPLES; i++) {
      this.wave[i] = Math.round(128 + 36 * Math.sin(i * 0.02 + this.time * 2))
    }

    return {
      time: this.time,
      dt,
      spectrum: this.spectrum,
      wave: this.wave,
      bass: 0.2 * breath,
      mid: 0.14,
      treble: 0.08,
      level: 0.18 * breath,
      beat: 0,
      beatCount: 0,
      hue: (this.time * 14) % 360,
      bpm: 0,
      note: -1,
    }
  }
}
