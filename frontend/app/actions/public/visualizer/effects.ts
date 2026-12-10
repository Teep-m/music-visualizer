import type { Frame } from './audio-analysis.ts'
import { activeTheme, themedHue, themeSaturation } from './theme.ts'

export interface Visualizer {
  draw(context: CanvasRenderingContext2D, width: number, height: number, frame: Frame): void
}

export interface VisualizerDefinition {
  name: string
  create(): Visualizer
}

export const VISUALIZERS: VisualizerDefinition[] = [
  {
    name: 'Spectrum Bars',
    create: () => ({
      draw(context, width, height, frame) {
        trail(context, width, height, 1)
        const count = 96
        const slot = width / count
        for (let i = 0; i < count; i++) {
          const value = spectrumAt(frame, i / count)
          const barHeight = value * height * 0.85
          context.fillStyle = hsl(frame.hue + i * 2, 85, 45 + value * 25)
          context.fillRect(i * slot + 1, height - barHeight, slot - 2, barHeight)
        }
      },
    }),
  },
  {
    name: 'Mirror Bars',
    create: () => ({
      draw(context, width, height, frame) {
        trail(context, width, height, 1)
        const count = 48
        const slot = width / 2 / count
        for (let i = 0; i < count; i++) {
          const value = spectrumAt(frame, i / count)
          const barHeight = value * height * 0.4
          context.fillStyle = hsl(frame.hue + i * 3, 90, 50 + value * 20)
          context.fillRect(width / 2 + i * slot + 1, height / 2 - barHeight, slot - 2, barHeight * 2)
          context.fillRect(width / 2 - (i + 1) * slot + 1, height / 2 - barHeight, slot - 2, barHeight * 2)
        }
      },
    }),
  },
  {
    name: 'Radial Spectrum',
    create: () => ({
      draw(context, width, height, frame) {
        trail(context, width, height, 1)
        const count = 160
        const inner = Math.min(width, height) * 0.16 * (1 + frame.bass * 0.25 + frame.beat * 0.15)
        const reach = Math.min(width, height) * 0.32
        const rotation = frame.time * 0.15
        context.lineWidth = 3
        context.lineCap = 'round'
        for (let i = 0; i < count; i++) {
          const angle = rotation + (i / count) * TAU
          const value = spectrumAt(frame, i / count)
          const cos = Math.cos(angle)
          const sin = Math.sin(angle)
          context.strokeStyle = hsl(frame.hue + i * 1.2, 90, 40 + value * 30)
          context.beginPath()
          context.moveTo(width / 2 + cos * inner, height / 2 + sin * inner)
          context.lineTo(width / 2 + cos * (inner + value * reach), height / 2 + sin * (inner + value * reach))
          context.stroke()
        }
      },
    }),
  },
  {
    name: 'Oscilloscope',
    create: () => ({
      draw(context, width, height, frame) {
        trail(context, width, height, 0.35)
        const samples = frame.wave.length
        context.beginPath()
        for (let i = 0; i < samples; i++) {
          const x = (i / (samples - 1)) * width
          const y = (frame.wave[i] / 255) * height
          if (i === 0) context.moveTo(x, y)
          else context.lineTo(x, y)
        }
        context.lineWidth = 2 + frame.level * 8
        context.strokeStyle = hsl(frame.hue, 95, 62)
        context.shadowColor = hsl(frame.hue, 100, 60)
        context.shadowBlur = 18
        context.stroke()
        context.shadowBlur = 0
      },
    }),
  },
  {
    name: 'Lissajous',
    create: () => ({
      draw(context, width, height, frame) {
        trail(context, width, height, 0.15)
        const delay = 120 + Math.round(frame.treble * 200)
        const scale = 0.35 * (1 + frame.bass)
        context.fillStyle = hsl(frame.hue, 95, 65)
        for (let i = 0; i + delay < frame.wave.length; i += 3) {
          const x = width / 2 + ((frame.wave[i] - 128) / 128) * width * scale
          const y = height / 2 + ((frame.wave[i + delay] - 128) / 128) * height * scale
          context.fillRect(x, y, 2, 2)
        }
      },
    }),
  },
  {
    name: 'Beat Particles',
    create: () => {
      const particles: Particle[] = []
      let seenBeats = 0
      return {
        draw(context, width, height, frame) {
          trail(context, width, height, 0.3)
          if (frame.beatCount !== seenBeats) {
            seenBeats = frame.beatCount
            spawnBurst(particles, width / 2, height / 2, frame)
          }
          if (particles.length > 2000) particles.splice(0, particles.length - 2000)
          for (let i = particles.length - 1; i >= 0; i--) {
            const particle = particles[i]
            particle.x += particle.vx * frame.dt
            particle.y += particle.vy * frame.dt
            particle.life -= frame.dt * 0.5
            if (particle.life <= 0) {
              particles.splice(i, 1)
              continue
            }
            context.fillStyle = hsl(particle.hue, 90, 60, particle.life)
            context.beginPath()
            context.arc(particle.x, particle.y, 1 + frame.treble * 4, 0, TAU)
            context.fill()
          }
        },
      }
    },
  },
  {
    name: 'Tunnel',
    create: () => {
      let depth = 0
      return {
        draw(context, width, height, frame) {
          trail(context, width, height, 0.5)
          depth = (depth + frame.dt * (0.2 + frame.level * 1.5)) % 1
          const maxRadius = Math.hypot(width, height) / 2
          for (let ring = 0; ring < 24; ring++) {
            const progress = (ring / 24 + depth) % 1
            context.lineWidth = 1 + progress * 8 * (0.5 + frame.level)
            context.strokeStyle = hsl(frame.hue + ring * 6, 90, 30 + progress * 40, progress)
            context.beginPath()
            context.arc(width / 2, height / 2, progress * progress * maxRadius, 0, TAU)
            context.stroke()
          }
        },
      }
    },
  },
  {
    name: 'LED Matrix',
    create: () => ({
      draw(context, width, height, frame) {
        trail(context, width, height, 1)
        const columns = 48
        const rows = 24
        const cellWidth = width / columns
        const cellHeight = height / rows
        for (let column = 0; column < columns; column++) {
          const lit = Math.round(spectrumAt(frame, column / columns) * rows)
          for (let row = 0; row < rows; row++) {
            const x = column * cellWidth + cellWidth * 0.15
            const y = height - (row + 1) * cellHeight + cellHeight * 0.15
            context.fillStyle =
              row < lit ? hsl(frame.hue + row * 4, 90, 35 + (row / rows) * 35) : 'rgba(255, 255, 255, 0.05)'
            context.fillRect(x, y, cellWidth * 0.7, cellHeight * 0.7)
          }
        }
      },
    }),
  },
  {
    name: 'Pulse Rings',
    create: () => {
      const rings: { radius: number; life: number }[] = []
      let seenBeats = 0
      return {
        draw(context, width, height, frame) {
          trail(context, width, height, 0.25)
          if (frame.beatCount !== seenBeats) {
            seenBeats = frame.beatCount
            rings.push({ radius: 0, life: 1 })
          }
          const speed = Math.min(width, height) * 0.6 * (0.6 + frame.bass)
          for (let i = rings.length - 1; i >= 0; i--) {
            const ring = rings[i]
            ring.radius += speed * frame.dt
            ring.life -= frame.dt * 0.6
            if (ring.life <= 0) {
              rings.splice(i, 1)
              continue
            }
            context.strokeStyle = hsl(frame.hue + i * 20, 90, 60, ring.life)
            context.lineWidth = 2 + frame.bass * 12 * ring.life
            context.beginPath()
            context.arc(width / 2, height / 2, ring.radius, 0, TAU)
            context.stroke()
          }
          context.fillStyle = hsl(frame.hue, 90, 55, 0.5 + frame.beat * 0.5)
          context.beginPath()
          context.arc(width / 2, height / 2, 18 + frame.beat * 45 + frame.level * 30, 0, TAU)
          context.fill()
        },
      }
    },
  },
  {
    name: 'Neon Waves',
    create: () => {
      let time = 0
      return {
        draw(context, width, height, frame) {
          trail(context, width, height, 0.2)
          time += frame.dt
          const bands = [frame.bass, frame.bass, frame.mid, frame.mid, frame.treble, frame.treble]
          context.lineWidth = 2 + frame.level * 6
          context.shadowBlur = 16
          for (let k = 0; k < bands.length; k++) {
            const amplitude = height * (0.04 + bands[k] * 0.22)
            const frequency = 0.01 + k * 0.003
            const phase = time * (0.8 + k * 0.3)
            const color = hsl(frame.hue + k * 30, 100, 60)
            context.strokeStyle = color
            context.shadowColor = color
            context.beginPath()
            for (let x = 0; x <= width; x += 4) {
              const y = height / 2 + Math.sin(x * frequency + phase) * amplitude
              if (x === 0) context.moveTo(x, y)
              else context.lineTo(x, y)
            }
            context.stroke()
          }
          context.shadowBlur = 0
        },
      }
    },
  },
  {
    name: 'Ridge Terrain',
    create: () => {
      const ridges: number[][] = []
      return {
        draw(context, width, height, frame) {
          trail(context, width, height, 1)
          ridges.push(Array.from({ length: 64 }, (_, i) => spectrumAt(frame, i / 63)))
          if (ridges.length > 40) ridges.shift()
          const left = width * 0.05
          const span = width * 0.9
          ridges.forEach((ridge, index) => {
            const depth = index / Math.max(1, ridges.length - 1)
            const baseY = height * 0.2 + depth * height * 0.75
            const amplitude = height * 0.22 * (0.3 + depth)
            const points = ridge.map((value, i) => ({
              x: left + (i / 63) * span,
              y: baseY - value * amplitude,
            }))
            context.beginPath()
            points.forEach((point, i) => (i === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y)))
            context.lineTo(left + span, height)
            context.lineTo(left, height)
            context.closePath()
            context.fillStyle = 'rgb(0, 0, 0)'
            context.fill()
            context.beginPath()
            points.forEach((point, i) => (i === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y)))
            context.strokeStyle = hsl(frame.hue + index * 2, 90, 35 + depth * 35)
            context.lineWidth = 1.5
            context.stroke()
          })
        },
      }
    },
  },
  {
    name: 'Kaleidoscope',
    create: () => {
      let source: HTMLCanvasElement | null = null
      return {
        draw(context, width, height, frame) {
          source ??= document.createElement('canvas')
          if (source.width !== context.canvas.width || source.height !== context.canvas.height) {
            source.width = context.canvas.width
            source.height = context.canvas.height
          }
          const sourceContext = source.getContext('2d')
          if (!sourceContext) return

          sourceContext.setTransform(context.getTransform())
          trail(sourceContext, width, height, 0.12)
          for (let i = 0; i < 24; i++) {
            const value = spectrumAt(frame, i / 24)
            const angle = frame.time * 0.6 + i * (TAU / 24)
            const radius = 30 + value * Math.min(width, height) * 0.4
            sourceContext.fillStyle = hsl(frame.hue + i * 12, 90, 55, 0.7)
            sourceContext.beginPath()
            sourceContext.arc(
              width / 2 + Math.cos(angle) * radius,
              height / 2 + Math.sin(angle) * radius,
              4 + value * 18,
              0,
              TAU,
            )
            sourceContext.fill()
          }

          const segments = 8
          const reach = Math.hypot(width, height)
          context.clearRect(0, 0, width, height)
          for (let segment = 0; segment < segments; segment++) {
            const start = (segment * TAU) / segments
            const end = ((segment + 1) * TAU) / segments
            context.save()
            context.translate(width / 2, height / 2)
            context.rotate(start)
            context.beginPath()
            context.moveTo(0, 0)
            context.lineTo(reach, 0)
            context.lineTo(reach * Math.cos(end - start), reach * Math.sin(end - start))
            context.closePath()
            context.clip()
            context.drawImage(source, -width / 2, -height / 2, width, height)
            context.restore()
          }
        },
      }
    },
  },
]

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  hue: number
}

const TAU = Math.PI * 2

function spawnBurst(particles: Particle[], x: number, y: number, frame: Frame) {
  for (let i = 0; i < 60; i++) {
    const angle = Math.random() * TAU
    const speed = 120 + Math.random() * 300 * (0.5 + frame.bass)
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      hue: frame.hue + Math.random() * 60,
    })
  }
}

function spectrumAt(frame: Frame, position: number): number {
  const index = Math.floor(Math.pow(position, 2.2) * frame.spectrum.length * 0.6)
  return frame.spectrum[Math.min(frame.spectrum.length - 1, index)] / 255
}

function trail(context: CanvasRenderingContext2D, width: number, height: number, alpha: number) {
  context.fillStyle = `rgba(0, 0, 0, ${alpha})`
  context.fillRect(0, 0, width, height)
}

/** Every colour goes through the active theme, so the theme applies to all visualizers and previews at once. */
function hsl(hue: number, saturation: number, lightness: number, alpha = 1): string {
  const theme = activeTheme()
  return `hsla(${themedHue(theme, hue)}, ${saturation * themeSaturation(theme)}%, ${lightness}%, ${alpha})`
}
