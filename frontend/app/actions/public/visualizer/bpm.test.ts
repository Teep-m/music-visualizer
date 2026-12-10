import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { estimateBpm } from './bpm.ts'

/** Beat times for a steady tempo, starting at `start` seconds. */
function beats(bpm: number, count: number, start = 0): number[] {
  return Array.from({ length: count }, (_, index) => start + (index * 60) / bpm)
}

describe('estimateBpm', () => {
  it('returns null until there are enough beats', () => {
    assert.equal(estimateBpm([]), null)
    assert.equal(estimateBpm([0, 0.5]), null)
  })

  it('reads a steady tempo', () => {
    assert.equal(estimateBpm(beats(120, 9)), 120)
    assert.equal(estimateBpm(beats(96, 9)), 96)
  })

  it('folds half and double tempo into 70–180 BPM', () => {
    assert.equal(estimateBpm(beats(60, 9)), 120)
    assert.equal(estimateBpm(beats(200, 9)), 100)
  })

  it('ignores a stray beat when the median holds', () => {
    const times = beats(128, 8)
    times.splice(4, 0, times[3] + 0.05)

    assert.equal(estimateBpm(times), 128)
  })
})
