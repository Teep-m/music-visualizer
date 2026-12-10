import { clientEntry, css, on, ref, type Handle } from 'remix/component'

import { Dock } from './player/dock.tsx'
import { EqualizerPanel, curvePoints } from './player/equalizer-panel.tsx'
import { icon, MENU_PATH } from './player/icons.tsx'
import { matchShortcut, type ShortcutAction } from './player/keys.ts'
import { bindMediaActions, showPlayback, showTrack } from './player/media-session.ts'
import { HelpDialog, Osd, TitleCard, type OsdMessage, type TitleCardMessage } from './player/overlays.tsx'
import { GalleryPanel, TunePanel } from './player/tune.tsx'
import { DEFAULT_PREFS, loadPrefs, savePrefs, type PlayerPrefs } from './player/prefs.ts'
import { chipStyle, STAGE_HEIGHT } from './player/styles.ts'
import { canDecode, loadPeaks, peaksKey, readPeaksCache, writePeaksCache } from './player/peaks.ts'
import { paintWaveform } from './player/seekbar.tsx'
import {
  filterLibrary,
  nextRepeatMode,
  shuffledOrder,
  trackAt,
  upNext,
  type QueueState,
  type RepeatMode,
} from './player/queue.ts'
import { Sidebar, type SidebarTab } from './player/sidebar.tsx'
import { accent, eyebrowStyle, hairline, iconButtonStyle } from './player/styles.ts'
import { Toasts, type Toast } from './player/toasts.tsx'
import type { Track } from './player/types.ts'
import { AudioAnalysis, type Frame } from './visualizer/audio-analysis.ts'
import { VISUALIZERS, type Visualizer } from './visualizer/effects.ts'
import { Stage } from './visualizer/stage.ts'
import { setActiveTheme, themedHue, type ThemeName } from './visualizer/theme.ts'
import {
  AudioEffects,
  loadSettings,
  saveSettings,
  sanitizeSettings,
  type EffectSettings,
} from './visualizer/audio-effects.ts'

const CURVE_FREQUENCIES = Float32Array.from({ length: 120 }, (_, index) => 20 * Math.pow(1000, index / 119))

const SKIP_BACK_THRESHOLD_SECONDS = 3
const SAVE_INTERVAL_MS = 2000
const TOAST_MS = 3800
const OSD_MS = 1000
const IDLE_MS = 3000
const SEEK_STEP_SECONDS = 5
const SEEK_STEP_LONG_SECONDS = 15
const VOLUME_STEP = 0.05
const CUE_INTERVAL_MS = 200
/** Waits this long on a track before decoding its waveform, so skipping quickly does not start decodes. */
const PEAK_DELAY_MS = 900
const SLIDER_NAV_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']
const PREVIEW_INTERVAL_MS = 66
const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
/** Inputs where typing must reach the field, so shortcuts stay out of the way. Sliders and checkboxes are not text entry. */
const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file'])

