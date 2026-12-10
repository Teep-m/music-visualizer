export interface Track {
  id: string
  title: string
  artist: string | null
  album: string | null
  year: number | null
  duration: number
  size: number
  modified: number
  cover: boolean
  ext: string
}

export const AUTO_SWITCH_BEATS = 16
