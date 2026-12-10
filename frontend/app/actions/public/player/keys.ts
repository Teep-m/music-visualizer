export type ShortcutAction =
  | 'togglePlayback'
  | 'seekBack'
  | 'seekForward'
  | 'seekBackLong'
  | 'seekForwardLong'
  | 'volumeUp'
  | 'volumeDown'
  | 'toggleMute'
  | 'next'
  | 'previous'
  | 'nextVisualizer'
  | 'previousVisualizer'
  | 'toggleAutoSwitch'
  | 'toggleShuffle'
  | 'cycleRepeat'
  | 'toggleEqualizer'
  | 'toggleTheater'
  | 'toggleFullscreen'
  | 'openGallery'
  | 'openTune'
  | 'focusSearch'
  | 'openHelp'
  | 'close'

export type ShortcutGroup = 'Playback' | 'Volume' | 'Library' | 'Visualizer' | 'View'

export interface Binding {
  /** `KeyboardEvent.key` values that trigger the action and are shown in help. Letters are lowercase. */
  keys: string[]
  /** Extra key values that also trigger the action but are not shown in help. */
  aliases?: string[]
  /** Whether Shift must be held. Shifted symbols such as `?` need it too. */
  shift?: boolean
  action: ShortcutAction
  label: string
  group: ShortcutGroup
}

/** The single source of truth for shortcuts: the key handler and the help dialog both read this. */
export const BINDINGS: Binding[] = [
  { keys: [' ', 'k'], action: 'togglePlayback', label: 'Play / pause', group: 'Playback' },
  { keys: ['ArrowLeft'], action: 'seekBack', label: 'Back 5 seconds', group: 'Playback' },
  { keys: ['ArrowRight'], action: 'seekForward', label: 'Forward 5 seconds', group: 'Playback' },
  { keys: ['ArrowLeft'], shift: true, action: 'seekBackLong', label: 'Back 15 seconds', group: 'Playback' },
  { keys: ['ArrowRight'], shift: true, action: 'seekForwardLong', label: 'Forward 15 seconds', group: 'Playback' },
  { keys: ['p'], action: 'previous', label: 'Previous track', group: 'Playback' },
  { keys: ['n'], action: 'next', label: 'Next track', group: 'Playback' },
  { keys: ['ArrowUp'], action: 'volumeUp', label: 'Volume up', group: 'Volume' },
  { keys: ['ArrowDown'], action: 'volumeDown', label: 'Volume down', group: 'Volume' },
  { keys: ['m'], action: 'toggleMute', label: 'Mute', group: 'Volume' },
  { keys: ['s'], action: 'toggleShuffle', label: 'Shuffle', group: 'Library' },
  { keys: ['r'], action: 'cycleRepeat', label: 'Repeat: off, all, one', group: 'Library' },
  { keys: ['/'], action: 'focusSearch', label: 'Search the library', group: 'Library' },
  { keys: ['v'], action: 'nextVisualizer', label: 'Next visualizer', group: 'Visualizer' },
  { keys: ['v'], shift: true, action: 'previousVisualizer', label: 'Previous visualizer', group: 'Visualizer' },
  { keys: ['a'], action: 'toggleAutoSwitch', label: 'Auto switch visualizer', group: 'Visualizer' },
  { keys: ['g'], action: 'openGallery', label: 'Browse visualizers', group: 'Visualizer' },
  { keys: ['u'], action: 'openTune', label: 'Tune theme and response', group: 'Visualizer' },
  { keys: ['e'], action: 'toggleEqualizer', label: 'Equalizer', group: 'View' },
  { keys: ['t'], action: 'toggleTheater', label: 'Theater mode', group: 'View' },
  { keys: ['f'], action: 'toggleFullscreen', label: 'Fullscreen', group: 'View' },
  // Some layouts report Shift+/ as `/` rather than `?`, so `/` is accepted as an alias.
  { keys: ['?'], aliases: ['/'], shift: true, action: 'openHelp', label: 'Keyboard shortcuts', group: 'View' },
  { keys: ['Escape'], action: 'close', label: 'Close panels', group: 'View' },
]

export function matchShortcut(event: { key: string; shiftKey: boolean }): ShortcutAction | null {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  const binding = BINDINGS.find(
    (item) => [...item.keys, ...(item.aliases ?? [])].includes(key) && Boolean(item.shift) === event.shiftKey,
  )

  return binding?.action ?? null
}

/** How a key appears in the help dialog, such as `←` for `ArrowLeft`. */
export function displayKey(key: string): string {
  const names: Record<string, string> = {
    ' ': 'Space',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Escape: 'Esc',
  }

  return names[key] ?? key.toUpperCase()
}

export function bindingKeys(binding: Binding): string {
  const keys = binding.keys.map(displayKey).join(' / ')

  return binding.shift ? `Shift+${keys}` : keys
}