export const Player = clientEntry(import.meta.url, function Player(handle: Handle<{ apiBase: string }>) {
  let tracks: Track[] = []
  let loaded = false
  let loadFailed = false
  let current = -1
  let playing = false
  let playRequested = false
  let position = 0
  let duration = 0
  let volume = DEFAULT_PREFS.volume
  let muted = DEFAULT_PREFS.muted
  let effectIndex = 0
  let effect = VISUALIZERS[0].create()
  let autoSwitch = DEFAULT_PREFS.autoSwitch
  let beatsSeen = 0
  let beatsAtSwitch = 0
  let shuffle = DEFAULT_PREFS.shuffle
  let repeat: RepeatMode = DEFAULT_PREFS.repeat
  let order: number[] | null = null
  let query = ''
  let sidebarTab: SidebarTab = 'library'
  let failures = 0
  let pendingSeek = 0
  let savedAt = 0
  let toastSeq = 0
  let toasts: Toast[] = []
  let osd: OsdMessage | null = null
  let osdSeq = 0
  let osdTimer: number | undefined
  let card: TitleCardMessage | null = null
  let cardSeq = 0
  let theater = false
  let inFullscreen = false
  let idle = false
  let idleTimer: number | undefined
  let theme: ThemeName = DEFAULT_PREFS.theme
  let sensitivity = DEFAULT_PREFS.sensitivity
  let smoothing = DEFAULT_PREFS.smoothing
  let autoSwitchBeats = DEFAULT_PREFS.autoSwitchBeats
  let page: HTMLElement | null = null
  let stage: Stage | null = null
  let analyzer: AudioAnalysis | null = null
  let galleryNode: HTMLDialogElement | null = null
  let tuneNode: HTMLDialogElement | null = null
  let previewNodes: (HTMLCanvasElement | undefined)[] = []
  let previewEffects: Visualizer[] = []
  let lastPreviewAt = 0
  let lastCueAt = 0
  let beatCue = ''
  let accentCue = ''
  let levelCue = ''
  const chipNodes: { bpm?: HTMLElement; note?: HTMLElement; level?: HTMLElement } = {}
  let peaksCache = new Map<string, Float32Array>()
  const failedPeaks = new Set<string>()
  let seekCanvas: HTMLCanvasElement | null = null
  let seekPaint = ''
  let searchNode: HTMLInputElement | null = null
  let helpNode: HTMLDialogElement | null = null
  let audio: HTMLAudioElement | null = null
  let audioContext: AudioContext | null = null
  let effects: AudioEffects | null = null
  let effectSettings: EffectSettings = sanitizeSettings(undefined)
  let equalizerOpen = false
  let libraryOpen = false

  handle.queueTask(async () => {
    const signal = handle.signal
    const saved = loadPrefs()
    peaksCache = readPeaksCache(globalThis.localStorage)
    const element = new Audio()
    element.crossOrigin = 'anonymous'
    element.preload = 'auto'
    audio = element
    applySavedPrefs(saved)

    const context = new AudioContext()
    audioContext = context
    const chain = new AudioEffects(context, context.createMediaElementSource(element))
    effects = chain
    applySettings(loadSettings())
    const analysis = new AudioAnalysis(context, chain.output)
    analysis.setSmoothing(smoothing)
    analyzer = analysis

    element.addEventListener(
      'play',
      () => {
        playing = true
        refreshIdle()
        showPlayback(playing, position, duration)
        handle.update()
      },
      { signal },
    )
    element.addEventListener(
      'playing',
      () => {
        failures = 0
      },
      { signal },
    )
    element.addEventListener(
      'pause',
      () => {
        playing = false
        playRequested = false
        refreshIdle()
        showPlayback(playing, position, duration)
        persist()
        handle.update()
      },
      { signal },
    )
    element.addEventListener('timeupdate', () => syncPlayback(element), { signal })
    element.addEventListener('durationchange', () => syncPlayback(element), { signal })
    element.addEventListener('loadedmetadata', () => applyPendingSeek(element), { signal })
    element.addEventListener('ended', onEnded, { signal })
    element.addEventListener('error', onLoadError, { signal })
    window.addEventListener('pagehide', persist, { signal })
    window.addEventListener('pointermove', wake, { signal, passive: true })
    window.addEventListener('keydown', onKeyDown, { signal })
    document.addEventListener('fullscreenchange', onFullscreenChange, { signal })
    signal.addEventListener(
      'abort',
      () => {
        window.clearTimeout(idleTimer)
        window.clearTimeout(osdTimer)
      },
      { once: true },
    )

    bindMediaActions(
      {
        play: () => void playTrack(current < 0 ? 0 : current),
        pause: () => element.pause(),
        previous: playPrevious,
        next: () => void playNext(),
        seekTo: seek,
        seekBy: (delta) => seek(Math.min(duration, Math.max(0, position + delta))),
      },
      signal,
    )

    let last = performance.now()
    const tick = (now: number) => {
      if (signal.aborted) return
      requestAnimationFrame(tick)

      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const sampled = analysis.sample(dt)
      beatsSeen = sampled.beatCount

      if (autoSwitch && beatsSeen - beatsAtSwitch >= autoSwitchBeats) {
        chooseEffect((effectIndex + 1) % VISUALIZERS.length)
      }
      const frame = stage?.render(sampled, playing, dt) ?? sampled
      updateCues(frame, now)
      paintSeekbar()

      if (galleryNode?.open && now - lastPreviewAt >= PREVIEW_INTERVAL_MS) {
        lastPreviewAt = now
        previewNodes.forEach((node, index) => {
          const previewEffect = previewEffects[index]
          if (node && previewEffect) Stage.paintPreview(node, previewEffect, frame)
        })
      }
    }
    requestAnimationFrame(tick)

    await loadTracks(signal, saved)
  })

  function applySavedPrefs(saved: PlayerPrefs) {
    volume = saved.volume
    muted = saved.muted
    applyVolume()
    effectIndex = Math.max(0, VISUALIZERS.findIndex((item) => item.name === saved.visualizer))
    effect = VISUALIZERS[effectIndex].create()
    // The stage was created with the default visualizer before the saved one was known, so it is told directly.
    stage?.jump(effect)
    autoSwitch = saved.autoSwitch
    autoSwitchBeats = saved.autoSwitchBeats
    theme = saved.theme
    setActiveTheme(theme)
    sensitivity = saved.sensitivity
    if (stage) stage.sensitivity = sensitivity
    smoothing = saved.smoothing
    shuffle = saved.shuffle
    repeat = saved.repeat
  }

  /** Mute is applied as a zero volume so the saved volume survives unmuting. */
  function applyVolume() {
    if (audio) audio.volume = muted ? 0 : volume
  }

  async function loadTracks(signal: AbortSignal, saved: PlayerPrefs) {
    try {
      const response = await fetch(`${handle.props.apiBase}/api/music`, { signal })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      tracks = await response.json()
    } catch {
      if (signal.aborted) return
      loadFailed = true
    }
    loaded = true
    restoreTrack(saved)
    rebuildOrder()
    handle.update()
  }

  /** Puts the saved track back in place, paused, so reloading never starts playback by itself. */
  function restoreTrack(saved: PlayerPrefs) {
    const index = tracks.findIndex((track) => track.id === saved.trackId)
    if (index < 0 || !audio) return

    pendingSeek = saved.position
    setCurrent(index, true)
    position = saved.position
  }

  function applyPendingSeek(element: HTMLAudioElement) {
    if (pendingSeek > 0 && pendingSeek < element.duration) element.currentTime = pendingSeek
    pendingSeek = 0
  }

  function queueState(): QueueState {
    return { count: tracks.length, current, order, repeat }
  }

  function rebuildOrder() {
    order = shuffle ? shuffledOrder(tracks.length, current) : null
  }

  function streamUrl(track: Track): string {
    return `${handle.props.apiBase}/api/music/${encodeURIComponent(track.id)}/stream`
  }

  function coverUrl(track: Track): string | null {
    return track.cover ? `${handle.props.apiBase}/api/music/${encodeURIComponent(track.id)}/cover` : null
  }

  /** Points the player at a track without starting it. A restore passes `restoring`: it keeps the saved position and shows no title card. */
  function setCurrent(index: number, restoring = false) {
    const track = tracks[index]
    if (!audio || !track) return

    current = index
    position = 0
    duration = 0
    audio.src = streamUrl(track)
    showTrack(track, coverUrl(track))
    if (!restoring) {
      card = { seq: ++cardSeq, track }
      persist()
    }
    requestPeaks(index)
    handle.update()
  }

  /** Decodes a waveform in the background, once the track has been current for a moment. */
  function requestPeaks(index: number) {
    const track = tracks[index]
    if (!track) return

    const key = peaksKey(track)
    if (peaksCache.has(key) || failedPeaks.has(key) || !canDecode(track.size)) return

    window.setTimeout(() => {
      if (handle.signal.aborted || current !== index || peaksCache.has(key)) return

      loadPeaks(streamUrl(track), handle.signal)
        .then((peaks) => {
          peaksCache.set(key, peaks)
          writePeaksCache(globalThis.localStorage, peaksCache)
          handle.update()
        })
        .catch(() => {
          failedPeaks.add(key)
        })
    }, PEAK_DELAY_MS)
  }

  /** Repaints the seekbar only when its visible state changed, so idle frames cost nothing. */
  function paintSeekbar() {
    const node = seekCanvas
    if (!node) return

    const track = tracks[current]
    const peaks = track ? (peaksCache.get(peaksKey(track)) ?? null) : null
    const progress = duration > 0 ? Math.min(1, position / duration) : 0
    const key = `${current}:${Math.round(progress * 400)}:${peaks ? 1 : 0}:${accentCue}:${node.clientWidth}`
    if (key === seekPaint) return

    seekPaint = key
    paintWaveform(node, peaks, progress, accentCue || 'hsl(200, 90%, 62%)', 'rgba(255, 255, 255, 0.16)')
  }

  async function playTrack(index: number) {
    if (!audio || !audioContext || !tracks[index]) return

    if (index !== current) setCurrent(index)
    playRequested = true

    const started = audio.play()
    void audioContext.resume()
    try {
      await started
    } catch (error) {
      if (errorName(error) === 'NotAllowedError') notify('Autoplay is blocked. Press play to start.')
      else if (errorName(error) !== 'AbortError') console.error(error)
    }
  }

  function playNext() {
    const next = trackAt(queueState(), 1)
    if (next === null) {
      playRequested = false
      audio?.pause()
      return Promise.resolve()
    }

    return playTrack(next)
  }

  function playPrevious() {
    if (audio && audio.currentTime > SKIP_BACK_THRESHOLD_SECONDS) {
      seek(0)
      return
    }

    const previous = trackAt(queueState(), -1)
    if (previous !== null) void playTrack(previous)
  }

  function onEnded() {
    if (repeat === 'one' && audio) {
      audio.currentTime = 0
      void playTrack(current)
      return
    }

    void playNext()
  }

  function onLoadError() {
    if (!tracks[current]) return

    const title = tracks[current].title
    failures++
    if (failures >= tracks.length) {
      playRequested = false
      notify('None of the tracks could be played. Check the music/ folder.')
      handle.update()
      return
    }

    notify(`Could not play "${title}". Skipping.`)
    if (playRequested) void playNext()
    else handle.update()
  }

  function errorName(error: unknown): string {
    return error instanceof DOMException ? error.name : ''
  }

  function notify(text: string) {
    const id = ++toastSeq
    toasts = [...toasts.slice(-2), { id, text }]
    handle.update()

    setTimeout(() => {
      if (handle.signal.aborted) return
      toasts = toasts.filter((toast) => toast.id !== id)
      handle.update()
    }, TOAST_MS)
  }

  /** Shows a short confirmation in the middle of the stage, such as "Volume 70%". */
  function flash(text: string) {
    osd = { seq: ++osdSeq, text }
    window.clearTimeout(osdTimer)
    osdTimer = window.setTimeout(() => {
      osdTimer = undefined
      if (handle.signal.aborted) return
      osd = null
      handle.update()
    }, OSD_MS)
    handle.update()
  }

  function persist() {
    savePrefs({
      volume,
      muted,
      visualizer: VISUALIZERS[effectIndex].name,
      theme,
      sensitivity,
      smoothing,
      autoSwitch,
      autoSwitchBeats,
      shuffle,
      repeat,
      trackId: tracks[current]?.id ?? null,
      position,
    })
    savedAt = performance.now()
  }

  function syncPlayback(element: HTMLAudioElement) {
    position = element.currentTime
    duration = Number.isFinite(element.duration) ? element.duration : 0
    showPlayback(playing, position, duration)
    if (performance.now() - savedAt > SAVE_INTERVAL_MS) persist()
    handle.update()
  }

  function playFromLibrary(index: number) {
    libraryOpen = false
    void playTrack(index)
  }

  function togglePlayback() {
    if (!audio) return
    if (audio.paused) void playTrack(current < 0 ? 0 : current)
    else audio.pause()
  }

  function chooseEffect(index: number) {
    effectIndex = index
    effect = VISUALIZERS[index].create()
    stage?.setEffect(effect)
    beatsAtSwitch = beatsSeen
    persist()
    handle.update()
  }

  function cycleVisualizer(step: number) {
    const count = VISUALIZERS.length
    chooseEffect((effectIndex + step + count) % count)
    flash(VISUALIZERS[effectIndex].name)
  }

  function toggleAutoSwitch(enabled: boolean) {
    autoSwitch = enabled
    beatsAtSwitch = beatsSeen
    persist()
    handle.update()
  }

  function toggleShuffle() {
    shuffle = !shuffle
    rebuildOrder()
    persist()
    handle.update()
  }

  function cycleRepeat() {
    repeat = nextRepeatMode(repeat)
    persist()
    handle.update()
  }

  function seek(seconds: number) {
    if (!audio) return
    audio.currentTime = seconds
    position = seconds
    handle.update()
  }

  function nudge(delta: number) {
    if (!audio || !Number.isFinite(audio.duration)) return

    seek(Math.min(audio.duration, Math.max(0, audio.currentTime + delta)))
    flash(`${delta > 0 ? '+' : '−'}${Math.abs(delta)}s`)
  }

  function setVolume(next: number) {
    volume = Math.round(Math.min(1, Math.max(0, next)) * 100) / 100
    if (volume > 0) muted = false
    applyVolume()
    persist()
    handle.update()
  }

  function changeVolume(delta: number) {
    setVolume(volume + delta)
    flash(`Volume ${Math.round(volume * 100)}%`)
  }

  function toggleMute() {
    muted = !muted
    applyVolume()
    persist()
    flash(muted ? 'Muted' : `Volume ${Math.round(volume * 100)}%`)
  }

  function applySettings(next: EffectSettings) {
    effectSettings = next
    effects?.apply(next)
    if (audio) {
      audio.playbackRate = next.speed
      audio.preservesPitch = next.keepPitch
    }
  }

  function updateSettings(changes: Partial<EffectSettings>) {
    const next = { ...effectSettings, ...changes }
    applySettings(next)
    saveSettings(next)
    handle.update()
  }

  /** Pushes beat, level and accent into CSS variables, and the chips into text. Writes are skipped when nothing visible changed. */
  function updateCues(frame: Frame, now: number) {
    if (!page) return

    const beat = String(Math.round(frame.beat * 50) / 50)
    if (beat !== beatCue) {
      beatCue = beat
      page.style.setProperty('--beat', beat)
    }
    const level = String(Math.round(Math.min(1, frame.level) * 50) / 50)
    if (level !== levelCue) {
      levelCue = level
      page.style.setProperty('--level', level)
    }
    const accent = `hsl(${Math.round(themedHue(theme, frame.hue))}, 90%, 62%)`
    if (accent !== accentCue) {
      accentCue = accent
      page.style.setProperty('--accent', accent)
    }

    if (now - lastCueAt < CUE_INTERVAL_MS) return
    lastCueAt = now
    setText(chipNodes.bpm, frame.bpm > 0 ? String(frame.bpm) : '—')
    setText(chipNodes.note, frame.note >= 0 ? NOTE_NAMES[frame.note] : '—')
    setText(chipNodes.level, `${Math.round(frame.level * 100)}%`)
  }

  function setText(node: HTMLElement | undefined, text: string) {
    if (node && node.textContent !== text) node.textContent = text
  }

  function openGallery() {
    if (!galleryNode || galleryNode.open) return

    previewEffects = VISUALIZERS.map((item) => item.create())
    lastPreviewAt = 0
    galleryNode.showModal()
  }

  function closeGallery() {
    galleryNode?.close()
    previewEffects = []
  }

  function openTune() {
    if (tuneNode && !tuneNode.open) tuneNode.showModal()
  }

  // Immersive mode: theater hides the chrome, fullscreen covers the whole player. Both let the HUD fade while playing.

  function immersive(): boolean {
    return theater || inFullscreen
  }

  /** Restarts the idle countdown. The dock fades only while playing in an immersive mode, and never with the EQ open. */
  function refreshIdle() {
    window.clearTimeout(idleTimer)
    idleTimer = undefined
    idle = false
    if (!immersive() || !playing) return

    idleTimer = window.setTimeout(() => {
      idleTimer = undefined
      if (equalizerOpen || handle.signal.aborted) return
      idle = true
      handle.update()
    }, IDLE_MS)
  }

  function wake() {
    const wasIdle = idle
    refreshIdle()
    if (wasIdle) handle.update()
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
      return
    }

    void page?.requestFullscreen().catch(() => notify('The browser did not allow fullscreen.'))
  }

  function onFullscreenChange() {
    inFullscreen = document.fullscreenElement !== null && document.fullscreenElement === page
    refreshIdle()
    handle.update()
  }

  function toggleTheater() {
    theater = !theater
    refreshIdle()
    flash(theater ? 'Theater on' : 'Theater off')
  }

  function toggleEqualizer() {
    equalizerOpen = !equalizerOpen
    refreshIdle()
    handle.update()
  }

  function openHelp() {
    if (helpNode && !helpNode.open) helpNode.showModal()
  }

  function focusSearch() {
    theater = false
    libraryOpen = true
    sidebarTab = 'library'
    refreshIdle()
    handle.update()
    // The sidebar is hidden until the next render, so focus after the DOM catches up.
    window.setTimeout(() => searchNode?.focus(), 30)
  }

  /** Esc closes the innermost panel first: drawer, then EQ, then theater. */
  function closePanels() {
    if (libraryOpen) libraryOpen = false
    else if (equalizerOpen) equalizerOpen = false
    else if (theater) theater = false
    else return

    refreshIdle()
    handle.update()
  }

  function runShortcut(action: ShortcutAction) {
    switch (action) {
      case 'togglePlayback': {
        const wasPaused = audio?.paused ?? true
        togglePlayback()
        flash(wasPaused ? 'Play' : 'Pause')
        return
      }
      case 'seekBack':
        nudge(-SEEK_STEP_SECONDS)
        return
      case 'seekForward':
        nudge(SEEK_STEP_SECONDS)
        return
      case 'seekBackLong':
        nudge(-SEEK_STEP_LONG_SECONDS)
        return
      case 'seekForwardLong':
        nudge(SEEK_STEP_LONG_SECONDS)
        return
      case 'volumeUp':
        changeVolume(VOLUME_STEP)
        return
      case 'volumeDown':
        changeVolume(-VOLUME_STEP)
        return
      case 'toggleMute':
        toggleMute()
        return
      case 'next':
        void playNext()
        return
      case 'previous':
        playPrevious()
        return
      case 'nextVisualizer':
        cycleVisualizer(1)
        return
      case 'previousVisualizer':
        cycleVisualizer(-1)
        return
      case 'toggleAutoSwitch':
        toggleAutoSwitch(!autoSwitch)
        flash(`Auto switch ${autoSwitch ? 'on' : 'off'}`)
        return
      case 'toggleShuffle':
        toggleShuffle()
        flash(`Shuffle ${shuffle ? 'on' : 'off'}`)
        return
      case 'cycleRepeat':
        cycleRepeat()
        flash(`Repeat ${repeat}`)
        return
      case 'toggleEqualizer':
        toggleEqualizer()
        return
      case 'toggleTheater':
        toggleTheater()
        return
      case 'toggleFullscreen':
        toggleFullscreen()
        return
      case 'openHelp':
        openHelp()
        return
      case 'focusSearch':
        focusSearch()
        return
      case 'openGallery':
        openGallery()
        return
      case 'openTune':
        openTune()
        return
      case 'close':
        closePanels()
        return
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
    // While a dialog is open, its own controls and Esc handle the keys.
    if (helpNode?.open || galleryNode?.open || tuneNode?.open) return

    const target = event.target
    if (isTextEntry(target)) {
      if (event.key === 'Escape' && target instanceof HTMLElement) target.blur()
      return
    }
    // Arrow keys belong to a focused slider, so the volume and EQ ranges keep their native behaviour.
    if (target instanceof HTMLInputElement && target.type === 'range' && event.key.startsWith('Arrow')) return
    // The waveform seekbar handles its own navigation keys.
    if (target instanceof HTMLElement && target.getAttribute('role') === 'slider' && SLIDER_NAV_KEYS.includes(event.key)) return
    // A focused button keeps Space for activating itself.
    if (event.key === ' ' && target instanceof HTMLButtonElement) return

    const action = matchShortcut(event)
    if (!action) return

    event.preventDefault()
    wake()
    runShortcut(action)
  }

  return () => {
    const track = tracks[current]
    const response = effects ? curvePoints(effects.responseAt(CURVE_FREQUENCIES)) : ''
    const status = loadFailed
      ? 'Could not load the music list. Check the API and the music/ folder.'
      : loaded && tracks.length === 0
        ? 'Put audio files (mp3, wav, flac, ogg, m4a, aac) in the music/ folder.'
        : ''

    return (
      <section
        mix={[
          pageStyle,
          ref((node, signal) => {
            page = node
            signal.addEventListener('abort', () => {
              if (page === node) page = null
            })
          }),
        ]}
        data-theater={theater ? 'true' : 'false'}
        data-immersive={immersive() ? 'true' : 'false'}
        data-idle={idle ? 'true' : 'false'}
      >
        <header mix={headerStyle}>
          <div mix={brandStyle}>
            <span mix={libraryToggleSlotStyle}>
              <button
                type="button"
                aria-label="Library"
                aria-expanded={libraryOpen ? 'true' : 'false'}
                mix={[
                  iconButtonStyle,
                  on('click', () => {
                    libraryOpen = !libraryOpen
                    handle.update()
                  }),
                ]}
              >
                {icon(MENU_PATH, { stroke: true })}
              </button>
            </span>
            <span mix={brandMarkStyle} aria-hidden="true" />
            <div mix={headerTextStyle}>
              <p mix={eyebrowStyle}>{track ? 'Now playing' : 'Ready'}</p>
              <h1 mix={titleStyle}>{track?.title ?? 'Audio Visualizer'}</h1>
            </div>
          </div>
          <span mix={badgeStyle}>{VISUALIZERS[effectIndex].name}</span>
        </header>

        <div mix={mainStyle}>
          <div mix={stageStyle}>
            <canvas
              mix={[
                canvasStyle,
                ref((node, signal) => {
                  stage = new Stage(node, effect)
                  stage.sensitivity = sensitivity
                  signal.addEventListener('abort', () => {
                    if (stage?.node === node) stage = null
                  })
                }),
              ]}
            />
            {status ? <p mix={overlayStyle}>{status}</p> : null}
            {TitleCard(card)}
            {Osd(osd)}
            <div mix={hudStyle} aria-live="off">
              <span mix={chipStyle}>
                BPM <b mix={[chipValueStyle, ref((node) => (chipNodes.bpm = node))]}>—</b>
              </span>
              <span mix={chipStyle}>
                Note <b mix={[chipValueStyle, ref((node) => (chipNodes.note = node))]}>—</b>
              </span>
              <span mix={chipStyle}>
                Level <b mix={[chipValueStyle, ref((node) => (chipNodes.level = node))]}>0%</b>
              </span>
            </div>
            <div mix={toolsStyle}>
              <button type="button" mix={[chipStyle, on('click', openGallery)]} aria-haspopup="dialog">
                Browse <kbd mix={keyHintStyle}>G</kbd>
              </button>
              <button type="button" mix={[chipStyle, on('click', openTune)]} aria-haspopup="dialog">
                Tune <kbd mix={keyHintStyle}>U</kbd>
              </button>
            </div>
          </div>

          {Sidebar({
            tracks,
            visible: filterLibrary(tracks, query),
            upcoming: upNext(queueState(), 8),
            tab: sidebarTab,
            query,
            current,
            playing,
            effectIndex,
            autoSwitch,
            open: libraryOpen,
            coverUrl,
            onPlay: playFromLibrary,
            onTab: (next) => {
              sidebarTab = next
              handle.update()
            },
            onQuery: (next) => {
              query = next
              handle.update()
            },
            bindSearch: (node) => {
              searchNode = node
            },
            onChooseEffect: chooseEffect,
            onToggleAutoSwitch: toggleAutoSwitch,
          })}
        </div>

        <div
          mix={[
            scrimStyle,
            on('click', () => {
              libraryOpen = false
              handle.update()
            }),
          ]}
          data-open={libraryOpen ? 'true' : 'false'}
          aria-hidden="true"
        />

        <div mix={bottomStyle}>
          {EqualizerPanel({ open: equalizerOpen, settings: effectSettings, response, onUpdate: updateSettings })}
          {Dock({
            track,
            coverSrc: track ? coverUrl(track) : null,
            playing,
            position,
            duration,
            volume,
            muted,
            equalizerOpen,
            theater,
            shuffle,
            repeat,
            onPrevious: playPrevious,
            onTogglePlayback: togglePlayback,
            onNext: () => void playNext(),
            onSeek: seek,
            onVolume: setVolume,
            onToggleMute: toggleMute,
            onToggleEqualizer: toggleEqualizer,
            onToggleTheater: toggleTheater,
            onToggleShuffle: () => {
              toggleShuffle()
              flash(`Shuffle ${shuffle ? 'on' : 'off'}`)
            },
            onCycleRepeat: () => {
              cycleRepeat()
              flash(`Repeat ${repeat}`)
            },
            onFullscreen: toggleFullscreen,
            onOpenHelp: openHelp,
            peaks: track ? (peaksCache.get(peaksKey(track)) ?? null) : null,
            bindSeek: (node) => {
              seekCanvas = node
            },
          })}
        </div>

        {GalleryPanel({
          bind: (node) => {
            galleryNode = node
          },
          close: closeGallery,
          current: effectIndex,
          bindPreview: (index, node) => {
            previewNodes[index] = node
          },
          onChoose: (index) => {
            closeGallery()
            chooseEffect(index)
          },
        })}
        {TunePanel({
          bind: (node) => {
            tuneNode = node
          },
          close: () => tuneNode?.close(),
          theme,
          sensitivity,
          smoothing,
          autoSwitch,
          autoSwitchBeats,
          onTheme: (next) => {
            theme = next
            setActiveTheme(next)
            persist()
            handle.update()
          },
          onSensitivity: (next) => {
            sensitivity = next
            if (stage) stage.sensitivity = next
            persist()
            handle.update()
          },
          onSmoothing: (next) => {
            smoothing = next
            analyzer?.setSmoothing(next)
            persist()
            handle.update()
          },
          onAutoSwitchBeats: (beats) => {
            autoSwitchBeats = beats
            beatsAtSwitch = beatsSeen
            persist()
            handle.update()
          },
        })}
        {HelpDialog({
          bind: (node) => {
            helpNode = node
          },
          close: () => helpNode?.close(),
        })}
        {Toasts(toasts)}
      </section>
    )
  }
})

