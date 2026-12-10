import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import { canDecode, peaksKey, PEAK_BUCKETS, readPeaksCache, reducePeaks, writePeaksCache } from './peaks.ts'

describe('reducePeaks', () => {
  it('returns silence for empty input', () => {
    const peaks = reducePeaks([], 4)
    assert.deepEqual(Array.from(peaks), [0, 0, 0, 0])
  })

  it('normalises so the loudest bucket is 1', () => {
    const samples = new Float32Array(8)
    samples[1] = 0.5
    samples[6] = -1
    const peaks = reducePeaks([samples], 4)

    assert.equal(peaks[0], 0.5)
    assert.equal(peaks[3], 1)
    assert.equal(peaks[1], 0)
  })

  it('takes the largest value across channels', () => {
    const left = new Float32Array([0.2, 0, 0, 0])
    const right = new Float32Array([0, 0.8, 0, 0])
    const peaks = reducePeaks([left, right], 2)

    assert.equal(peaks[0], 1)
    assert.equal(peaks[1], 0)
  })

  it('still produces the requested number of buckets for short audio', () => {
    const peaks = reducePeaks([new Float32Array([0.5, -0.5])], PEAK_BUCKETS)
    assert.equal(peaks.length, PEAK_BUCKETS)
  })
})

describe('decode limit', () => {
  it('allows files up to 150 MB and no larger', () => {
    assert.ok(canDecode(150 * 1024 * 1024))
    assert.ok(!canDecode(150 * 1024 * 1024 + 1))
  })
})

describe('peaks cache', () => {
  it('builds keys from id, size and modified time', () => {
    assert.equal(peaksKey({ id: 'a.mp3', size: 10, modified: 5 }), 'a.mp3:10:5')
  })

  it('round-trips peaks through storage and drops corrupt entries', () => {
    const stored: Record<string, string> = {}
    const storage = {
      getItem: (key: string) => stored[key] ?? null,
      setItem: (key: string, value: string) => {
        stored[key] = value
      },
    }

    const peaks = new Float32Array(PEAK_BUCKETS).fill(1)
    writePeaksCache(storage, new Map([['song:1:2', peaks]]))
    const loaded = readPeaksCache(storage)
    assert.equal(loaded.get('song:1:2')?.[0], 1)

    stored['visualizer.peaks'] = JSON.stringify({ broken: [1, 2, 3] })
    assert.equal(readPeaksCache(storage).size, 0)
  })
})
