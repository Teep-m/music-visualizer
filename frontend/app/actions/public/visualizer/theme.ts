export const THEME_NAMES = ['Pitch', 'Neon', 'Sunset', 'Ocean', 'Aurora', 'Mono'] as const

export type ThemeName = (typeof THEME_NAMES)[number]

interface ThemeDefinition {
  /** Hue range the pitch-driven hue is mapped into. `null` keeps the full colour wheel. */
  range: [number, number] | null
  /** Multiplier on saturation. Mono uses it to drop almost all colour. */
  saturation: number
}

const THEMES: Record<ThemeName, ThemeDefinition> = {
  Pitch: { range: null, saturation: 1 },
  Neon: { range: [280, 330], saturation: 1 },
  Sunset: { range: [0, 55], saturation: 0.95 },
  Ocean: { range: [175, 235], saturation: 0.9 },
  Aurora: { range: [120, 300], saturation: 0.85 },
  Mono: { range: [0, 360], saturation: 0.08 },
}

let active: ThemeName = 'Pitch'

export function setActiveTheme(name: ThemeName) {
  active = name
}

export function activeTheme(): ThemeName {
  return active
}

/** Maps a hue (any number of degrees) into the active theme's range, keeping its pitch-driven motion. */
export function themedHue(theme: ThemeName, hue: number): number {
  const normalized = ((hue % 360) + 360) % 360
  const range = THEMES[theme].range
  if (!range) return normalized

  const [from, to] = range
  return from + (normalized / 360) * (to - from)
}

export function themeSaturation(theme: ThemeName): number {
  return THEMES[theme].saturation
}

export function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && (THEME_NAMES as readonly string[]).includes(value)
}
