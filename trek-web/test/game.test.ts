import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { command, condition, longScan, newGame } from '../src/game.ts'
import type { Length, Skill } from '../src/game.ts'

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

test('mission setup respects original galaxy and ship constraints at every difficulty', () => {
  const lengths: Length[] = ['short', 'medium', 'long']
  const skills: Skill[] = ['novice', 'fair', 'good', 'expert', 'commodore', 'impossible']
  for (const [li, length] of lengths.entries()) {
    for (const [si, skill] of skills.entries()) {
      const game = newGame(length, skill, seeded(1234 + li * 6 + si))
      const quadrants = game.galaxy.flat()
      const current = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
      const cells = game.sectors.flat()
      assert.equal(quadrants.length, 64)
      assert.equal(quadrants.filter(q => q.system !== null).length, 31)
      assert.equal(quadrants.reduce((sum, q) => sum + q.klingons, 0), game.klingons)
      assert.ok(quadrants.every(q => q.klingons <= 9 && q.stars >= 1 && q.stars <= 9))
      const baseCount = quadrants.reduce((sum, q) => sum + q.bases, 0)
      assert.equal(baseCount, quadrants.filter(q => q.bases).length)
      assert.ok(skill === 'impossible' ? baseCount === 1 : baseCount >= 2 && baseCount <= 7 - (si + 1))
      assert.ok(current.bases === 1)
      assert.equal(cells.filter(c => c === 'E').length, 1)
      assert.equal(cells.filter(c => c === 'K').length, current.klingons)
      assert.equal(cells.filter(c => c === '#').length, current.bases)
      assert.equal(cells.filter(c => c === '*' || c === '@').length, current.stars)
      assert.equal(cells.filter(c => c === ' ').length, current.holes)
      assert.equal(game.timeLeft, 6 * [1, 2, 4][li]! + 2)
      assert.equal(game.klingonPower, 100 + 150 * (si + 1) + (si === 5 ? 150 : 0))
      assert.equal(condition(game), current.klingons ? 'RED' : 'GREEN')
    }
  }
})

test('high generated enemy counts follow the original signed-char fallback', () => {
  const next = seeded(99)
  let first = true
  const game = newGame('long', 'impossible', () => {
    if (first) { first = false; return 0.99 }
    return next()
  })
  assert.equal(game.klingons, 120)
})

test('long scan updates only the current and adjacent quadrants, including edges', () => {
  const game = newGame('short', 'novice', seeded(42))
  game.quadrant = [0, 0]
  for (const q of game.galaxy.flat()) q.scanned = null
  const result = longScan(game)
  assert.equal(result.split('\n').length, 4)
  assert.match(result, /\*/)
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      const q = game.galaxy[x]![y]!
      assert.equal(q.scanned, x <= 1 && y <= 1 ? q.klingons * 100 + q.bases * 10 + q.stars : null)
    }
  }
})

test('commands accept original abbreviations and reject unsupported or malformed input', () => {
  const game = newGame('short', 'novice', seeded(7))
  assert.match(command(game, 'st'), /Stardate/)
  assert.match(command(game, 'l'), /Long range scan/)
  assert.doesNotMatch(command(game, 's no'), /Stardate/)
  assert.match(command(game, 's ye'), /Stardate/)
  assert.match(command(game, 'srscan yes'), /Stardate/)
  assert.match(command(game, 'srscan maybe'), /Usage/)
  assert.match(command(game, 'move 90 1'), /not implemented/)
  assert.match(command(game, '?'), /Implemented commands/)
  assert.match(command(game, ''), /Enter a command/)
})

test('invalid mission settings and random values are rejected', () => {
  assert.throws(() => newGame('bad' as Length, 'novice'), RangeError)
  assert.throws(() => newGame('short', 'novice', () => 1), RangeError)
})
