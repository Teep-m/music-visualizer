import { css } from 'remix/component'

export const accent = 'var(--accent, #2dacf9)'

/** The stage and the library panel share this height, so their bottoms line up at any window height. */
export const STAGE_HEIGHT = 'clamp(320px, calc(100vh - 214px), 820px)'
export const hairline = 'rgba(255, 255, 255, 0.07)'

/**
 * Range inputs are painted from `--fill` (the filled share, see `fillPercent`) and `--dir`
 * (the gradient direction, `to right` by default; vertical sliders set `to top`).
 * Sizes live in the callers so the same track styling works horizontally and vertically.
 */
export const rangeStyle = css({
  margin: 0,
  appearance: 'none',
  WebkitAppearance: 'none',
  background: 'transparent',
  cursor: 'pointer',
  '&::-webkit-slider-runnable-track': {
    height: '4px',
    borderRadius: '999px',
    background: `linear-gradient(var(--dir, to right), ${accent} var(--fill, 0%), rgba(255, 255, 255, 0.14) var(--fill, 0%))`,
  },
  '&::-webkit-slider-thumb': {
    appearance: 'none',
    WebkitAppearance: 'none',
    width: '14px',
    height: '14px',
    marginTop: '-5px',
    borderRadius: '50%',
    border: 'none',
    background: '#f4f6fb',
    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
    transition: 'transform 120ms ease, box-shadow 120ms ease',
  },
  '&:hover::-webkit-slider-thumb': { transform: 'scale(1.15)' },
  '&::-moz-range-track': {
    height: '4px',
    borderRadius: '999px',
    background: 'rgba(255, 255, 255, 0.14)',
  },
  '&::-moz-range-progress': {
    height: '4px',
    borderRadius: '999px',
    background: accent,
  },
  '&::-moz-range-thumb': {
    width: '14px',
    height: '14px',
    border: 'none',
    borderRadius: '50%',
    background: '#f4f6fb',
  },
  '&:focus-visible': { outline: 'none' },
  '&:focus-visible::-webkit-slider-thumb': {
    boxShadow: `0 0 0 4px color-mix(in oklch, ${accent} 45%, transparent)`,
  },
  '&:focus-visible::-moz-range-thumb': {
    boxShadow: `0 0 0 4px color-mix(in oklch, ${accent} 45%, transparent)`,
  },
})

export const horizontalRangeStyle = css({ width: '100%', minWidth: 0, height: '18px' })

/** A tooltip shown above a control on hover and keyboard focus, from its `data-tip` attribute. */
export const tipStyle = css({
  position: 'relative',
  '&::after': {
    content: 'attr(data-tip)',
    position: 'absolute',
    bottom: 'calc(100% + 10px)',
    left: '50%',
    transform: 'translate(-50%, 4px)',
    padding: '4px 8px',
    borderRadius: '6px',
    background: 'rgba(7, 8, 13, 0.92)',
    border: `1px solid ${hairline}`,
    color: '#e8ebf2',
    fontSize: '11px',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
    opacity: 0,
    transition: 'opacity 150ms ease, transform 150ms ease',
    zIndex: 5,
  },
  '&:hover::after, &:focus-visible::after': {
    opacity: 1,
    transform: 'translate(-50%, 0)',
  },
  '@media (hover: none)': {
    '&::after': { display: 'none' },
  },
})

export const iconButtonStyle = css({
  width: '40px',
  height: '40px',
  flex: 'none',
  display: 'grid',
  placeItems: 'center',
  padding: 0,
  borderRadius: '999px',
  border: 'none',
  background: 'rgba(255, 255, 255, 0.06)',
  color: 'inherit',
  cursor: 'pointer',
  transition: 'background 150ms ease, color 150ms ease, box-shadow 150ms ease',
  '&:hover': { background: 'rgba(255, 255, 255, 0.14)' },
  '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: '2px' },
  '&[aria-pressed="true"]': {
    background: `color-mix(in oklch, ${accent} 22%, transparent)`,
    color: accent,
  },
})

export const playButtonStyle = css({
  width: '52px',
  height: '52px',
  background: accent,
  color: '#07080d',
  boxShadow: `0 0 0 0 color-mix(in oklch, ${accent} 60%, transparent)`,
  '&:hover': { background: accent, filter: 'brightness(1.1)' },
})

export const chipStyle = css({
  padding: '6px 12px',
  borderRadius: '999px',
  border: '1px solid rgba(255, 255, 255, 0.1)',
  background: 'rgba(255, 255, 255, 0.04)',
  color: 'inherit',
  font: 'inherit',
  fontSize: '12px',
  cursor: 'pointer',
  transition: 'background 150ms ease, border-color 150ms ease',
  '&:hover': { background: 'rgba(255, 255, 255, 0.08)' },
  '&:focus-visible': { outline: `2px solid ${accent}`, outlineOffset: '2px' },
  '&[aria-pressed="true"]': {
    borderColor: accent,
    background: `color-mix(in oklch, ${accent} 18%, transparent)`,
    color: accent,
  },
})

export const toggleStyle = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  fontSize: '12px',
  opacity: 0.8,
  cursor: 'pointer',
  '& input': { accentColor: accent },
})

export const sectionTitleStyle = css({
  margin: '4px 0 0',
  fontSize: '11px',
  letterSpacing: '0.18em',
  textTransform: 'uppercase',
  opacity: 0.55,
  fontWeight: 400,
})

export const eyebrowStyle = css({
  margin: 0,
  fontSize: '11px',
  letterSpacing: '0.18em',
  textTransform: 'uppercase',
  opacity: 0.55,
})
