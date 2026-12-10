import { css } from 'remix/component'

export const PLAY_PATH = 'M8 5v14l11-7z'
export const PAUSE_PATH = 'M6 5h4v14H6zM14 5h4v14h-4z'
export const PREVIOUS_PATH = 'M6 6h2v12H6zM9.5 12L18 6v12z'
export const NEXT_PATH = 'M16 6h2v12h-2zM6 6l8.5 6L6 18z'
export const VOLUME_PATH = 'M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13'
export const FULLSCREEN_PATH = 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'
export const EQUALIZER_PATH = 'M4 7h16M4 17h16M8 4v6M16 14v6'
export const MUTED_PATH = 'M11 5L6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6'
export const THEATER_PATH = 'M3 6h18v12H3zM7 10h10v4H7z'
export const MENU_PATH = 'M4 7h16M4 12h16M4 17h16'
export const SHUFFLE_PATH = 'M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5'
export const REPEAT_PATH = 'M17 2l4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3'

export function icon(path: string, options: { stroke?: boolean } = {}) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" mix={iconStyle}>
      <path
        d={path}
        fill={options.stroke ? 'none' : 'currentColor'}
        stroke={options.stroke ? 'currentColor' : 'none'}
        strokeWidth={options.stroke ? 2 : undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const iconStyle = css({ width: '20px', height: '20px', display: 'block' })
