import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { DEFAULT_PREFS, sanitizePrefs } from './prefs.ts'

describe('sanitizePrefs', () => {
  it('returns defaults when nothing usable was saved', () => {
    assert.deepEqual(sanitizePrefs(undefined), DEFAULT_PREFS)
    assert.deepEqual(sanitizePrefs('not an object'), DEFAULT_PREFS)
  })

  it('keeps valid values and repairs invalid ones', () => {
    const prefs = sanitizePrefs({
      volume: 4,
      visualizer: 'Tunnel',
      shuffle: 'yes',
      repeat: 'forever',
      trackId: 'Song.wav',
      position: -3,
    })

    assert.equal(prefs.volume, 1)
    assert.equal(prefs.visualizer, 'Tunnel')
    assert.equal(prefs.shuffle, false)
    assert.equal(prefs.repeat, DEFAULT_PREFS.repeat)
    assert.equal(prefs.trackId, 'Song.wav')
    assert.equal(prefs.position, 0)
  })

  it('repairs the tuning settings', () => {
    const prefs = sanitizePrefs({ theme: 'Rainbow', sensitivity: 9, smoothing: -1, autoSwitchBeats: 12 })

    assert.equal(prefs.theme, DEFAULT_PREFS.theme)
    assert.equal(prefs.sensitivity, 2)
    assert.equal(prefs.smoothing, 0)
    assert.equal(prefs.autoSwitchBeats, DEFAULT_PREFS.autoSwitchBeats)
  })
})