/** True for fields where the user types, so letter keys belong to the field. */
function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true

  return target instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(target.type)
}

const pageStyle = css({
  minHeight: '100vh',
  boxSizing: 'border-box',
  padding: '20px 24px 24px',
  display: 'grid',
  gridTemplateRows: 'auto 1fr auto',
  gap: '16px',
  color: '#e8ebf2',
  background: `radial-gradient(1100px 620px at 15% -10%, color-mix(in oklch, ${accent} 22%, transparent), transparent 60%), radial-gradient(900px 500px at 100% 110%, color-mix(in oklch, ${accent} 16%, transparent), transparent 60%), #07080d`,
  font: "14px/1.5 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  transition: 'background 300ms linear',
  '&[data-theater="true"]': { gridTemplateRows: 'minmax(0, 1fr) auto' },
  '&[data-immersive="true"]': { padding: '12px 16px 14px' },
  '&[data-idle="true"]': { cursor: 'none' },
  '&:fullscreen': { height: '100vh', overflow: 'hidden' },
  '@media (max-width: 900px)': { padding: '14px 14px 18px' },
})

const headerStyle = css({
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '16px',
  minWidth: 0,
  '[data-theater="true"] &': { display: 'none' },
})

const brandStyle = css({ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 })

const libraryToggleSlotStyle = css({
  display: 'none',
  '@media (max-width: 900px)': { display: 'block' },
})

