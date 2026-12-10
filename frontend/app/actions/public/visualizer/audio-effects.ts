export const BANDS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const

export type Dynamics = 'off' | 'compressor' | 'limiter'

export interface EffectSettings {
  gains: number[]
  reverb: number
  dynamics: Dynamics
  pan: number
  speed: number
  keepPitch: boolean
}

export const PRESETS: Record<string, number[]> = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Bass Boost': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  Vocal: [-2, -1, 0, 2, 4, 4, 3, 1, 0, -1],
  'Treble Boost': [0, 0, 0, 0, 0, 1, 3, 5, 6, 6],
  Club: [5, 4, 1, 0, -1, -1, 0, 2, 4, 4],
  Acoustic: [3, 3, 2, 1, 1, 1, 2, 2, 3, 2],
  Loudness: [4, 3, 0, -1, -2, 0, -1, -3, 3, 4],
}

const STORAGE_KEY = 'visualizer.audio-effects'

const DYNAMICS: Record<Dynamics, { threshold: number; knee: number; ratio: number }> = {
  off: { threshold: 0, knee: 0, ratio: 1 },
  compressor: { threshold: -24, knee: 30, ratio: 4 },
  limiter: { threshold: -3, knee: 0, ratio: 20 },
}

export function sanitizeSettings(value: unknown): EffectSettings {
  const rawGains = field(value, 'gains')
  const gains = BANDS.map((_, index) =>
    numberOr(Array.isArray(rawGains) ? rawGains[index] : undefined, 0, -12, 12),
  )
  const dynamics = field(value, 'dynamics')
  const keepPitch = field(value, 'keepPitch')

  return {
    gains,
    reverb: numberOr(field(value, 'reverb'), 0, 0, 1),
    dynamics: isDynamics(dynamics) ? dynamics : 'limiter',
    pan: numberOr(field(value, 'pan'), 0, -1, 1),
    speed: numberOr(field(value, 'speed'), 1, 0.5, 1.5),
    keepPitch: typeof keepPitch === 'boolean' ? keepPitch : true,
  }
}

export function loadSettings(): EffectSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return sanitizeSettings(raw ? JSON.parse(raw) : undefined)
  } catch {
    return sanitizeSettings(undefined)
  }
}

export function saveSettings(settings: EffectSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Storage can be full or disabled; the effects still work for this session.
  }
}

export class AudioEffects {
  readonly output: GainNode
  private readonly context: AudioContext
  private readonly filters: BiquadFilterNode[]
  private readonly panner: StereoPannerNode
  private readonly dynamics: DynamicsCompressorNode
  private readonly dry: GainNode
  private readonly wet: GainNode

  constructor(context: AudioContext, source: AudioNode) {
    this.context = context
    this.filters = BANDS.map((frequency, index) => {
      const filter = context.createBiquadFilter()
      filter.type = index === 0 ? 'lowshelf' : index === BANDS.length - 1 ? 'highshelf' : 'peaking'
      filter.frequency.value = frequency
      filter.Q.value = 1.4
      return filter
    })
    this.panner = context.createStereoPanner()
    this.dynamics = context.createDynamicsCompressor()
    const reverb = context.createConvolver()
    reverb.buffer = createImpulseResponse(context)
    this.dry = context.createGain()
    this.wet = context.createGain()
    this.output = context.createGain()

    source.connect(this.filters[0])
    this.filters.slice(0, -1).forEach((filter, index) => filter.connect(this.filters[index + 1]))
    this.filters[this.filters.length - 1].connect(this.panner)
    this.panner.connect(this.dynamics)
    this.dynamics.connect(this.dry)
    this.dry.connect(this.output)
    this.dynamics.connect(reverb)
    reverb.connect(this.wet)
    this.wet.connect(this.output)
  }

  apply(settings: EffectSettings): void {
    this.filters.forEach((filter, index) => this.ramp(filter.gain, settings.gains[index]))
    this.ramp(this.panner.pan, settings.pan)

    const angle = (Math.PI / 2) * settings.reverb
    this.ramp(this.dry.gain, Math.cos(angle))
    this.ramp(this.wet.gain, Math.sin(angle))

    const dynamics = DYNAMICS[settings.dynamics]
    this.ramp(this.dynamics.threshold, dynamics.threshold)
    this.ramp(this.dynamics.knee, dynamics.knee)
    this.ramp(this.dynamics.ratio, dynamics.ratio)
  }

  responseAt(frequencies: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
    const total = new Float32Array(frequencies.length).fill(1)
    const magnitude = new Float32Array(frequencies.length)
    const phase = new Float32Array(frequencies.length)
    for (const filter of this.filters) {
      filter.getFrequencyResponse(frequencies, magnitude, phase)
      for (let i = 0; i < total.length; i++) total[i] *= magnitude[i]
    }
    return total.map((gain) => 20 * Math.log10(gain))
  }

  private ramp(param: AudioParam, value: number): void {
    param.setTargetAtTime(value, this.context.currentTime, 0.02)
  }
}

function createImpulseResponse(context: AudioContext): AudioBuffer {
  const length = Math.floor(context.sampleRate * 2.2)
  const buffer = context.createBuffer(2, length, context.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3)
    }
  }
  return buffer
}

function field(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined
}

function numberOr(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, value))
}

function isDynamics(value: unknown): value is Dynamics {
  return value === 'off' || value === 'compressor' || value === 'limiter'
}
