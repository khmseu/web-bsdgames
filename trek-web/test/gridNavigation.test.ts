import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextGridPosition } from '../src/gridNavigation.ts'

function key(key: string, modifiers: Partial<Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'>> = {}) {
  return { key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, ...modifiers }
}

test('grid arrows move one cell and stop at the edge for both map sizes', () => {
  for (const size of [8, 10]) {
    assert.deepEqual(nextGridPosition(key('ArrowUp'), 3, 4, size), [2, 4])
    assert.deepEqual(nextGridPosition(key('ArrowDown'), size - 1, 4, size), [size - 1, 4])
    assert.deepEqual(nextGridPosition(key('ArrowLeft'), 3, 0, size), [3, 0])
    assert.deepEqual(nextGridPosition(key('ArrowRight'), 3, 4, size), [3, 5])
  }
})

test('home and end move within the row or to a grid corner with control', () => {
  for (const size of [8, 10]) {
    assert.deepEqual(nextGridPosition(key('Home'), 3, 4, size), [3, 0])
    assert.deepEqual(nextGridPosition(key('End'), 3, 4, size), [3, size - 1])
    assert.deepEqual(nextGridPosition(key('Home', { ctrlKey: true }), 3, 4, size), [0, 0])
    assert.deepEqual(nextGridPosition(key('End', { ctrlKey: true }), 3, 4, size), [size - 1, size - 1])
  }
})

test('grid navigation leaves activation, unrelated keys, and modified shortcuts alone', () => {
  for (const event of [key('Enter'), key(' '), key('Tab'), key('ArrowUp', { ctrlKey: true }),
    key('Home', { altKey: true }), key('End', { metaKey: true }), key('ArrowRight', { shiftKey: true })]) {
    assert.equal(nextGridPosition(event, 3, 4, 8), null)
  }
})

test('grid navigation handles every cell and modifier combination on both maps', () => {
  for (const size of [8, 10]) for (let x = 0; x < size; x++) for (let y = 0; y < size; y++) {
    const destinations: Record<string, [number, number]> = {
      ArrowUp: [Math.max(0, x - 1), y],
      ArrowDown: [Math.min(size - 1, x + 1), y],
      ArrowLeft: [x, Math.max(0, y - 1)],
      ArrowRight: [x, Math.min(size - 1, y + 1)],
      Home: [x, 0],
      End: [x, size - 1],
    }
    for (const [pressed, normal] of Object.entries(destinations)) for (let mask = 0; mask < 16; mask++) {
      const event = key(pressed, {
        altKey: !!(mask & 1), ctrlKey: !!(mask & 2),
        metaKey: !!(mask & 4), shiftKey: !!(mask & 8),
      })
      const expected = mask === 0 ? normal : mask === 2 && pressed === 'Home' ? [0, 0]
        : mask === 2 && pressed === 'End' ? [size - 1, size - 1] : null
      assert.deepEqual(nextGridPosition(event, x, y, size), expected, `${size},${x},${y},${pressed},${mask}`)
    }
  }
})
