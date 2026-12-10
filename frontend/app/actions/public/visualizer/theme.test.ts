import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { isThemeName, themedHue, themeSaturation } from './theme.ts'

describe('themedHue', () => {
  it('leaves the pitch hue alone in the Pitch theme, wrapped to 0–360', () => {
    assert.equal(themedHue('Pitch', 200), 200)
    assert.equal(themedHue('Pitch', 380), 20)
    assert.equal(themedHue('Pitch', -30), 330)
  })

  it('maps the full wheel into the theme range', () => {
    assert.equal(themedHue('Neon', 0), 280)
    assert.equal(themedHue('Neon', 180), 305)
    assert.equal(themedHue('Ocean', 360), 175)
  })

  it('keeps every theme hue inside its own range', () => {
    for (let hue = 0; hue < 720; hue += 17) {
      const mapped = themedHue('Sunset', hue)
      assert.ok(mapped >= 0 && mapped <= 55)
    }
  })
})

describe('themeSaturation', () => {
  it('desaturates Mono far more than the colour themes', () => {
    assert.ok(themeSaturation('Mono') < 0.2)
    assert.equal(themeSaturation('Pitch'), 1)
  })
})

describe('isThemeName', () => {
  it('accepts known names and rejects anything else', () => {
    assert.ok(isThemeName('Aurora'))
    assert.ok(!isThemeName('Rainbow'))
    assert.ok(!isThemeName(42))
  })
})
