import { estimateBpm } from './bpm.ts'

export interface Frame {
  time: number
  dt: number
  spectrum: Uint8Array
  wave: Uint8Array
  bass: number
  mid: number
  treble: number
  level: number
  beat: number
  beatCount: number
  hue: number
  /** Tempo estimate in BPM, or 0 until enough beats have been heard. */
  bpm: number
  /** Pitch class 0 (C) to 11 (B), or -1 when no clear pitch is present. */
  note: number
}

const FFT_SIZE = 4096
const BEAT_HISTORY_LENGTH = 43
const BEAT_TIMES_KEPT = 9
const MIN_BEAT_GAP_SECONDS = 0.25
const BEAT_BAND_HZ = 200
const PITCH_RANGE_HZ = { from: 80, to: 1000 }
const PITCH_MIN_DB = -65

export class AudioAnalysis {
  private readonly analyser: AnalyserNode
  private readonly hzPerBin: number
  private readonly spectrum = new Uint8Array(FFT_SIZE / 2)
  private readonly previousSpectrum = new Uint8Array(FFT_SIZE / 2)
  private readonly wave = new Uint8Array(FFT_SIZE)
  private readonly decibels = new Float32Array(FFT_SIZE / 2)
  private readonly fluxHistory: number[] = []
  private time = 0
  private lastBeatTime = -Infinity
  private beat = 0
  private beatCount = 0
  private bass = 0
  private mid = 0
  private treble = 0
  private level = 0
  private hue = 200
  private note = -1
  private bpm = 0
  private readonly beatTimes: number[] = []

  constructor(context: AudioContext, source: AudioNode) {
    this.analyser = context.createAnalyser()
    this.analyser.fftSize = FFT_SIZE
    this.analyser.smoothingTimeConstant = 0.6
    this.hzPerBin = context.sampleRate / FFT_SIZE

    source.connect(this.analyser)
    source.connect(context.destination)
  }

  /** How much the spectrum carries over from one frame to the next, from 0 (none) to 0.95 (very smooth). */
  setSmoothing(value: number) {
    this.analyser.smoothingTimeConstant = clamp(value, 0, 0.95)
  }

  sample(dt: number): Frame {
    this.analyser.getByteFrequencyData(this.spectrum)
    this.analyser.getByteTimeDomainData(this.wave)
    this.analyser.getFloatFrequencyData(this.decibels)
    this.time += dt

    this.updateBands(dt)
    this.updateBeat(dt)
    this.updatePitch(dt)

    return {
      time: this.time,
      dt,
      spectrum: this.spectrum,
      wave: this.wave,
      bass: this.bass,
      mid: this.mid,
      treble: this.treble,
      level: this.level,
      beat: this.beat,
      beatCount: this.beatCount,
      hue: this.hue,
      bpm: this.bpm,
      note: this.note,
    }
  }

  private updateBands(dt: number) {
    this.bass = follow(this.bass, this.band(20, 250), dt)
    this.mid = follow(this.mid, this.band(250, 2000), dt)
    this.treble = follow(this.treble, this.band(2000, 12000), dt)
    this.level = follow(this.level, this.band(20, 16000), dt)
  }

  private updateBeat(dt: number) {
    const lowEnd = Math.ceil(BEAT_BAND_HZ / this.hzPerBin)
    let flux = 0
    for (let i = 1; i < lowEnd; i++) {
      flux += Math.max(0, this.spectrum[i] - this.previousSpectrum[i])
    }
    this.previousSpectrum.set(this.spectrum)

    const meanFlux = this.fluxHistory.reduce((sum, value) => sum + value, 0) / Math.max(1, this.fluxHistory.length)
    this.fluxHistory.push(flux)
    if (this.fluxHistory.length > BEAT_HISTORY_LENGTH) this.fluxHistory.shift()

    const isBeat = flux > meanFlux * 1.5 + 20 && this.time - this.lastBeatTime > MIN_BEAT_GAP_SECONDS
    if (isBeat) {
      this.lastBeatTime = this.time
      this.beatCount++
      this.beat = 1
      this.beatTimes.push(this.time)
      if (this.beatTimes.length > BEAT_TIMES_KEPT) this.beatTimes.shift()
      this.bpm = estimateBpm(this.beatTimes) ?? 0
    } else {
      this.beat *= Math.exp(-dt * 8)
    }
  }

  private updatePitch(dt: number) {
    this.note = -1
    const from = Math.ceil(PITCH_RANGE_HZ.from / this.hzPerBin)
    const to = Math.floor(PITCH_RANGE_HZ.to / this.hzPerBin)
    let peak = from
    for (let i = from + 1; i <= to; i++) {
      if (this.decibels[i] > this.decibels[peak]) peak = i
    }
    if (!(this.decibels[peak] > PITCH_MIN_DB)) return

    // Parabolic interpolation refines the FFT peak beyond the bin resolution.
    const left = this.decibels[peak - 1]
    const center = this.decibels[peak]
    const right = this.decibels[peak + 1]
    if (!Number.isFinite(left) || !Number.isFinite(right)) return
    const curvature = left - 2 * center + right
    const offset = curvature === 0 ? 0 : clamp((0.5 * (left - right)) / curvature, -0.5, 0.5)
    const frequency = (peak + offset) * this.hzPerBin
    if (!(frequency > 0)) return

    const pitchClass = (((Math.round(12 * Math.log2(frequency / 440)) + 9) % 12) + 12) % 12
    this.note = pitchClass
    const target = pitchClass * 30
    const shortestTurn = ((target - this.hue + 540) % 360) - 180
    this.hue = (this.hue + shortestTurn * (1 - Math.exp(-3 * dt)) + 360) % 360
  }

  private band(fromHz: number, toHz: number): number {
    const from = Math.floor(fromHz / this.hzPerBin)
    const to = Math.min(this.spectrum.length, Math.ceil(toHz / this.hzPerBin))
    let sum = 0
    for (let i = from; i < to; i++) sum += this.spectrum[i]

    return sum / Math.max(1, to - from) / 255
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function follow(current: number, target: number, dt: number): number {
  const rate = target > current ? 18 : 6
  return current + (target - current) * (1 - Math.exp(-rate * dt))
}
