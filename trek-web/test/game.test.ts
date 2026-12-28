import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { command, condition, longScan, newGame } from '../src/game.ts'
import type { Game, Length, Sector, Skill } from '../src/game.ts'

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
  assert.match(command(game, 'phasers'), /not implemented/)
  assert.match(command(game, '?'), /Implemented commands/)
  assert.match(command(game, ''), /Enter a command/)
})

function openSector(): Game {
  const game = newGame('short', 'novice', seeded(7))
  game.quadrant = [3, 3]
  game.sector = [4, 5]
  game.sectors = Array.from({ length: 10 }, () => Array<Sector>(10).fill('.'))
  game.sectors[4]![5] = 'E'
  return game
}

test('warp and impulse navigation update position, energy, and time', () => {
  const game = openSector()
  const initialDate = game.stardate
  assert.match(command(game, 'm 90 0.3'), /arrived/)
  assert.deepEqual(game.sector, [4, 8])
  assert.equal(game.sectors[4]![5], '.')
  assert.equal(game.sectors[4]![8], 'E')
  assert.equal(game.energy, 4925)
  assert.ok(Math.abs(game.stardate - initialDate - 0.12) < 1e-9)
  assert.ok(Math.abs(game.timeLeft - 7.88) < 1e-9)
  assert.match(command(game, 'i 270 0.2'), /arrived/)
  assert.deepEqual(game.sector, [4, 6])
  assert.equal(game.energy, 4885)
  assert.ok(Math.abs(game.timeLeft - (7.88 - 0.2 / 0.095)) < 1e-9)
})

test('navigation stops before obstacles and charges the original stopping penalty', () => {
  const game = openSector()
  game.sectors[4]![7] = '*'
  assert.match(command(game, 'move 90 0.5'), /navigation error/)
  assert.deepEqual(game.sector, [4, 6])
  assert.equal(game.sectors[4]![7], '*')
  assert.equal(game.energy, 4850)
  assert.ok(Math.abs(game.timeLeft - 7.96) < 1e-9)
})

test('crossing a quadrant initializes its sectors and respects the galactic barrier', () => {
  const game = openSector()
  game.sectors[4]![5] = '.'
  game.sector = [4, 8]
  game.sectors[4]![8] = 'E'
  assert.match(command(game, 'move 90 0.3', seeded(44)), /arrived/)
  assert.deepEqual(game.quadrant, [3, 4])
  assert.deepEqual(game.sector, [4, 1])
  assert.equal(game.sectors[4]![1], 'E')
  assert.equal(game.sectors.flat().filter(cell => cell === 'K').length, game.galaxy[3]![4]!.klingons)

  game.quadrant = [3, 7]
  game.sectors[4]![1] = '.'
  game.sector = [4, 9]
  game.sectors[4]![9] = 'E'
  const before = structuredClone(game)
  assert.match(command(game, 'move 90 0.3'), /galactic barrier/)
  assert.deepEqual(game, before)
})

test('navigation rejects unsupported and invalid actions without changing game state', () => {
  const game = openSector()
  assert.match(command(game, 'warp 7'), /above warp 6/)
  const before = structuredClone(game)
  assert.match(command(game, 'move 90 1'), /not yet implemented/)
  assert.match(command(game, 'impulse 361 1'), /Course must/)
  assert.match(command(game, 'move 90 -1'), /distance must/)
  assert.match(command(game, 'warp 11'), /between 1 and 10/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'warp 5'), /set to 5.0/)
  assert.match(command(game, 'impulse 90 1'), /confirmation/)
})

test('invalid mission settings and random values are rejected', () => {
  assert.throws(() => newGame('bad' as Length, 'novice'), RangeError)
  assert.throws(() => newGame('short', 'novice', () => 1), RangeError)
})
