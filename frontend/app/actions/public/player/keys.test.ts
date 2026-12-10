import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { BINDINGS, bindingKeys, matchShortcut } from './keys.ts'

describe('matchShortcut', () => {
  it('maps plain keys to their actions', () => {
    assert.equal(matchShortcut({ key: ' ', shiftKey: false }), 'togglePlayback')
    assert.equal(matchShortcut({ key: 'k', shiftKey: false }), 'togglePlayback')
    assert.equal(matchShortcut({ key: 'ArrowLeft', shiftKey: false }), 'seekBack')
    assert.equal(matchShortcut({ key: 'Escape', shiftKey: false }), 'close')
  })

  it('tells shifted and unshifted keys apart', () => {
    assert.equal(matchShortcut({ key: 'ArrowLeft', shiftKey: true }), 'seekBackLong')
    assert.equal(matchShortcut({ key: 'V', shiftKey: true }), 'previousVisualizer')
    assert.equal(matchShortcut({ key: 'v', shiftKey: false }), 'nextVisualizer')
    assert.equal(matchShortcut({ key: 'r', shiftKey: true }), null)
  })

  it('reads the question mark as a shifted key', () => {
    assert.equal(matchShortcut({ key: '?', shiftKey: true }), 'openHelp')
    assert.equal(matchShortcut({ key: '/', shiftKey: true }), 'openHelp')
    assert.equal(matchShortcut({ key: '/', shiftKey: false }), 'focusSearch')
  })

  it('ignores keys without a binding', () => {
    assert.equal(matchShortcut({ key: 'x', shiftKey: false }), null)
  })
})

describe('bindings', () => {
  it('give every binding a readable label for the help dialog', () => {
    for (const binding of BINDINGS) {
      assert.ok(binding.label.length > 0)
      assert.ok(bindingKeys(binding).length > 0)
    }
    assert.equal(bindingKeys(BINDINGS.find((item) => item.action === 'seekBackLong')!), 'Shift+←')
  })
})
