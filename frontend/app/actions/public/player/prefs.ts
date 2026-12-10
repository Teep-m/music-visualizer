import { REPEAT_MODES, type RepeatMode } from './queue.ts'
import { isThemeName, type ThemeName } from '../visualizer/theme.ts'

export const PREFS_KEY = 'visualizer.player'
export const BEAT_CHOICES = [8, 16, 32] as const

export interface PlayerPrefs {
  volume: number
  muted: boolean
  visualizer: string
  theme: ThemeName
  sensitivity: number
  smoothing: number
  autoSwitch: boolean
  autoSwitchBeats: number
  shuffle: boolean
  repeat: RepeatMode
  trackId: string | null
  position: number
}

export const DEFAULT_PREFS: PlayerPrefs = {
  volume: 1,
  muted: false,
  visualizer: 'Spectrum Bars',
  theme: 'Pitch',
  sensitivity: 1,
  smoothing: 0.6,
  autoSwitch: false,
  autoSwitchBeats: 16,
  shuffle: false,
  repeat: 'all',
  trackId: null,
  position: 0,
}

function finiteIn(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

/** Reads saved preferences, replacing anything missing or out of range with its default. */
export function sanitizePrefs(value: unknown): PlayerPrefs {
  const source = typeof value === 'object' && value !== null ? value : {}
  const field = (key: keyof PlayerPrefs): unknown => Reflect.get(source, key)

  const visualizer = field('visualizer')
  const theme = field('theme')
  const repeat = field('repeat')
  const trackId = field('trackId')
  const position = field('position')
  const beats = field('autoSwitchBeats')

  return {
    volume: finiteIn(field('volume'), 0, 1, DEFAULT_PREFS.volume),
    muted: field('muted') === true,
    visualizer: typeof visualizer === 'string' ? visualizer : DEFAULT_PREFS.visualizer,
    theme: isThemeName(theme) ? theme : DEFAULT_PREFS.theme,
    sensitivity: finiteIn(field('sensitivity'), 0.5, 2, DEFAULT_PREFS.sensitivity),
    smoothing: finiteIn(field('smoothing'), 0, 0.95, DEFAULT_PREFS.smoothing),
    autoSwitch: field('autoSwitch') === true,
    autoSwitchBeats: (BEAT_CHOICES as readonly number[]).includes(beats as number) ? (beats as number) : DEFAULT_PREFS.autoSwitchBeats,
    shuffle: field('shuffle') === true,
    repeat: REPEAT_MODES.includes(repeat as RepeatMode) ? (repeat as RepeatMode) : DEFAULT_PREFS.repeat,
    trackId: typeof trackId === 'string' ? trackId : null,
    position: finiteIn(position, 0, Number.MAX_SAFE_INTEGER, 0),
  }
}

export function loadPrefs(): PlayerPrefs {
  return sanitizePrefs(readStored(PREFS_KEY))
}

export function savePrefs(prefs: PlayerPrefs): void {
  writeStored(PREFS_KEY, prefs)
}

function readStored(key: string): unknown {
  try {
    const raw = globalThis.localStorage?.getItem(key)

    return raw == null ? undefined : JSON.parse(raw)
  } catch {
    return undefined
  }
}

function writeStored(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value))
  } catch {
    // Private mode or a full quota: the player keeps working without saving.
  }
}
