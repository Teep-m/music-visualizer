import * as assert from 'remix/assert'
import { describe, it } from 'remix/test'

import {
  filterLibrary,
  nextRepeatMode,
  shuffledOrder,
  trackAt,
  upNext,
  type QueueState,
} from './queue.ts'

const queue = (overrides: Partial<QueueState> = {}): QueueState => ({
  count: 4,
  current: 0,
  order: null,
  repeat: 'off',
  ...overrides,
})

describe('shuffledOrder', () => {
  it('is a permutation that starts with the current track', () => {
    const order = shuffledOrder(6, 2, () => 0.5)

    assert.equal(order[0], 2)
    assert.deepEqual([...order].sort(), [0, 1, 2, 3, 4, 5])
  })
})

describe('trackAt', () => {
  it('steps forward and back through the library order', () => {
    assert.equal(trackAt(queue({ current: 1 }), 1), 2)
    assert.equal(trackAt(queue({ current: 1 }), -1), 0)
  })

  it('follows a shuffled order', () => {
    const state = queue({ current: 3, order: [3, 0, 2, 1] })

    assert.equal(trackAt(state, 1), 0)
    assert.equal(trackAt(state, -1), null)
  })

  it('stops at the end unless repeat is all', () => {
    assert.equal(trackAt(queue({ current: 3 }), 1), null)
    assert.equal(trackAt(queue({ current: 3, repeat: 'all' }), 1), 0)
    assert.equal(trackAt(queue({ current: 0, repeat: 'all' }), -1), 3)
  })
})

describe('upNext', () => {
  it('lists the following tracks and wraps only with repeat all', () => {
    assert.deepEqual(upNext(queue({ current: 2 }), 5), [3])
    assert.deepEqual(upNext(queue({ current: 2, repeat: 'all' }), 5), [3, 0, 1, 2])
  })
})

describe('filterLibrary', () => {
  it('matches every word against the title or artist, ignoring case', () => {
    const tracks = [
      { title: 'Night Drive', artist: 'Sirius' },
      { title: 'Endless Tears', artist: 'CLIFF EDGE' },
      { title: 'Street Lights', artist: null },
    ]

    assert.deepEqual(filterLibrary(tracks, 'sirius'), [0])
    assert.deepEqual(filterLibrary(tracks, '  cliff tears '), [1])
    assert.deepEqual(filterLibrary(tracks, ''), [0, 1, 2])
  })
})

describe('nextRepeatMode', () => {
  it('cycles off, all, one', () => {
    assert.equal(nextRepeatMode('off'), 'all')
    assert.equal(nextRepeatMode('all'), 'one')
    assert.equal(nextRepeatMode('one'), 'off')
  })
})