const brandMarkStyle = css({
  flex: 'none',
  width: '10px',
  height: '10px',
  borderRadius: '50%',
  background: accent,
  boxShadow: `0 0 18px 2px color-mix(in oklch, ${accent} 70%, transparent)`,
})

const headerTextStyle = css({ minWidth: 0 })

const titleStyle = css({
  margin: '2px 0 0',
  fontSize: '20px',
  fontWeight: 700,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
})

const badgeStyle = css({
  flex: 'none',
  padding: '6px 12px',
  borderRadius: '999px',
  border: `1px solid color-mix(in oklch, ${accent} 60%, transparent)`,
  color: accent,
  fontSize: '12px',
  whiteSpace: 'nowrap',
})

const mainStyle = css({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) 300px',
  gap: '16px',
  minHeight: 0,
  '[data-theater="true"] &': { gridTemplateColumns: 'minmax(0, 1fr)' },
  '@media (max-width: 900px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
})

const stageStyle = css({
  position: 'relative',
  height: STAGE_HEIGHT,
  borderRadius: '20px',
  overflow: 'hidden',
  background: '#000',
  border: `1px solid ${hairline}`,
  boxShadow: `0 30px calc(80px + var(--beat, 0) * 60px) -30px color-mix(in oklch, ${accent} calc(55% + var(--beat, 0) * 35%), transparent)`,
  '[data-immersive="true"] &': { height: 'calc(100vh - 196px)', minHeight: '320px' },
  // Theater hides the header too, so the stage can take that space back.
  '[data-theater="true"] &': { height: 'calc(100vh - 140px)' },
  '@media (max-width: 900px)': { height: 'clamp(260px, 52vh, 620px)' },
})

