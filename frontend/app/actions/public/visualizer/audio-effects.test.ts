import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { BANDS, PRESETS, sanitizeSettings } from './audio-effects.ts'

describe('audio effects presets', () => {
  it('every preset has one gain per band within the slider range', () => {
    for (const [name, gains] of Object.entries(PRESETS)) {
      assert.equal(gains.length, BANDS.length, name)
      for (const gain of gains) assert.ok(gain >= -12 && gain <= 12, `${name}: ${gain}`)
    }
  })
})

describe('sanitizeSettings', () => {
  it('returns defaults for missing input', () => {
    const settings = sanitizeSettings(undefined)

    assert.deepEqual(settings.gains, BANDS.map(() => 0))
    assert.equal(settings.reverb, 0)
    assert.equal(settings.dynamics, 'limiter')
    assert.equal(settings.pan, 0)
    assert.equal(settings.speed, 1)
    assert.equal(settings.keepPitch, true)
  })

  it('clamps out-of-range values and replaces invalid ones', () => {
    const settings = sanitizeSettings({
      gains: [99, -99],
      reverb: 5,
      dynamics: 'bogus',
      pan: -7,
      speed: 0,
      keepPitch: 'yes',
    })

    assert.equal(settings.gains.length, BANDS.length)
    assert.equal(settings.gains[0], 12)
    assert.equal(settings.gains[1], -12)
    assert.equal(settings.gains[2], 0)
    assert.equal(settings.reverb, 1)
    assert.equal(settings.dynamics, 'limiter')
    assert.equal(settings.pan, -1)
    assert.equal(settings.speed, 0.5)
    assert.equal(settings.keepPitch, true)
  })
})