const canvasStyle = css({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  display: 'block',
})

const overlayStyle = css({
  position: 'absolute',
  inset: 0,
  margin: 0,
  display: 'grid',
  placeItems: 'center',
  color: 'rgba(255, 255, 255, 0.6)',
  pointerEvents: 'none',
})

const scrimStyle = css({
  display: 'none',
  '@media (max-width: 900px)': {
    '&[data-open="true"]': {
      display: 'block',
      position: 'fixed',
      inset: 0,
      zIndex: 20,
      background: 'rgba(3, 4, 8, 0.6)',
      backdropFilter: 'blur(3px)',
    },
  },
})

const bottomStyle = css({ display: 'grid', gap: '4px' })

const hudStyle = css({
  position: 'absolute',
  top: '14px',
  left: '14px',
  display: 'flex',
  flexWrap: 'wrap',
  gap: '6px',
  pointerEvents: 'none',
  '@media (max-width: 900px)': { top: '10px', left: '10px' },
})

const chipValueStyle = css({ fontWeight: 700, fontVariantNumeric: 'tabular-nums', marginLeft: '4px', color: accent })

const toolsStyle = css({
  position: 'absolute',
  top: '14px',
  right: '14px',
  display: 'flex',
  gap: '6px',
  // On small screens the tools move to the bottom corner, clear of the HUD chips.
  '@media (max-width: 900px)': { top: 'auto', bottom: '10px', right: '10px' },
})

const keyHintStyle = css({
  marginLeft: '4px',
  padding: '0 4px',
  borderRadius: '4px',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  fontFamily: 'inherit',
  fontSize: '10px',
  opacity: 0.6,
})
