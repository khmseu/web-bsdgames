import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { calculateCourse, chartCell, chartCellDescription, chartedStarbases, command, condition, longScan, newGame, shortScan, startMission, startSeededMission, status } from '../src/game.ts'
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
      assert.equal(game.baseLocations.length, baseCount)
      assert.ok(game.baseLocations.every(([x, y]) => game.galaxy[x]![y]!.bases === 1))
      assert.ok(skill === 'impossible' ? baseCount === 1 : baseCount >= 2 && baseCount <= 7 - (si + 1))
      assert.ok(current.bases === 1)
      assert.equal(cells.filter(c => c === 'E').length, 1)
      assert.equal(cells.filter(c => c === 'K').length, current.klingons)
      assert.equal(game.enemies.length, current.klingons)
      assert.ok(game.enemies.every(enemy => cells[enemy.x * 10 + enemy.y] === 'K' && enemy.power === game.klingonPower))
      assert.equal(cells.filter(c => c === '#').length, current.bases)
      assert.equal(cells.filter(c => c === '*' || c === '@').length, current.stars)
      assert.equal(cells.filter(c => c === ' ').length, current.holes)
      assert.equal(game.timeLeft, 6 * [1, 2, 4][li]! + 2)
      assert.equal(game.klingonPower, 100 + 150 * (si + 1) + (si === 5 ? 150 : 0))
      assert.equal(condition(game), current.klingons ? 'RED' : 'GREEN')
    }
  }
})

test('opening Klingon attacks are opt-in and follow the initial scan', () => {
  const expected = newGame('long', 'expert', seeded(1))
  assert.ok(expected.enemies.length > 0)
  const ordinary = startMission('long', 'expert', seeded(1))
  assert.deepEqual(ordinary.game, expected)
  assert.deepEqual(ordinary.openingReport, [])
  assert.match(ordinary.briefing, new RegExp(`${expected.klingons} Klingons remain`))
  assert.match(ordinary.briefing, new RegExp(`Initial Klingon power: ${expected.klingonPower} units`))
  for (const location of expected.baseLocations) assert.ok(ordinary.briefing.includes(location.join(',')))
  const challenged = startMission('long', 'expert', seeded(1), true)
  assert.equal(challenged.scan, shortScan(expected))
  assert.match(challenged.openingReport.join('\n'), /Klingon attack/)
  assert.ok(challenged.game.energy < expected.energy || challenged.game.shields < expected.shields)
})

test('status reports reproducible mission settings, including unknown legacy values', () => {
  const game = startSeededMission('short', 'novice', 0, true).game
  const before = structuredClone(game)
  assert.match(command(game, 'status'), /Mission seed 0\s+Opening attack enabled/)
  assert.deepEqual(game, before)
  game.missionSeed = null
  game.seedOpeningAttack = null
  assert.match(command(game, 'status'), /Mission seed unknown\s+Opening attack unknown/)
  assert.doesNotMatch(command(newGame('short', 'novice', seeded(1)), 'status'), /Mission seed/)
})

test('dump directs engine users to browser export without changing mission state', () => {
  const game = newGame('short', 'novice', seeded(1))
  const before = structuredClone(game)
  assert.match(command(game, 'dump'), /Export mission/)
  assert.match(command(game, 'dump file'), /Usage: dump/)
  assert.match(command(game, '?'), /\bdump\b/)
  assert.deepEqual(game, before)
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

test('new missions schedule random events with the original exponential delays', () => {
    const next = seeded(7)
    let earliest = 0
    let first = 0
    let earlier = 0
    let previous = 0
    let last = 0
    const game = newGame('short', 'novice', () => {
      earliest = first
      first = earlier
      earlier = previous
      previous = last
      last = next()
      return last
    })
    assert.ok(Math.abs(game.supernovaAt! - game.stardate + 4 * Math.log(earliest)) < 1e-9)
    assert.ok(Math.abs(game.tractorAt! - game.stardate + 200 * Math.log(first) / game.klingons) < 1e-9)
    assert.ok(Math.abs(game.baseAttackAt! - game.stardate + 8 * Math.log(earlier)) < 1e-9)
    assert.ok(Math.abs(game.systemDistressAt! - game.stardate + 8 * Math.log(previous)) < 1e-9)
    assert.ok(Math.abs(game.snapshotAt! - game.stardate + 4 * Math.log(last)) < 1e-9)
})

    test('scheduled distant supernovas destroy local contents without captain penalties', () => {
      const game = openSector()
      const q = game.galaxy[2]![2]!
      Object.assign(q, { stars: 2, system: null, klingons: 1, bases: 1, holes: 0, scanned: 112 })
      if (!game.baseLocations.some(([x, y]) => x === 2 && y === 2)) game.baseLocations.push([2, 2])
      game.klingons = 2
      game.supernovaAt = game.stardate + 0.25
      const result = command(game, 'rest 0.5', values(0.25, 0.25, 0.5))
      assert.match(result, /reports a supernova in quadrant 2,2/)
      assert.match(result, /starbase in quadrant 2,2 was destroyed/)
      assert.equal(q.stars, -1)
      assert.equal(q.scanned, 1000)
      assert.equal(q.bases, 0)
      assert.equal(game.klingons, 1)
      assert.equal(game.klingonsKilled, 0)
      assert.equal(game.basesDestroyed, 0)
      assert.ok(Math.abs(game.timeLeft - 15.25) < 1e-9)
    })

    test('scheduled supernovas handle repeated random choices and galaxies without stars', () => {
      const game = openSector()
      for (const q of game.galaxy.flat()) q.stars = 0
      game.galaxy[7]![7]!.stars = 1
      game.supernovaAt = game.stardate + 0.01
      assert.match(command(game, 'rest 0.1', () => 0), /supernova in quadrant 7,7/)
      assert.equal(game.galaxy[7]![7]!.stars, -1)
      assert.equal(game.supernovaAt, null)

      const empty = openSector()
      for (const q of empty.galaxy.flat()) q.stars = 0
      empty.supernovaAt = empty.stardate + 0.01
      assert.match(command(empty, 'rest 0.1', () => 0), /Rested/)
      assert.equal(empty.supernovaAt, null)
    })

    test('supernova reports depend on whether the radio is repaired before the event', () => {
      for (const [repairDelay, reported] of [[0.1, true], [0.4, false]] as const) {
        const game = openSector()
        const q = game.galaxy[2]![2]!
        Object.assign(q, { stars: 2, system: null, klingons: 1, bases: 0, holes: 0, scanned: 102 })
        game.klingons = 2
        game.deviceRepairs.radio = game.stardate + repairDelay
        game.supernovaAt = game.stardate + 0.25
        const output = command(game, 'rest 0.5', values(0.25, 0.25, 0.5))
        assert.equal(output.includes('Starfleet reports a supernova'), reported)
        assert.equal(q.scanned, reported ? 1000 : 102)
        assert.match(output, /radio repairs complete/i)
      }
    })

    test('a scheduled supernova destroying the final Klingons wins without spending the remaining time', () => {
      const game = openSector()
      Object.assign(game.galaxy[2]![2]!, { stars: 1, system: null, klingons: 1, bases: 0, holes: 0 })
      game.klingons = 1
      const start = game.stardate
      game.supernovaAt = start + 0.25
      assert.match(command(game, 'rest 0.5', values(0.25, 0.25)), /supernova[\s\S]*Mission accomplished/)
      assert.equal(game.won, true)
      assert.equal(game.stardate, start + 0.25)
    })

    test('scheduled local supernovas destroy nearby ships or trigger emergency escape', () => {
      const fatal = openSector()
      Object.assign(fatal.galaxy[3]![3]!, { stars: 1, system: null, klingons: 0, bases: 0, holes: 0 })
      fatal.sectors[4]![6] = '*'
      fatal.supernovaAt = fatal.stardate + 0.01
      assert.match(command(fatal, 'visual 0', values(0.4, 0.4, 0)), /supernova[\s\S]*Mission failed/)
      assert.equal(fatal.lost, 'supernova')

      const escape = openSector()
      Object.assign(escape.galaxy[3]![3]!, { stars: 1, system: null, klingons: 0, bases: 0, holes: 0 })
      Object.assign(escape.galaxy[3]![4]!, { stars: 0, system: null, klingons: 0, bases: 0, holes: 0 })
      escape.sectors[4]![8] = '*'
      escape.supernovaAt = escape.stardate + 0.01
      assert.match(command(escape, 'visual 0', values(0.4, 0.4, 0, 0.5, 0.5, 0.25, 0.99)), /supernova[\s\S]*emergency override[\s\S]*arrived/)
      assert.deepEqual(escape.quadrant, [3, 4])
      assert.equal(escape.galaxy[3]![3]!.stars, -1)
    })

test('entry-shield requests apply to emergency escape after a timed action', () => {
  const game = openSector()
  game.shieldsUp = false
  Object.assign(game.galaxy[3]![3]!, { stars: 1, system: null, klingons: 0, bases: 0, holes: 0 })
  Object.assign(game.galaxy[3]![4]!, { stars: 0, system: null, klingons: 1, bases: 0, holes: 0 })
  game.klingons = 1
  game.sectors[4]![8] = '*'
  game.supernovaAt = game.stardate + 0.01
  const initial = [0.4, 0.4, 0, 0.5, 0.5, 0.25, 0.99, 0, 0, 0.99, 0.5, 0, 0.5, 0, 0.99]
  const fallback = seeded(91)
  const output = command(game, 'visual 0 raise', () => initial.shift() ?? fallback())
  assert.match(output, /emergency override[\s\S]*Condition RED[\s\S]*Shields raised on quadrant entry[\s\S]*Klingon attack/)
  assert.equal(game.shieldsUp, true)
  assert.deepEqual(game.quadrant, [3, 4])
})

test('entry shields still changing give partial protection after emergency escape', () => {
  const game = openSector()
  game.shieldsUp = false
  Object.assign(game.galaxy[3]![3]!, { stars: 0, system: null, klingons: 0, bases: 0, holes: 0 })
  Object.assign(game.galaxy[3]![4]!, { stars: 1, system: null, klingons: 1, bases: 0, holes: 0 })
  Object.assign(game.galaxy[3]![5]!, { stars: 0, system: null, klingons: 1, bases: 0, holes: 0 })
  game.klingons = 2
  game.supernovaAt = game.stardate + 0.01
  const initial = [0, 0, 0.4, 0.8, 0.4, 0.55, 0, 0.5, 0.5, 0.25, 0.99, 0, 0, 0.99, 0.5, 0, 0.5, 0, 0.99]
  const fallback = seeded(91)
  const output = command(game, 'move 90 0.6 raise', () => initial.shift() ?? fallback())
  assert.match(output, /Shields raised on quadrant entry[\s\S]*supernova[\s\S]*emergency override[\s\S]*Klingon attack/i)
  const hit = output.match(/Hit: (\d+) units[^;]*; shields absorb (\d+)/)
  assert.ok(hit)
  assert.ok(Number(hit[2]) < Number(hit[1]) * 0.8)
  assert.deepEqual(game.quadrant, [3, 5])
})

    test('scheduled supernovas at the exact action boundary wait until time advances again', () => {
      const game = openSector()
      Object.assign(game.galaxy[2]![2]!, { stars: 1, system: null, klingons: 0, bases: 0, holes: 0 })
      game.supernovaAt = game.stardate + 0.05
      assert.doesNotMatch(command(game, 'visual 0', values()), /supernova/)
      assert.match(command(game, 'visual 0', values(0.25, 0.25, 0.5)), /supernova/)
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
  assert.match(command(game, 'phasers'), /Usage/)
  assert.match(command(game, '?'), /Implemented commands/)
  assert.match(command(game, ''), /Enter a command/)
})

test('computer estimates phaser effectiveness and travel costs without changing state', () => {
  const game = newGame('short', 'novice', seeded(7))
  const before = structuredClone(game)
  assert.match(command(game, 'c p 0'), /98%/)
  assert.match(command(game, 'computer pheff 0.5'), /58%/)
  assert.match(command(game, 'c i 1.25'), /13\.16 stardates and 145 energy units/)
  assert.match(command(game, 'c w 1.25'), /Warp 5\.00 distance 1\.25 costs 0\.50 stardates and 162 energy units \(324 with shields up\)/)
  assert.equal(command(game, 'computer warpcost 1.25 0'), command(game, 'computer warpcost 1.25'))
  assert.match(command(game, 'computer warpcost 1 4'), /0\.63 stardates and 67 energy units \(134 with shields up\)/)
  assert.deepEqual(game, before)
})

test('warp estimates use the original multiplication order at integer boundaries', () => {
  const game = openSector()
  assert.match(command(game, 'computer warpcost 2.19 2.5'), /35 energy units \(70 with shields up\)/)
  assert.match(command(game, 'computer warpcost 2.18 2.5'), /34 energy units \(68 with shields up\)/)
})

test('travel estimates retain precise distance and warp inputs', () => {
  const game = newGame('short', 'novice', seeded(7))
  assert.match(command(game, 'computer warpcost 0.001 6.001'), /Warp 6\.001 distance 0\.001 costs/)
  assert.match(command(game, 'computer impcost 0.001'), /Impulse distance 0\.001 costs/)
})

test('travel estimates distinguish short nonzero time from zero', () => {
  const game = newGame('short', 'novice', seeded(7))
  assert.match(command(game, 'computer warpcost 0.001 5'), /costs <0\.01 stardates/)
  assert.match(command(game, 'computer impcost 0.0001'), /costs <0\.01 stardates/)
  assert.match(command(game, 'computer impcost 0'), /costs 0\.00 stardates/)
})

test('status distinguishes small remaining time and life support reserves from zero', () => {
  const game = newGame('short', 'novice', seeded(7))
  game.timeLeft = 0.004
  game.deviceRepairs.lifeSupport = game.stardate + 1
  game.lifeSupportReserves = 0.004
  assert.match(command(game, 'status'), /reserves <0\.01/)
  assert.match(command(game, 'status'), /Time left <0\.01/)
})

test('final status distinguishes small negative reserves and time from zero', () => {
  const suffocated = openSector()
  suffocated.lifeSupportReserves = 0.0004
  suffocated.deviceRepairs.lifeSupport = suffocated.stardate + 1
  assert.match(command(suffocated, 'rest 0.001'), /life support reserves exhausted/)
  assert.match(status(suffocated), /reserves >-0\.01/)
  const timedOut = openSector()
  timedOut.timeLeft = 0.0004
  assert.match(command(timedOut, 'rest 0.001 yes'), /ran out of time/)
  assert.match(status(timedOut), /Time left >-0\.01/)
})

test('damage reports distinguish imminent repairs from repairs due now', () => {
  const game = openSector()
  game.deviceRepairs.computer = game.stardate + 0.001
  assert.match(command(game, 'damages'), /computer; repair time <0\.01 stardates in flight, <0\.01 docked/i)
  game.deviceRepairs.computer = game.stardate
  assert.match(command(game, 'damages'), /computer; repair time 0\.00 stardates in flight, 0\.00 docked/i)
})

test('short rests report nonzero elapsed time', () => {
  const game = openSector()
  assert.match(command(game, 'rest 0.001', values(0.5)), /Rested for <0\.01 stardates/)
})

test('rests too small to advance the stardate do not change the mission', () => {
  const game = openSector()
  const before = structuredClone(game)
  assert.match(command(game, 'rest 1e-20', values(0.5)), /too small to advance the stardate/)
  assert.deepEqual(game, before)
})

test('travel too short to advance the stardate does not change the mission', () => {
  const game = openSector()
  const before = structuredClone(game)
  assert.match(command(game, 'move 90 1e-20', values(0.5)), /too small to advance the stardate/)
  assert.match(command(game, 'impulse 90 1e-20', values(0.5)), /too small to advance the stardate/)
  assert.deepEqual(game, before)
})

test('computer distress list reports known attacks but not hidden ones', () => {
  const game = newGame('short', 'novice', seeded(7))
  game.baseAttacks = [
    { quadrant: [2, 1], destroyAt: game.stardate + 1, reported: true },
    { quadrant: [4, 5], destroyAt: game.stardate + 1, reported: false },
  ]
  game.systemDistresses = [
    { quadrant: [1, 2], system: 'Talos IV', nextAt: game.stardate + 1, occupied: false, reported: true },
    { quadrant: [6, 5], system: 'Rigel III', nextAt: null, occupied: true, reported: false },
  ]
  const before = structuredClone(game)
  assert.match(command(game, 'c d'), /starbase in quadrant 2,1/)
  assert.doesNotMatch(command(game, 'c d'), /4,5/)
  assert.match(command(game, 'c d'), /Talos IV in quadrant 1,2/)
  assert.doesNotMatch(command(game, 'c d'), /Rigel III/)
  assert.match(command(game, 'computer distresslist extra'), /Usage/)
  assert.deepEqual(game, before)
  game.baseAttacks[0]!.reported = false
  game.systemDistresses[0]!.reported = false
  assert.match(command(game, 'c d'), /No known distress calls/)
})

test('computer accepts multiple requests separated by semicolons', () => {
  const game = newGame('short', 'novice', seeded(7))
  const before = structuredClone(game)
  const result = command(game, 'c pheff 0; impcost 1; distresslist')
  assert.match(result, /98%[\s\S]*Impulse distance[\s\S]*No known distress/)
  assert.deepEqual(game, before)
  for (const input of ['c score;', 'c score;;chart', 'status; computer score']) {
    assert.match(command(game, input), /Usage/)
    assert.deepEqual(game, before)
  }
})

test('terminating a mission requires confirmation and leaves its score available', () => {
  const game = newGame('short', 'novice', seeded(7))
  const before = structuredClone(game)
  assert.match(command(game, 'terminate'), /confirmation required/)
  assert.match(command(game, 'terminate no'), /cancelled/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'terminate yes'), /Mission terminated/)
  assert.equal(game.terminated, true)
  assert.match(command(game, 'computer score'), /TOTAL:/)
  const ended = structuredClone(game)
  assert.match(command(game, 'move 90 1'), /Mission terminated/)
  assert.deepEqual(game, ended)
})

test('computer estimates reject invalid or unrepresentable values without changing state', () => {
  const game = newGame('short', 'novice', seeded(7))
  const before = structuredClone(game)
  for (const input of [
    'c pheff', 'c impcost -1', 'c warpcost nope', 'c warpcost 1 NaN',
    'c pheff Infinity', 'c warpcost 1 1 1', 'c impcost 1e308', 'c warpcost 1 1e308',
    'c warpcost 1 1e-300',
  ]) {
    assert.match(command(game, input), /Usage|must be|too large or small|too large/, input)
    assert.deepEqual(game, before, input)
  }
})

function openSector(): Game {
  const game = newGame('short', 'novice', seeded(7))
  game.supernovaAt = game.stardate + 1000000
  game.tractorAt = game.stardate + 1000000
  game.baseAttackAt = game.stardate + 1000000
  game.systemDistressAt = game.stardate + 1000000
  game.snapshotAt = game.stardate + 1000000
  game.quadrant = [3, 3]
  game.sector = [4, 5]
  game.sectors = Array.from({ length: 10 }, () => Array<Sector>(10).fill('.'))
  game.enemies = []
  game.sectors[4]![5] = 'E'
  return game
}

function addCurrentBase(game: Game): void {
  const [x, y] = game.quadrant
  game.galaxy[x]![y]!.bases = 1
  if (!game.baseLocations.some(([qx, qy]) => qx === x && qy === y)) game.baseLocations.push([x, y])
}

test('the replacement ship uses its own supply and regeneration limits', () => {
  const game = openSector()
  game.ship = 'fairie'
  game.energy = 2000
  game.shields = 600
  game.torpedoes = 0
  assert.match(command(game, 'rest 0.5', values()), /Rested/)
  assert.ok(game.energy > 2000 && game.energy < 3000)
  assert.ok(game.shields > 600 && game.shields < 1250)
  assert.match(command(game, 'cloak up'), /no cloaking device/)
  addCurrentBase(game)
  game.sectors[4]![6] = '#'
  assert.match(command(game, 'dock'), /Fairie Queene docked/)
  assert.equal(game.energy, 3000)
  assert.equal(game.shields, 1250)
  assert.equal(game.torpedoes, 6)
  assert.match(command(game, 'status'), /100%/)
  assert.match(command(game, 'status'), /Cloaking device unavailable/)
  assert.match(command(game, 'damages'), /No tracked devices damaged\.[\s\S]*Cloaking device and shuttlecraft are unavailable/)
  game.deviceRepairs.computer = game.stardate + 1
  assert.match(command(game, 'damages'), /Computer; repair time[\s\S]*Cloaking device and shuttlecraft are unavailable/)
  assert.match(command(game, 'undock'), /Fairie Queene undocked/)
})

test('short-range scans identify the replacement ship with its original symbol', () => {
  const game = openSector()
  assert.match(shortScan(game).split('\n').find(line => line.startsWith('4 '))!, /E/)
  game.ship = 'fairie'
  assert.match(shortScan(game).split('\n').find(line => line.startsWith('4 '))!, /Q/)
  assert.equal(game.sectors[4]![5], 'E')
})

test('status identifies the current ship in text reports', () => {
  const game = openSector()
  assert.match(command(game, 'status'), /Ship Enterprise/)
  game.ship = 'fairie'
  assert.match(command(game, 'status'), /Ship Fairie Queene/)
})

test('text status retains casualty and delivered-captive counts after ship exchange', () => {
  const game = openSector()
  game.casualties = 12
  game.captivesDelivered = 20
  assert.match(command(game, 'status'), /Casualties 12[\s\S]*Delivered captives 20 \/ 20 required/)
  game.ship = 'fairie'
  const report = command(game, 'status')
  assert.match(report, /Casualties 12[\s\S]*Delivered captives 20/)
  assert.doesNotMatch(report, /required for exchange/)
})

test('text status shows exact shield reserves when percentages round down', () => {
  const game = openSector()
  game.shields = 1
  assert.match(command(game, 'status'), /Shields up, 0% \(1\/1500 units\)/)
  game.ship = 'fairie'
  assert.match(command(game, 'status'), /Shields up, 0% \(1\/1250 units\)/)
})

test('status shows whether a damaged cloak is up or down', () => {
  const game = openSector()
  game.deviceRepairs.cloak = game.stardate + 1
  assert.match(command(game, 'status'), /Cloaking device down, damaged/)
  game.cloaked = true
  assert.match(command(game, 'status'), /Cloaking device up, damaged/)
  game.ship = 'fairie'
  assert.match(command(game, 'status'), /Cloaking device unavailable/)
})

test('status shows when a newly raised cloak is not yet effective', () => {
  const game = openSector()
  assert.match(command(game, 'cloak up'), /raised/)
  assert.match(command(game, 'status'), /Cloaking device up, engaging/)
  command(game, 'rest 0.1')
  assert.match(command(game, 'status'), /Cloaking device up(?:\n|$)/)
})

test('text status reports navigation damage and calibration separately', () => {
  const game = openSector()
  assert.match(command(game, 'status'), /Navigation operational/)
  game.navigationUncalibrated = true
  assert.match(command(game, 'status'), /Navigation operational, requires calibration/)
  game.deviceRepairs.navigation = game.stardate + 1
  assert.match(command(game, 'status'), /Navigation damaged, requires calibration/)
})

test('text status reports warp and torpedo repair states', () => {
  const game = openSector()
  assert.match(command(game, 'status'), /Warp engines operational   Torpedo tubes operational/)
  game.warpRepairAt = game.stardate + 1
  game.torpedoRepairAt = game.stardate + 2
  assert.match(command(game, 'status'), /Warp engines damaged   Torpedo tubes damaged/)
})

test('abandonment requires a shuttle and a prisoner exchange', () => {
  const blocked = openSector()
  blocked.deviceRepairs.shuttle = blocked.stardate + 1
  assert.match(command(blocked, 'status'), /Shuttlecraft damaged   Transporter operational[\s\S]*Delivered captives 0 \/ 20 required/)
  const before = structuredClone(blocked)
  assert.match(command(blocked, 'a'), /Shuttlecraft is damaged/)
  assert.deepEqual(blocked, before)

  const captured = openSector()
  captured.galaxy[3]![3]!.system = null
  assert.match(command(captured, 'abandon'), /Entire crew of 387[\s\S]*captured by Klingons/)
  assert.equal(captured.casualties, 387)
  assert.equal(captured.crew, 0)
  assert.match(command(captured, 'status'), /Crew 0\s+Casualties 387/)
  assert.equal(captured.lost, 'captured')
})

test('abandonment assigns a repaired replacement at a starbase', () => {
  const game = newGame('short', 'novice', seeded(7))
  game.captivesDelivered = 20
  game.warpRepairAt = game.stardate + 1
  game.deviceRepairs.transporter = game.stardate + 2
  const result = command(game, 'abandon', seeded(14))
  assert.match(result, /Fairie Queene docked/)
  assert.equal(game.ship, 'fairie')
  assert.equal(game.docked, true)
  assert.equal(game.crew, 387)
  assert.equal(game.warp, 5)
  assert.equal(game.energy, 3000)
  assert.equal(game.torpedoes, 6)
  assert.equal(game.shields, 1250)
  assert.equal(game.warpRepairAt, null)
  assert.ok(Object.values(game.deviceRepairs).every(date => date === null))
  assert.match(command(game, 'computer score'), /Penalty for abandoning ship: -200/)
  assert.match(command(game, 'abandon'), /cannot be abandoned/)
})

test('exchange requirements count delivered captives at every skill level', () => {
  const skills: Skill[] = ['novice', 'fair', 'good', 'expert', 'commodore', 'impossible']
  for (const [index, skill] of skills.entries()) {
    const game = newGame('short', skill, seeded(index + 30))
    game.captivesDelivered = 20 * (index + 1) - 1
    game.brigSpace = 0
    assert.match(command(game, 'abandon', seeded(14)), /captured by Klingons/, skill)
    assert.equal(game.ship, 'enterprise')
    assert.equal(game.captivesDelivered, 20 * (index + 1) - 1)

    const exchanged = newGame('short', skill, seeded(index + 30))
    exchanged.captivesDelivered = 20 * (index + 1)
    assert.match(command(exchanged, 'abandon', seeded(14)), /Fairie Queene docked/, skill)
  }
  const noBases = newGame('short', 'novice', seeded(7))
  noBases.captivesDelivered = 20
  for (const [x, y] of noBases.baseLocations) noBases.galaxy[x]![y]!.bases = 0
  noBases.baseLocations = []
  for (const row of noBases.sectors) {
    const index = row.indexOf('#')
    if (index >= 0) row[index] = '.'
  }
  assert.match(command(noBases, 'abandon'), /captured by Klingons/)
})

test('abandonment preserves crew when docked or beamed to a system', () => {
  const beamed = openSector()
  beamed.galaxy[3]![3]!.system = 'Rigel III'
  assert.match(command(beamed, 'abandon'), /Crew beams down to Rigel III/)
  assert.equal(beamed.casualties, 0)

  const damaged = openSector()
  damaged.galaxy[3]![3]!.system = 'Rigel III'
  damaged.deviceRepairs.transporter = damaged.stardate + 1
  assert.match(command(damaged, 'abandon'), /Entire crew of 387/)
  assert.equal(damaged.casualties, 387)

  const docked = newGame('short', 'novice', seeded(7))
  docked.captivesDelivered = 20
  docked.docked = true
  docked.deviceRepairs.shuttle = docked.stardate + 1
  const result = command(docked, 'abandon', seeded(8))
  assert.match(result, /Fairie Queene docked/)
  assert.doesNotMatch(result, /crew|shuttlecraft/i)
  assert.equal(docked.casualties, 0)
})

test('inhabited systems issue distress and become occupied if Klingons remain', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 1, bases: 0, holes: 0 })
  game.systemDistressAt = game.stardate + 0.01
  const output = command(game, 'rest 0.1', values(0.5, 0.25, 0.25, Math.exp(-0.02 / 4), 0.5))
  assert.match(output, /Talos IV in quadrant 2,2 is under Klingon attack[\s\S]*lost contact with starsystem Talos IV/)
  assert.equal(game.systemDistresses[0]!.occupied, true)
  assert.ok(Math.abs(game.systemDistresses[0]!.nextAt! - game.stardate - 0.93) < 1e-9)
})

test('occupied systems spawn Klingons and reduce remaining federation time', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 1, bases: 0, holes: 0 })
  game.klingons = 2
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: game.stardate + 0.02, occupied: true, reported: true })
  command(game, 'rest 0.1', values(0.5))
  assert.equal(game.galaxy[2]![2]!.klingons, 2)
  assert.equal(game.klingons, 3)
  assert.ok(Math.abs(game.timeLeft - ((8 - 0.02) * 2 / 3 - 0.08)) < 1e-9)
  assert.ok(game.systemDistresses[0]!.nextAt! > game.stardate)
})

test('occupied systems do not spawn when the global Klingon limit is reached', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 1 })
  game.klingons = 127
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: game.stardate + 0.02, occupied: true, reported: true })
  command(game, 'rest 0.1', values(0.5))
  assert.equal(game.klingons, 127)
  assert.equal(game.galaxy[2]![2]!.klingons, 1)
})

test('Klingons arriving during rest attack at subsequent half-stardate intervals', () => {
  const game = openSector()
  for (let x = 1; x <= 3; x++) {
    for (let y = 1; y <= 3; y++) {
      Object.assign(game.galaxy[x]![y]!, { stars: -1, system: null, klingons: 0, bases: 0, holes: 0 })
    }
  }
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 9 })
  Object.assign(game.galaxy[3]![3]!, { stars: 0, system: null, klingons: 0 })
  game.klingons = 10
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: game.stardate + 0.25, occupied: true, reported: true })
  const output = command(game, 'rest 1', values(0.5, 0.8, 0.8, 0.99, 0, 0.5, 0, 0.99, 0.99, 0, 0.5, 0, 0.99))
  assert.equal((output.match(/Klingon attack/g) ?? []).length, 2)
  assert.equal(game.galaxy[3]![3]!.klingons, 1)
  assert.equal(game.enemies.length, 1)
})

test('local reinforcements can be placed when random sector choices repeat', () => {
  const game = openSector()
  for (let x = 1; x <= 3; x++) {
    for (let y = 1; y <= 3; y++) {
      Object.assign(game.galaxy[x]![y]!, { stars: -1, system: null, klingons: 0, bases: 0, holes: 0 })
    }
  }
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 9 })
  Object.assign(game.galaxy[3]![3]!, { stars: 0, system: null, klingons: 0, holes: 1 })
  game.sectors[0]![0] = ' '
  game.klingons = 10
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: game.stardate + 0.02, occupied: true, reported: true })
  command(game, 'rest 0.1', () => 0)
  assert.equal(game.enemies.length, 1)
  const enemy = game.enemies[0]!
  assert.equal(game.sectors[enemy.x]![enemy.y], 'K')
  assert.equal(game.sectors[0]![0], ' ')
})

test('older occupied-system states schedule their first reinforcement on time advancement', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 1 })
  const start = game.stardate
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: null, occupied: true, reported: true })
  command(game, 'rest 0.1', values(0.5))
  assert.equal(game.systemDistresses[0]!.nextAt, start + 1)
})

test('distress resolves without occupation if the Klingons leave in time', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 0 })
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: game.stardate + 0.02, occupied: false, reported: true })
  command(game, 'rest 0.1', values())
  assert.deepEqual(game.systemDistresses, [])
  assert.equal(game.galaxy[2]![2]!.system, 'Talos IV')
})

test('clearing local Klingons nullifies known starbase and system distress calls', () => {
  const game = combatSector()
  game.galaxy[3]![3]!.system = 'Rigel III'
  addCurrentBase(game)
  game.sectors[5]![6] = '#'
  game.systemDistresses.push({ quadrant: [3, 3], system: 'Rigel III', nextAt: game.stardate + 1, occupied: true, reported: true })
  game.baseAttacks.push({ quadrant: [3, 3], destroyAt: game.stardate + 1, reported: true })
  const result = command(game, 'torpedo 90', values(0.5, 0.5, 0.5))
  assert.match(result, /starbase in quadrant 3,3 nullified[\s\S]*Rigel III in quadrant 3,3 nullified/)
  assert.equal(game.systemDistresses.length, 0)
  assert.equal(game.baseAttacks.length, 0)
})

test('invalid commands do not change outstanding local distress calls', () => {
  const game = openSector()
  game.galaxy[3]![3]!.system = 'Rigel III'
  game.systemDistresses.push({ quadrant: [3, 3], system: 'Rigel III', nextAt: game.stardate + 1, occupied: false, reported: true })
  const before = structuredClone(game)
  assert.match(command(game, 'rest nope'), /positive number/)
  assert.deepEqual(game, before)
})

test('defense changes and weapons fire clear resolved local distress', () => {
  for (const action of ['shield down', 'cloak up', 'torpedo 90', 'phasers manual 10 90 0']) {
    const game = openSector()
    Object.assign(game.galaxy[3]![3]!, { system: 'Rigel III', klingons: 0 })
    game.systemDistresses.push({ quadrant: [3, 3], system: 'Rigel III', nextAt: game.stardate + 1, occupied: false, reported: true })
    if (action.startsWith('phasers')) game.shieldsUp = false
    const output = command(game, action, values(0.5, 0.5))
    assert.match(output, /Rigel III in quadrant 3,3 nullified/, action)
    assert.equal(game.systemDistresses.length, 0, action)
  }
})

test('changing warp factor clears a resolved local distress call', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![3]!, { system: 'Rigel III', klingons: 0 })
  game.systemDistresses.push({ quadrant: [3, 3], system: 'Rigel III', nextAt: game.stardate + 1, occupied: false, reported: true })
  assert.match(command(game, 'warp 6'), /Rigel III in quadrant 3,3 nullified/)
  assert.equal(game.systemDistresses.length, 0)
})

test('a docked torpedo shot clears resolved local distress even without consuming supplies', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![3]!, { system: 'Rigel III', klingons: 0, bases: 1 })
  game.sectors[4]![6] = '#'
  addCurrentBase(game)
  game.docked = true
  game.shieldsUp = false
  game.systemDistresses.push({ quadrant: [3, 3], system: 'Rigel III', nextAt: game.stardate + 1, occupied: false, reported: true })
  const torpedoes = game.torpedoes
  assert.match(command(game, 'torpedo 270', values(0.5, 0.5)), /Rigel III in quadrant 3,3 nullified/)
  assert.equal(game.torpedoes, torpedoes)
  assert.equal(game.systemDistresses.length, 0)
})

test('docking clears newly reported local distress when no Klingons remain', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![3]!, { stars: 1, system: 'Rigel III', klingons: 0, bases: 1, holes: 0 })
  game.sectors[4]![6] = '#'
  game.sectors[7]![7] = '@'
  addCurrentBase(game)
  game.deviceRepairs.radio = game.stardate + 5
  game.baseAttacks.push({ quadrant: [3, 3], destroyAt: game.stardate + 1, reported: false })
  game.systemDistresses.push({ quadrant: [3, 3], system: 'Rigel III', nextAt: game.stardate + 1, occupied: true, reported: false })
  const output = command(game, 'dock')
  assert.match(output, /under Klingon attack[\s\S]*Rigel III[\s\S]*starbase in quadrant 3,3 nullified[\s\S]*Rigel III in quadrant 3,3 nullified/)
  assert.equal(game.baseAttacks.length, 0)
  assert.equal(game.systemDistresses.length, 0)
  assert.equal(game.docked, true)
})

test('short-range scans identify local distress even when its radio report is hidden', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![3]!, { system: 'Talos IV', stars: 1 })
  game.systemDistresses.push({ quadrant: [3, 3], system: 'Talos IV', nextAt: game.stardate + 5, occupied: false, reported: false })
  assert.match(command(game, 'srscan'), /Distressed Starsystem Talos IV/)
  assert.match(command(game, 'computer distresslist'), /No known distress/)
  game.deviceRepairs.shortScan = game.stardate + 1
  assert.match(command(game, 'srscan'), /scanners are damaged/)
})

test('scheduled attacks threaten and destroy remote starbases without captain penalties', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: null, klingons: 1, bases: 1, holes: 0, scanned: 111 })
  game.baseLocations = [[2, 2]]
  game.baseAttackAt = game.stardate + 0.01
  const output = command(game, 'rest 0.1', values(0.5, Math.exp(-0.02 / 24)))
  assert.match(output, /starbase in quadrant 2,2 reports a Klingon attack[\s\S]*starbase in quadrant 2,2 was destroyed/i)
  assert.equal(game.galaxy[2]![2]!.bases, 0)
  assert.equal(game.galaxy[2]![2]!.scanned, 101)
  assert.equal(game.basesDestroyed, 0)
  assert.deepEqual(game.baseAttacks, [])
})

test('starbase attacks retry when no base shares a quadrant with Klingons', () => {
  const game = openSector()
  game.baseLocations = [[2, 2]]
  Object.assign(game.galaxy[2]![2]!, { bases: 1, klingons: 0 })
  const start = game.stardate
  game.baseAttackAt = start + 0.01
  assert.doesNotMatch(command(game, 'rest 0.1', values(0.5)), /starbase/i)
  assert.ok(Math.abs(game.baseAttackAt! - (start + 2.01)) < 1e-9)
})

test('rest can stop for a new distress call without interrupting for hidden attacks', () => {
  for (const hidden of [false, true]) {
    const game = openSector()
    Object.assign(game.galaxy[2]![2]!, { stars: 1, system: null, klingons: 1, bases: 1, holes: 0 })
    game.baseLocations = [[2, 2]]
    game.baseAttackAt = game.stardate + 0.25
    if (hidden) game.deviceRepairs.radio = game.stardate + 5
    const start = game.stardate
    const output = command(game, 'rest 1 stop', values(0.5, 0.5))
    assert.match(output, hidden ? /Rested for 1.00/ : /Rested for 0.25[\s\S]*reports a Klingon attack/)
    assert.ok(Math.abs(game.stardate - start - (hidden ? 1 : 0.25)) < 1e-9)
  }
})

test('distress interrupts long rest before its first periodic attack', () => {
  const game = combatSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: null, klingons: 1, bases: 1, holes: 0 })
  game.baseLocations = [[2, 2]]
  game.baseAttackAt = game.stardate + 0.25
  const start = game.stardate
  const rolls = [0.5, 0.5, 0.99, 0, 0.5, 0, 0.99]
  const fallback = seeded(91)
  const output = command(game, 'rest 1 stop', () => rolls.shift() ?? fallback())
  assert.match(output, /Rested for 0.25[\s\S]*reports a Klingon attack[\s\S]*Klingon attack/)
  assert.ok(Math.abs(game.stardate - start - 0.25) < 1e-9)
})

test('repairing the radio delivers hidden starbase distress reports once', () => {
  const game = openSector()
  game.deviceRepairs.radio = game.stardate + 0.02
  game.baseAttacks.push({ quadrant: [2, 2], destroyAt: game.stardate + 5, reported: false })
  assert.match(command(game, 'rest 0.1', values()), /radio repairs complete[\s\S]*starbase in quadrant 2,2 is under Klingon attack/i)
  assert.match(command(game, 'computer distresslist'), /quadrant 2,2/)
  assert.doesNotMatch(command(game, 'rest 0.1', values()), /starbase in quadrant 2,2/i)
})

test('rest can stop when radio repairs reveal an active distress call', () => {
  const game = openSector()
  game.deviceRepairs.radio = game.stardate + 0.25
  game.baseAttacks.push({ quadrant: [2, 2], destroyAt: game.stardate + 5, reported: false })
  const start = game.stardate
  const output = command(game, 'rest 1 stop', values())
  assert.match(output, /Rested for 0.25[\s\S]*radio repairs complete[\s\S]*starbase in quadrant 2,2/i)
  assert.ok(Math.abs(game.stardate - start - 0.25) < 1e-9)
  assert.equal(game.deviceRepairs.radio, null)
  assert.equal(game.baseAttacks[0]!.reported, true)
})

test('repairing the radio reveals hidden system distress and can interrupt rest', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 1 })
  game.deviceRepairs.radio = game.stardate + 0.25
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: game.stardate + 5, occupied: true, reported: false })
  const start = game.stardate
  assert.match(command(game, 'rest 1 stop', values()), /Rested for 0.25[\s\S]*radio repairs complete[\s\S]*Talos IV in quadrant 2,2 is distressed/i)
  assert.ok(Math.abs(game.stardate - start - 0.25) < 1e-9)
  assert.match(command(game, 'computer distresslist'), /Talos IV/)
})

test('docking delivers hidden inhabited-system distress reports once', () => {
  const game = openSector()
  addCurrentBase(game)
  game.sectors[4]![6] = '#'
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 1 })
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: game.stardate + 5, occupied: false, reported: false })
  game.deviceRepairs.radio = game.stardate + 5
  assert.match(command(game, 'dock'), /Talos IV in quadrant 2,2 is distressed/)
  assert.match(command(game, 'computer distresslist'), /Talos IV/)
  assert.doesNotMatch(command(game, 'rest 0.1', values()), /Talos IV/)
})

test('a delayed base-loss report alone does not interrupt rest', () => {
  const game = openSector()
  game.deviceRepairs.radio = game.stardate + 0.25
  game.pendingBaseLosses.push([2, 2])
  const start = game.stardate
  assert.match(command(game, 'rest 1 stop', values()), /Rested for 1.00[\s\S]*starbase in quadrant 2,2 was destroyed/i)
  assert.ok(Math.abs(game.stardate - start - 1) < 1e-9)
})

test('docking receives hidden starbase distress reports even with a damaged radio', () => {
  const game = openSector()
  addCurrentBase(game)
  game.sectors[4]![6] = '#'
  game.deviceRepairs.radio = game.stardate + 5
  game.baseAttacks.push({ quadrant: [2, 2], destroyAt: game.stardate + 5, reported: false })
  assert.match(command(game, 'dock'), /docked[\s\S]*starbase in quadrant 2,2 is under Klingon attack/i)
  assert.match(command(game, 'computer distresslist'), /quadrant 2,2/)
})

test('remote starbase loss reports are queued while the radio is damaged', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: null, klingons: 1, bases: 1, holes: 0, scanned: 111 })
  game.baseLocations = [[2, 2]]
  game.deviceRepairs.radio = game.stardate + 0.08
  game.baseAttacks.push({ quadrant: [2, 2], destroyAt: game.stardate + 0.02, reported: false })
  const output = command(game, 'rest 0.1', values())
  assert.match(output, /radio repairs complete[\s\S]*starbase in quadrant 2,2 was destroyed/i)
  assert.deepEqual(game.pendingBaseLosses, [])
  assert.equal(game.galaxy[2]![2]!.scanned, 111)
  assert.doesNotMatch(command(game, 'rest 0.1', values()), /starbase in quadrant 2,2/i)
})

test('a supernova removes hidden distress for the base it destroys', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: null, klingons: 1, bases: 1, holes: 0 })
  game.baseLocations = [[2, 2]]
  game.klingons = 2
  game.deviceRepairs.radio = game.stardate + 0.03
  game.baseAttacks.push({ quadrant: [2, 2], destroyAt: game.stardate + 1, reported: false })
  game.supernovaAt = game.stardate + 0.01
  const output = command(game, 'rest 0.1', values(0.25, 0.25, 0.5))
  assert.match(output, /radio repairs complete[\s\S]*starbase in quadrant 2,2 was destroyed/i)
  assert.doesNotMatch(output, /under Klingon attack/i)
  assert.deepEqual(game.baseAttacks, [])
  assert.match(command(game, 'computer distresslist'), /No known distress/)
})

test('a destroyed system queues its distress cancellation until radio repair', () => {
  const game = openSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 1, bases: 0, holes: 0 })
  game.klingons = 2
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: game.stardate + 5, occupied: false, reported: true })
  game.deviceRepairs.radio = game.stardate + 0.04
  game.supernovaAt = game.stardate + 0.01
  const output = command(game, 'rest 0.1 stop', values(0.25, 0.25, 0.5))
  assert.match(output, /Rested for 0.10[\s\S]*radio repairs complete[\s\S]*Talos IV in quadrant 2,2 is no longer active/i)
  assert.deepEqual(game.systemDistresses, [])
  assert.deepEqual(game.pendingSystemLosses, [])
})

test('destruction of a docked starbase ends the attack and reschedules repairs', () => {
  const game = openSector()
  addCurrentBase(game)
  game.sectors[4]![6] = '#'
  game.galaxy[3]![3]!.klingons = 1
  game.docked = true
  game.shieldsUp = false
  const start = game.stardate
  game.deviceRepairs.phasers = start + 1
  game.baseAttacks.push({ quadrant: [3, 3], destroyAt: start + 0.02, reported: true })
  assert.match(command(game, 'rest 0.1', values()), /Starbase at 4,6 destroyed/)
  assert.equal(game.docked, false)
  assert.deepEqual(game.baseAttacks, [])
  assert.ok(Math.abs(game.deviceRepairs.phasers! - start - 1.98) < 1e-9)
})

test('tractor beams interrupt timed actions and pull the ship to a Klingon quadrant', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.klingons = 0
  Object.assign(game.galaxy[2]![2]!, { klingons: 1, stars: 0, holes: 0, bases: 0, system: null })
  game.klingons = 1
  const start = game.stardate
  game.tractorAt = start + 0.25
  const initial = [0.5, 0, 0.4, 0.5, 0.8, 0.8, 0.99, 0, 0.5, 0, 0.99]
  const fallback = seeded(91)
  const result = command(game, 'rest 1', () => initial.shift() ?? fallback())
  assert.match(result, /Rested for 0.25 stardates.[\s\S]*tractor beam[\s\S]*quadrant 2,2[\s\S]*Condition RED/)
  assert.equal(game.stardate, start + 0.25)
  assert.deepEqual(game.quadrant, [2, 2])
  assert.equal(game.enemies.length, 1)
  assert.ok(game.tractorAt! > game.stardate)
})

test('tractor beams do not move docked ships or pull them into their own quadrant', () => {
  for (const docked of [true, false]) {
    const game = openSector()
    for (const q of game.galaxy.flat()) q.klingons = 0
    game.galaxy[3]![3]!.klingons = 1
    game.klingons = 1
    game.docked = docked
    game.tractorAt = game.stardate + 0.02
    const start = game.stardate
    const result = command(game, 'visual 0', docked ? values(0.5) : values(0.5, 0))
    assert.doesNotMatch(result, /tractor beam/)
    assert.deepEqual(game.quadrant, [3, 3])
    assert.equal(game.stardate, start + 0.05)
  }
})

test('travel is shortened before a scheduled tractor beam instead of charging the full course', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.klingons = 0
  Object.assign(game.galaxy[2]![2]!, { klingons: 1, stars: 0, holes: 0, bases: 0, system: null })
  game.klingons = 1
  const start = game.stardate
  game.tractorAt = start + 0.12
  const initial = [0.5, 0, 0.4, 0.5, 0.8, 0.8, 0.99, 0, 0.5, 0, 0.99]
  const fallback = seeded(91)
  const output = command(game, 'move 90 1', () => initial.shift() ?? fallback())
  assert.match(output, /arrived at 3,3\/4,8[\s\S]*tractor beam/)
  assert.deepEqual(game.quadrant, [2, 2])
  assert.ok(Math.abs(game.stardate - start - 0.12) < 1e-9)
  assert.ok(game.energy > 4800)
})

test('travel entry-shield choice applies when a tractor beam interrupts', () => {
  const game = openSector()
  game.shieldsUp = false
  for (const q of game.galaxy.flat()) q.klingons = 0
  Object.assign(game.galaxy[2]![2]!, { klingons: 1, stars: 0, holes: 0, bases: 0, system: null })
  game.klingons = 1
  game.tractorAt = game.stardate + 0.12
  const initial = [0.5, 0, 0.4, 0.5, 0.8, 0.8, 0.99, 0.5, 0, 0.5, 0, 0.99]
  const fallback = seeded(91)
  const output = command(game, 'move 90 1 raise', () => initial.shift() ?? fallback())
  assert.match(output, /tractor beam[\s\S]*Shields raised on quadrant entry[\s\S]*Klingon attack/)
  assert.deepEqual(game.quadrant, [2, 2])
  assert.equal(game.shieldsUp, true)
  const hit = /Hit: (\d+) units.*shields absorb (\d+)/.exec(output)
  assert.ok(hit)
  assert.ok(Number(hit[2]) > 0 && Number(hit[2]) < Number(hit[1]))
})

test('rest can request shields if interrupted by a tractor beam', () => {
  for (const delay of [0.25, 0.75]) {
    const game = openSector()
    game.shieldsUp = false
    for (const q of game.galaxy.flat()) q.klingons = 0
    Object.assign(game.galaxy[2]![2]!, { klingons: 1, stars: 0, holes: 0, bases: 0, system: null })
    game.klingons = 1
    game.tractorAt = game.stardate + delay
    const initial = [0.5, 0, 0.4, 0.5, 0.8, 0.8, 0.99, 0.5, 0, 0.5, 0, 0.99]
    const fallback = seeded(91)
    const output = command(game, 'rest 1 stop raise', () => initial.shift() ?? fallback())
    assert.match(output, /tractor beam[\s\S]*Shields raised on quadrant entry[\s\S]*Klingon attack/)
    assert.equal(game.shieldsUp, true)
    const hit = /Hit: (\d+) units.*shields absorb (\d+)/.exec(output)
    assert.ok(hit)
    assert.ok(Number(hit[2]) > 0 && Number(hit[2]) < Number(hit[1]))
  }
})

test('an undocked rest ends at the scheduled tractor beam even if it selects the same quadrant', () => {
  for (const delay of [0.25, 0.75]) {
    const game = combatSector()
    for (const q of game.galaxy.flat()) q.klingons = 0
    game.galaxy[3]![3]!.klingons = 1
    game.klingons = 1
    game.cloaked = true
    game.cloakReady = true
    game.tractorAt = game.stardate + delay
    const start = game.stardate
    const output = command(game, 'rest 1', values(0.5, 0))
    assert.doesNotMatch(output, /tractor beam/)
    assert.ok(Math.abs(game.stardate - start - delay - 0.0001) < 1e-9)
    assert.deepEqual(game.quadrant, [3, 3])
  }
})

test('visual scans and surrender requests can raise shields after a tractor beam', () => {
  for (const input of ['visual 0 raise', 'capture raise']) {
    const game = input.startsWith('capture') ? combatSector() : openSector()
    game.shieldsUp = false
    for (const q of game.galaxy.flat()) q.klingons = 0
    Object.assign(game.galaxy[2]![2]!, { klingons: 1, stars: 0, holes: 0, bases: 0, system: null })
    if (game.enemies.length) game.galaxy[3]![3]!.klingons = 1
    game.klingons = 1 + game.enemies.length
    game.tractorAt = game.stardate + 0.02
    const initial = [...(game.enemies.length ? [0.99] : []), 0.5, 0, 0.4, 0.5, 0.8, 0.8, 0.99, 0.5, 0, 0.5, 0, 0.99]
    const fallback = seeded(91)
    const output = command(game, input, () => initial.shift() ?? fallback())
    assert.match(output, /tractor beam[\s\S]*Shields raised on quadrant entry[\s\S]*Klingon attack/, input)
    assert.equal(game.shieldsUp, true)
  }
})

test('visual scans round directions to three adjacent sectors and consume time', () => {
  const game = openSector()
  game.sectors[3]![4] = '*'
  game.sectors[3]![5] = 'K'
  game.sectors[3]![6] = '#'
  game.sectors[4]![6] = '@'
  game.sectors[5]![6] = ' '
  const date = game.stardate
  const time = game.timeLeft
  const scanned = game.galaxy[3]![3]!.scanned
  const north = 'Visual scan: 3,4: * | 3,5: K | 3,6: #'
  assert.equal(command(game, 'v 0'), north)
  assert.equal(command(game, 'visual 22'), north)
  assert.equal(command(game, 'v 360'), north)
  assert.equal(command(game, 'v 23'), 'Visual scan: 3,5: K | 3,6: # | 4,6: @')
  assert.equal(command(game, 'v 68'), 'Visual scan: 3,6: # | 4,6: @ | 5,6: black hole')
  assert.ok(Math.abs(game.stardate - date - 0.25) < 1e-9)
  assert.ok(Math.abs(game.timeLeft - time + 0.25) < 1e-9)
  assert.equal(game.galaxy[3]![3]!.scanned, scanned)
})

test('visual scans report quadrant edges, reject invalid input, and can end the mission', () => {
  const game = openSector()
  game.sectors[4]![5] = '.'
  game.sector = [0, 0]
  game.sectors[0]![0] = 'E'
  const before = structuredClone(game)
  for (const input of ['v', 'visual -1', 'v 361', 'v 1.5', 'v nope', 'v 90 extra']) {
    assert.match(command(game, input), /Usage|direction must/, input)
    assert.deepEqual(game, before, input)
  }
  game.timeLeft = 0.05
  const result = command(game, 'v 0')
  assert.match(result, /Visual scan: -1,-1: \? \| -1,0: \? \| -1,1: \?/)
  assert.match(result, /Mission failed: ran out of time/)
  assert.equal(game.lost, 'time')
  assert.match(command(game, 'v 90'), /Mission failed/)
})

test('visual scans trigger Klingon fire, shield absorption, and energy loss', () => {
  const game = combatSector()
  assert.match(command(game, 'visual 0', values(0.99, 0, 0.5, 0, 0.99)), /Klingon attack[\s\S]*Hit: 112 units from 4,6; shields absorb 112/)
  assert.equal(game.enemies[0]!.power, 200)
  assert.equal(game.shields, 1388)
  assert.equal(game.energy, 5000)
  game.shieldsUp = false
  assert.match(command(game, 'visual 0', values(0.99, 0, 0.5, 0, 0.99)), /effective hit 90/)
  assert.equal(game.energy, 4910)
})

test('timed actions resolve retaliation before checking exhausted life support', () => {
  const game = combatSector()
  game.lifeSupportReserves = 0.01
  game.deviceRepairs.lifeSupport = game.stardate + 1
  const output = command(game, 'visual 0', values(0.99, 0, 0.5, 0, 0.99))
  assert.match(output, /Klingon attack[\s\S]*life support reserves exhausted/)
  assert.equal(game.lost, 'lifeSupport')
})

test('time depletion stops at the first event after the deadline without executing it', () => {
  for (const repairFirst of [false, true]) {
    const game = openSector()
    const start = game.stardate
    game.timeLeft = 0.01
    game.supernovaAt = start + 0.04
    game.warpRepairAt = start + 0.005
    if (repairFirst) game.deviceRepairs.radio = start + 0.03
    const output = command(game, 'visual 0', values(0.5))
    assert.match(output, /warp engine repairs complete[\s\S]*ran out of time/)
    assert.doesNotMatch(output, /supernova|radio repairs complete/i)
    assert.ok(Math.abs(game.stardate - start - (repairFirst ? 0.03 : 0.04)) < 1e-9)
    assert.equal(game.deviceRepairs.radio, repairFirst ? start + 0.03 : null)
    assert.equal(game.supernovaAt, start + 0.04)
  }
  const atDeadline = openSector()
  const start = atDeadline.stardate
  atDeadline.timeLeft = 0.02
  atDeadline.warpRepairAt = start + 0.02
  assert.match(command(atDeadline, 'visual 0'), /ran out of time/)
  assert.equal(atDeadline.warpRepairAt, start + 0.02)
  assert.equal(atDeadline.stardate, start + 0.02)

  const noEvent = openSector()
  const before = noEvent.stardate
  noEvent.timeLeft = 0.02
  assert.match(command(noEvent, 'visual 0'), /ran out of time/)
  assert.equal(noEvent.stardate, before + 0.05)
})

test('exhausted life support takes priority over attack casualties after a timed action', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.crew = 1
  game.enemies[0]!.power = 5000
  game.lifeSupportReserves = 0.01
  game.deviceRepairs.lifeSupport = game.stardate + 1
  const output = command(game, 'visual 0', values(0.99, 0, 0.5, 0, 0, 0, 0.99, 0.99))
  assert.match(output, /casualties[\s\S]*life support reserves exhausted/)
  assert.equal(game.crew, 0)
  assert.equal(game.lost, 'lifeSupport')
})

test('long rest ends with retaliation before checking exhausted life support', () => {
  const game = combatSector()
  game.lifeSupportReserves = 0.01
  game.deviceRepairs.lifeSupport = game.stardate + 2
  const output = command(game, 'rest 0.6', values(0.99, 0, 0.5, 0, 0.99, 0.99, 0, 0.5, 0, 0.99))
  assert.equal((output.match(/Klingon attack/g) ?? []).length, 2)
  assert.match(output, /Klingon attack[\s\S]*Klingon attack[\s\S]*life support reserves exhausted/)
  assert.equal(game.lost, 'lifeSupport')
})

test('crew loss during long rest is checked after the final attack', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.crew = 1
  game.enemies[0]!.power = 5000
  const output = command(game, 'rest 0.6', values(
    0.99, 0, 0.5, 0, 0, 0, 0.99, 0.99,
    0.99, 0, 0.5, 0, 0, 0, 0.99, 0.99,
  ))
  assert.equal((output.match(/Klingon attack/g) ?? []).length, 2)
  assert.match(output, /Klingon attack[\s\S]*Klingon attack[\s\S]*ran out of crew/)
  assert.equal(game.lost, 'crew')
})

test('Klingons maneuver around occupied sectors before attacking', () => {
  const game = combatSector()
  game.sectors[4]![6] = '.'
  game.sectors[4]![9] = 'K'
  game.enemies[0]!.y = 9
  const result = command(game, 'visual 0', values(0, 0.4, 0.5, 0.5, 0, 0.5, 0, 0.99))
  assert.match(result, /moves to 5,5[\s\S]*Klingon attack/)
  assert.equal(game.sectors[4]![9], '.')
  assert.equal(game.sectors[5]![5], 'K')
  assert.deepEqual([game.enemies[0]!.x, game.enemies[0]!.y], [5, 5])
})

test('Klingons can escape to adjacent quadrants and update known charts', () => {
  const game = combatSector()
  game.sectors[4]![6] = '.'
  game.sectors[0]![0] = 'K'
  Object.assign(game.enemies[0]!, { x: 0, y: 0 })
  Object.assign(game.galaxy[2]![2]!, { stars: 4, bases: 0, klingons: 0, holes: 0, system: null, scanned: 4 })
  const result = command(game, 'visual 0', values(0, 0, 0.5, 0.5))
  assert.match(result, /escapes to quadrant 2,2/)
  assert.equal(game.enemies.length, 0)
  assert.equal(game.galaxy[3]![3]!.scanned, 1)
  assert.equal(game.galaxy[2]![2]!.scanned, 104)
  assert.equal(game.galaxy[2]![2]!.klingons, 1)
  assert.equal(game.klingons, 2)
})

test('destroying a Klingon in an outdated chart makes that entry unknown', () => {
  const game = combatSector()
  game.galaxy[3]![3]!.scanned = 1
  assert.match(command(game, 'torpedo 90', values(0.5, 0.5, 0)), /destroyed/)
  assert.equal(game.galaxy[3]![3]!.scanned, null)
})

test('escaping Klingons leave charts unchanged when short-range scanners are damaged', () => {
  const game = combatSector()
  game.sectors[4]![6] = '.'
  game.sectors[0]![0] = 'K'
  Object.assign(game.enemies[0]!, { x: 0, y: 0 })
  Object.assign(game.galaxy[2]![2]!, { stars: 4, bases: 0, klingons: 0, holes: 0, system: null, scanned: 4 })
  game.deviceRepairs.shortScan = game.stardate + 2
  assert.doesNotMatch(command(game, 'visual 0', values(0, 0, 0.5, 0.5)), /escapes/)
  assert.equal(game.galaxy[3]![3]!.scanned, 101)
  assert.equal(game.galaxy[2]![2]!.scanned, 4)
  assert.equal(game.galaxy[2]![2]!.klingons, 1)
})

test('Klingon fire respects cloak and docking and can critically damage devices', () => {
  const safe = combatSector()
  safe.cloaked = true
  assert.doesNotMatch(command(safe, 'visual 0', values()), /attack/)
  safe.cloaked = false
  safe.docked = true
  assert.match(command(safe, 'visual 0', values(0.99)), /Starbase shields protect/)

  const game = combatSector()
  game.enemies[0]!.power = 1000
  game.shields = 200
  game.deviceRepairs.shortScan = game.stardate + 5
  const result = command(game, 'visual 0', values(0.99, 0, 0.5, 0, 0.62, 0, 0.5, 0.99))
  assert.match(result, /Critical hit: Shield control damaged/)
  assert.doesNotMatch(result, /units from/)
  assert.equal(game.shieldsUp, false)
  assert.notEqual(game.deviceRepairs.shields, null)
  assert.ok(game.casualties >= 2)
})

test('Klingon power is rounded down after each attack', () => {
  const game = combatSector()
  game.enemies[0]!.power = 251
  command(game, 'visual 0', values(0.99, 0, 0.5, 0, 0.99))
  assert.equal(game.enemies[0]!.power, 200)
})

test('replacement-ship critical hits redistribute the absent cloak probability', () => {
  const game = combatSector()
  game.ship = 'fairie'
  game.shields = 200
  game.energy = 3000
  game.enemies[0]!.power = 1000
  const result = command(game, 'visual 0', values(0.99, 0, 0.5, 0, 0.9, 0, 0.5, 0.99))
  assert.match(result, /Critical hit: Navigation system damaged/)
  assert.equal(game.deviceRepairs.cloak, null)
  assert.equal(game.deviceRepairs.shuttle, null)
})

test('shield and cloak transitions expose the ship to retaliation', () => {
  const game = combatSector()
  assert.match(command(game, 'shield down', values(0.99, 0.5, 0, 0.5, 0, 0.99)), /shields absorb 56, effective hit 56/)
  assert.equal(game.energy, 4944)
  assert.equal(game.shields, 1444)
  assert.match(command(game, 'cloak up', values(0.99, 0, 0.5, 0, 0.99)), /raised[\s\S]*Klingon attack/)
  assert.equal(game.cloakReady, false)
  assert.doesNotMatch(command(game, 'visual 0', values()), /Klingon attack/)
  assert.equal(game.cloakReady, true)
  assert.match(command(game, 'cloak down', values(0.99, 0, 0.5, 0, 0.99)), /Klingon attack/)
  assert.ok(game.energy < 4944)
})

test('raising shields at low energy allows retaliation before the energy check', () => {
  const attacked = combatSector()
  attacked.shieldsUp = false
  attacked.energy = 30
  const result = command(attacked, 'shield up', values(0.99, 0.5, 0, 0.5, 0))
  assert.match(result, /Shields raised[\s\S]*Klingon attack[\s\S]*destroyed by Klingon attack/)
  assert.equal(attacked.lost, 'attack')

  const alone = openSector()
  alone.energy = 30
  alone.shieldsUp = false
  assert.match(command(alone, 'shield up'), /ran out of energy/)
  assert.equal(alone.lost, 'energy')
})

test('timed actions regenerate energy and shields at the difficulty-dependent rate', () => {
  const game = openSector()
  game.energy = 1000
  game.shields = 200
  const date = game.stardate
  assert.match(command(game, 'r 1'), /Rested for 1\.00 stardates/)
  assert.equal(game.energy, 1725)
  assert.equal(game.shields, 435)
  assert.equal(game.stardate, date + 1)
  assert.equal(game.timeLeft, 7)

  const scan = openSector()
  scan.energy = 1000
  scan.shields = 200
  command(scan, 'visual 0')
  assert.equal(scan.energy, 1039)
  assert.equal(scan.shields, 212)

  const highSkill = openSector()
  highSkill.skill = 'commodore'
  highSkill.energy = 1000
  highSkill.shields = 200
  command(highSkill, 'rest 1')
  assert.equal(highSkill.energy, 1000)
  assert.equal(highSkill.shields, 200)
})

test('rest validates duration and uses the rounded 70 percent confirmation threshold', () => {
  const game = openSector()
  game.timeLeft = 100
  const before = structuredClone(game)
  for (const input of ['rest', 'r 0', 'r -1', 'r nope', 'r Infinity', 'r 1 maybe', 'r 1e308 yes']) {
    assert.match(command(game, input), /Usage|positive number|too large/, input)
    assert.deepEqual(game, before, input)
  }
  assert.match(command(game, 'r 69.5'), /70% of remaining time/)
  assert.match(command(game, 'r 69.5 no'), /cancelled/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'r 69.5 yes'), /Rested/)
  assert.equal(game.timeLeft, 30.5)
  const below = openSector()
  below.timeLeft = 100
  assert.match(command(below, 'r 69.49'), /Rested/)
})

test('time defeat during rest happens before regeneration', () => {
  const game = openSector()
  game.energy = 1000
  game.shields = 200
  game.timeLeft = 1
  assert.match(command(game, 'rest 1 yes'), /Mission failed: ran out of time/)
  assert.equal(game.energy, 1000)
  assert.equal(game.shields, 200)
  assert.equal(game.lost, 'time')
})

test('cloaked long rests still check time at periodic attack events', () => {
  const game = combatSector()
  game.cloaked = true
  game.cloakReady = true
  game.timeLeft = 0.6
  const start = game.stardate
  const energy = game.energy
  const power = game.enemies[0]!.power
  const output = command(game, 'rest 1.5 yes', values())
  assert.match(output, /ran out of time/)
  assert.doesNotMatch(output, /Klingon attack/)
  assert.equal(game.stardate, start + 1)
  assert.equal(game.energy, energy)
  assert.equal(game.enemies[0]!.power, power)

  const safe = openSector()
  safe.cloaked = true
  safe.cloakReady = true
  safe.snapshotAt = safe.stardate + 0.75
  const safeStart = safe.stardate
  assert.match(command(safe, 'rest 1.1', values(0.5)), /Rested for 1.10/)
  assert.equal(safe.snapshotTaken, true)
  assert.ok(Math.abs(safe.stardate - safeStart - 1.1) < 1e-9)
  assert.equal(safe.energy, Math.trunc(3900 + 1100 * (1 - Math.exp(-0.2 * 1.1))))
})

test('events at a periodic rest boundary occur before the attack', () => {
  const game = combatSector()
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: null, klingons: 0, bases: 0, holes: 0 })
  game.supernovaAt = game.stardate + 0.5
  game.deviceRepairs.phasers = game.stardate + 0.5
  const rolls = [0.25, 0.25, 0.5]
  const fallback = seeded(23)
  const output = command(game, 'rest 1', () => rolls.shift() ?? fallback())
  assert.match(output, /supernova[\s\S]*Phasers repairs complete[\s\S]*Klingon attack/i)
  assert.equal(game.deviceRepairs.phasers, null)

  const fatal = combatSector()
  fatal.galaxy[3]![3]!.stars = 1
  fatal.sectors[4]![4] = '*'
  fatal.supernovaAt = fatal.stardate + 0.5
  const result = command(fatal, 'rest 1', values(0.4, 0.4, 0))
  assert.match(result, /supernova[\s\S]*Mission failed/)
  assert.doesNotMatch(result, /Klingon attack/)
})

test('long rest is interrupted by periodic Klingon attacks and ends with another attack', () => {
  const game = combatSector()
  const start = game.stardate
  const result = command(game, 'rest 1.1', values(0.99, 0, 0.5, 0, 0.99, 0.99, 0, 0.5, 0, 0.99, 0.99, 0, 0.5, 0, 0.99))
  assert.equal((result.match(/Klingon attack/g) ?? []).length, 3)
  assert.ok(Math.abs(game.stardate - start - 1.1) < 1e-9)
  assert.ok(Math.abs(game.enemies[0]!.power - 128) < 1e-9)

  const short = combatSector()
  assert.equal((command(short, 'rest 0.5', values(0.99, 0, 0.5, 0, 0.99)).match(/Klingon attack/g) ?? []).length, 1)
})

test('a lethal rest-period attack stops rest before its requested end', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.energy = 1
  const start = game.stardate
  assert.match(command(game, 'rest 1.1', values(0.99, 0, 0.5, 0)), /destroyed by Klingon attack/)
  assert.equal(game.stardate, start + 0.5)
  assert.equal(game.lost, 'attack')
})

test('Klingons can maneuver during a docked rest without penetrating base shields', () => {
  const game = combatSector()
  game.docked = true
  game.shieldsUp = false
  game.sectors[3]![5] = '#'
  game.sectors[4]![6] = '.'
  game.sectors[4]![9] = 'K'
  game.enemies[0]!.y = 9
  const result = command(game, 'rest 0.6', values(0, 0.4, 0.5, 0.5, 0.99))
  assert.match(result, /moves to 5,5[\s\S]*Starbase shields protect/)
  assert.equal(game.energy, 5000)
  assert.deepEqual([game.enemies[0]!.x, game.enemies[0]!.y], [5, 5])
})

test('warp and impulse navigation update position, energy, and time', () => {
  const game = openSector()
  const initialDate = game.stardate
  assert.match(command(game, 'm 90 0.3'), /arrived/)
  assert.deepEqual(game.sector, [4, 8])
  assert.equal(game.sectors[4]![5], '.')
  assert.equal(game.sectors[4]![8], 'E')
  assert.equal(game.energy, 4926)
  assert.ok(Math.abs(game.stardate - initialDate - 0.12) < 1e-9)
  assert.ok(Math.abs(game.timeLeft - 7.88) < 1e-9)
  assert.match(command(game, 'i 270 0.2'), /arrived/)
  assert.deepEqual(game.sector, [4, 6])
  assert.equal(game.energy, 4925)
  assert.ok(Math.abs(game.timeLeft - (7.88 - 0.2 / 0.095)) < 1e-9)
})

test('navigation stops before obstacles and charges the original stopping penalty', () => {
  const game = openSector()
  game.sectors[4]![7] = '*'
  assert.match(command(game, 'move 90 0.5'), /navigation error/)
  assert.deepEqual(game.sector, [4, 6])
  assert.equal(game.sectors[4]![7], '*')
  assert.equal(game.energy, 4851)
  assert.ok(Math.abs(game.timeLeft - 7.96) < 1e-9)
})

test('crossing a quadrant initializes its sectors', () => {
  const game = openSector()
  game.sectors[4]![5] = '.'
  game.sector = [4, 8]
  game.sectors[4]![8] = 'E'
  assert.match(command(game, 'move 90 0.3', seeded(44)), /arrived/)
  assert.deepEqual(game.quadrant, [3, 4])
  assert.deepEqual(game.sector, [4, 1])
  assert.equal(game.sectors[4]![1], 'E')
  assert.equal(game.sectors.flat().filter(cell => cell === 'K').length, game.galaxy[3]![4]!.klingons)

})

test('entering a quadrant announces condition red only when Klingons are present', () => {
  for (const klingons of [0, 1]) {
    const game = openSector()
    game.sectors[4]![5] = '.'
    game.sector = [4, 8]
    game.sectors[4]![8] = 'E'
    Object.assign(game.galaxy[3]![4]!, { klingons, stars: 0, holes: 0, bases: 0, system: null })
    const result = command(game, 'move 90 0.3', seeded(44))
    assert.equal(result.includes('Condition RED.'), klingons > 0)
    assert.deepEqual(game.quadrant, [3, 4])
  }
})

test('navigation can raise shields on entering an occupied quadrant', () => {
  const game = openSector()
  game.skill = 'commodore'
  game.shieldsUp = false
  game.sectors[4]![5] = '.'
  game.sector = [4, 8]
  game.sectors[4]![8] = 'E'
  Object.assign(game.galaxy[3]![4]!, { klingons: 1, stars: 0, holes: 0, bases: 0, system: null })
  const result = command(game, 'move 90 0.3 raise', values(0.8, 0.8, 0.99, 0.5, 0, 0.5, 0, 0.99))
  assert.match(result, /Condition RED[\s\S]*Shields raised on quadrant entry[\s\S]*Klingon attack/)
  assert.equal(game.shieldsUp, true)
  const hit = /Hit: (\d+) units.*shields absorb (\d+), effective hit (\d+)/.exec(result)
  assert.ok(hit)
  assert.ok(Number(hit[2]) > 0 && Number(hit[2]) < Number(hit[1]))
  assert.equal(game.energy, 5000 - 40 - 75 - Number(hit[3]))
})

test('entry shields respect device damage and cancelled courses', () => {
  for (const device of ['computer', 'shortScan', 'shields'] as const) {
    const game = openSector()
    game.shieldsUp = false
    game.deviceRepairs[device] = game.stardate + 1
    game.sectors[4]![5] = '.'
    game.sector = [4, 8]
    game.sectors[4]![8] = 'E'
    Object.assign(game.galaxy[3]![4]!, { klingons: 1, stars: 0, holes: 0, bases: 0, system: null })
    const result = command(game, 'move 90 0.3 raise', seeded(44))
    assert.match(result, /Condition RED/)
    assert.match(result, /Cannot raise shields on entry: .* damaged/)
    assert.doesNotMatch(result, /Shields raised on quadrant entry/)
    assert.equal(game.shieldsUp, false)
  }
  const cancelled = openSector()
  const before = structuredClone(cancelled)
  assert.match(command(cancelled, 'move 90 0.3 no raise'), /cancelled/)
  assert.deepEqual(cancelled, before)
})

test('computer-directed travel supports the entry-shield choice', () => {
  const game = openSector()
  game.shieldsUp = false
  game.sectors[4]![5] = '.'
  game.sector = [4, 8]
  game.sectors[4]![8] = 'E'
  Object.assign(game.galaxy[3]![4]!, { klingons: 1, stars: 0, holes: 0, bases: 0, system: null })
  const before = structuredClone(game)
  assert.match(command(game, 'computer move 3,4/4,1 no raise'), /cancelled/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'computer move 3,4/4,1 raise', seeded(44)), /Computer course[\s\S]*Shields raised on quadrant entry/)
  assert.equal(game.shieldsUp, true)
})

test('the galactic barrier warps the ship and defers repairs during the jump', () => {
  const game = openSector()
  game.quadrant = [3, 7]
  game.sectors[4]![5] = '.'
  game.sector = [4, 9]
  game.sectors[4]![9] = 'E'
  Object.assign(game.galaxy[2]![2]!, { stars: 0, klingons: 0, bases: 0, system: null, holes: 0 })
  const date = game.stardate
  const time = game.timeLeft
  game.torpedoRepairAt = date + 0.1
  const result = command(game, 'move 90 0.3', values(0.25, 0.25, 0.4, 0.5, 0.4))
  assert.match(result, /Galactic barrier avoided[\s\S]*arrived[\s\S]*torpedo tube repairs complete/)
  assert.deepEqual(game.quadrant, [2, 2])
  assert.deepEqual(game.sector, [4, 5])
  assert.ok(Math.abs(game.stardate - date - 0.72) < 1e-9)
  assert.ok(Math.abs(game.timeLeft - time + 0.72) < 1e-9)
  assert.equal(game.torpedoRepairAt, null)
})

test('a galactic barrier warp can end the mission before travel is charged', () => {
  const game = openSector()
  game.quadrant = [3, 7]
  game.sectors[4]![5] = '.'
  game.sector = [4, 9]
  game.sectors[4]![9] = 'E'
  Object.assign(game.galaxy[2]![2]!, { stars: 0, klingons: 0, bases: 0, system: null, holes: 0 })
  game.timeLeft = 0.3
  const energy = game.energy
  const result = command(game, 'move 90 0.3 yes', values(0.25, 0.25, 0.4, 0.5, 0.4))
  assert.match(result, /space warp entered[\s\S]*ran out of time/)
  assert.equal(game.energy, energy)
  assert.equal(game.lost, 'time')
})

test('emergency override escapes a supernova quadrant after a barrier jump', () => {
  const game = openSector()
  game.quadrant = [3, 7]
  game.sectors[4]![5] = '.'
  game.sector = [4, 9]
  game.sectors[4]![9] = 'E'
  Object.assign(game.galaxy[2]![2]!, { stars: -1, klingons: 0, bases: 0, system: null, holes: 0 })
  Object.assign(game.galaxy[2]![3]!, { stars: 0, klingons: 0, bases: 0, system: null, holes: 0 })
  const result = command(game, 'move 90 0.3', values(0.25, 0.25, 0.4, 0.5, 0.4, 0.5, 0.25, 0.99))
  assert.match(result, /Galactic barrier avoided[\s\S]*emergency override[\s\S]*arrived/)
  assert.deepEqual(game.quadrant, [2, 3])
  assert.equal(game.warp, 7)
  assert.equal(game.lost, null)
})

test('emergency override loses when damaged warp engines prevent escape', () => {
  const game = openSector()
  game.sectors[4]![5] = '.'
  game.sector = [4, 9]
  game.sectors[4]![9] = 'E'
  Object.assign(game.galaxy[3]![4]!, { stars: -1, klingons: 0, bases: 0, system: null, holes: 0 })
  game.warpRepairAt = game.stardate + 5
  const result = command(game, 'impulse 90 0.2 yes', values(0.5, 0.25))
  assert.match(result, /emergency override[\s\S]*Warp engines are damaged[\s\S]*destroyed by a supernova/)
  assert.equal(game.lost, 'supernova')
})

test('emergency override can fail to leave the supernova quadrant', () => {
  const game = openSector()
  game.sectors[4]![5] = '.'
  game.sector = [4, 9]
  game.sectors[4]![9] = 'E'
  Object.assign(game.galaxy[3]![4]!, { stars: -1, klingons: 0, bases: 0, system: null, holes: 0 })
  const result = command(game, 'move 90 0.2', values(0.5, 0.25, 0, 0.01, 0.5))
  assert.match(result, /emergency override[\s\S]*Warp engines damaged[\s\S]*destroyed by a supernova/)
  assert.deepEqual(game.quadrant, [3, 4])
  assert.equal(game.lost, 'supernova')
})

test('a scheduled tractor beam can shorten an emergency override', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![3]!, { stars: 1, system: null, klingons: 0, bases: 0, holes: 0 })
  Object.assign(game.galaxy[3]![4]!, { stars: 0, system: null, klingons: 0, bases: 0, holes: 0 })
  game.sectors[4]![7] = '*'
  const date = game.stardate
  game.tractorAt = date + 0.001
  const output = command(game, 'torpedo 90', values(0.5, 0.5, 0.5, 0, 0.5, 0.25, 0.99))
  assert.match(output, /Supernova[\s\S]*emergency override[\s\S]*destroyed by a supernova/)
  assert.equal(game.stardate, date)
  assert.deepEqual(game.quadrant, [3, 3])
  assert.equal(game.lost, 'supernova')
})

test('ramming a star loses immediately and ramming the last Klingon wins', () => {
  for (const cell of ['*', '@'] as const) {
    const game = openSector()
    game.sectors[4]![6] = cell
    const date = game.stardate
    const energy = game.energy
    assert.match(command(game, 'ram 90 0.1'), /destroyed in a star collision/)
    assert.equal(game.lost, 'star')
    assert.equal(game.energy, energy)
    assert.equal(game.stardate, date)
  }
  const game = combatSector()
  game.klingons = 1
  const energy = game.energy
  assert.match(command(game, 'ram 90 0.1'), /rams Klingon[\s\S]*Mission accomplished/)
  assert.equal(game.energy, energy)
  assert.equal(game.won, true)
  assert.equal(game.klingons, 0)
})

test('ramming a black hole causes a space warp', () => {
  const game = openSector()
  game.sectors[4]![6] = ' '
  Object.assign(game.galaxy[2]![2]!, { stars: 0, klingons: 0, bases: 0, system: null, holes: 0 })
  assert.match(command(game, 'ram 90 0.2', values(0.25, 0.25, 0.4, 0.5, 0.4)), /falls into a black hole[\s\S]*arrived/)
  assert.deepEqual(game.quadrant, [2, 2])
  assert.deepEqual(game.sector, [4, 5])
})

test('shields raised by a tractor beam during a space warp affect the travel charge', () => {
  const game = openSector()
  game.shieldsUp = false
  game.cloaked = true
  game.sectors[4]![6] = ' '
  for (const q of game.galaxy.flat()) q.klingons = 0
  Object.assign(game.galaxy[2]![2]!, { stars: 0, klingons: 0, bases: 0, system: null, holes: 0 })
  Object.assign(game.galaxy[1]![1]!, { stars: 0, klingons: 1, bases: 0, system: null, holes: 0 })
  game.klingons = 1
  game.tractorAt = game.stardate + 0.1
  const date = game.stardate
  const output = command(game, 'ram 90 0.2 raise', values(0.25, 0.25, 0.4, 0.5, 0.4, 0.5, 0, 0.4, 0.5, 0.8, 0.8))
  assert.match(output, /black hole[\s\S]*tractor beam[\s\S]*Shields raised on quadrant entry/)
  assert.equal(game.energy, 4832)
  assert.ok(Math.abs(game.stardate - date - 0.18) < 1e-9)
  assert.deepEqual(game.quadrant, [1, 1])
})

test('ramming a non-final Klingon causes casualties and damage before movement completes', () => {
  const game = combatSector()
  const start = game.stardate
  const result = command(game, 'ram 90 0.2', values(0.5, 0.5, 0.5, 0.5, ...Array(15).fill(0)))
  assert.match(result, /rams Klingon[\s\S]*20 casualties[\s\S]*arrived/)
  assert.equal(game.klingons, 1)
  assert.equal(game.crew, 367)
  assert.equal(game.casualties, 20)
  assert.equal(game.shieldsUp, false)
  assert.deepEqual(game.sector, [4, 6])
  assert.ok(Math.abs(game.stardate - start - 0.04) < 1e-9)
  assert.ok(Math.abs(game.warpRepairAt! - start - 3.5 * Math.log(1.5)) < 1e-9)
})

test('ramming a base penalizes the captain unless navigation is damaged', () => {
  for (const damaged of [false, true]) {
    const game = openSector()
    addCurrentBase(game)
    game.sectors[4]![6] = '#'
    if (damaged) game.deviceRepairs.navigation = game.stardate + 2
    const rolls = [...(damaged ? [0.5] : []), 0, ...Array(16).fill(0)]
    assert.match(command(game, 'ram 90 0.1', values(...rolls)), /Starbase.*destroyed[\s\S]*10 casualties/)
    assert.equal(game.basesDestroyed, damaged ? 0 : 1)
    assert.equal(game.galaxy[3]![3]!.bases, 0)
    assert.deepEqual(game.sector, [4, 6])
  }
})

test('collision casualties can exhaust the crew', () => {
  const game = combatSector()
  game.crew = 5
  assert.match(command(game, 'ram 90 0.1', values(0, ...Array(16).fill(0))), /ran out of crew/)
  assert.equal(game.crew, 0)
  assert.equal(game.lost, 'crew')
})

test('collision damage extends warp damage incurred earlier in the same move', () => {
  const game = combatSector()
  game.warp = 7
  const start = game.stardate
  command(game, 'ram 90 0.3', values(0, 0.5, 0.5, 0, 0.5, 0.5, 0.5, ...Array(15).fill(0)))
  assert.ok(Math.abs(game.warpRepairAt! - start - 1.575 - 3.5 * Math.log(1.5)) < 1e-9)
})

test('navigation rejects invalid actions without changing game state', () => {
  const game = openSector()
  assert.match(command(game, 'warp 10'), /set to 10.0/)
  const before = structuredClone(game)
  assert.match(command(game, 'impulse 361 1'), /Course must/)
  assert.match(command(game, 'move 90 -1'), /distance must/)
  assert.match(command(game, 'warp 11'), /between 1 and 10/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'warp 5'), /set to 5.0/)
  assert.match(command(game, 'impulse 90 1'), /confirm/)
})

test('high warp can shorten travel and damage engines until repaired', () => {
  const game = openSector()
  assert.match(command(game, 'warp 7'), /set to 7.0/)
  const start = game.stardate
  const result = command(game, 'move 90 0.3', values(0.34, 0.5, 0.5))
  assert.match(result, /Warp engines damaged; travel shortened/)
  assert.deepEqual(game.sector, [4, 7])
  assert.ok(Math.abs(game.warpRepairAt! - start - 1.575) < 1e-9)
  assert.match(command(game, 'damages'), /Warp engines; repair time/)
  const before = structuredClone(game)
  assert.match(command(game, 'move 90 0.1'), /engines are damaged/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'rest 1.6'), /warp engine repairs complete/)
  assert.equal(game.warpRepairAt, null)
  assert.match(command(game, 'move 90 0.1', values(0.35)), /arrived/)
})

test('setting high warp warns of possible engine damage', () => {
  const game = openSector()
  assert.doesNotMatch(command(game, 'warp 6'), /Warning/)
  assert.match(command(game, 'warp 6.1'), /Warning: warp engine damage may occur/)
  assert.equal(game.warp, 6.1)
  assert.match(command(game, 'warp 10'), /Warning/)
})

test('fractional warp factors are reported without rounding', () => {
  const game = openSector()
  assert.match(command(game, 'warp 6.01'), /set to 6\.01\./)
  assert.match(command(game, 'status'), /Warp 6\.01(?:\s|$)/)
  assert.equal(game.warp, 6.01)
})

test('warp repairs reschedule at bases and respect mission time defeat', () => {
  const game = openSector()
  game.warpRepairAt = game.stardate + 2
  game.torpedoRepairAt = game.stardate + 1
  game.sectors[3]![5] = '#'
  assert.match(command(game, 'dock'), /docked/)
  assert.equal(game.warpRepairAt, game.stardate + 1)
  assert.equal(game.torpedoRepairAt, game.stardate + 0.5)
  assert.match(command(game, 'damages'), /Torpedo tubes[\s\S]*Warp engines/)
  command(game, 'undock')
  assert.equal(game.warpRepairAt, game.stardate + 2)
  assert.equal(game.torpedoRepairAt, game.stardate + 1)
  game.timeLeft = 1.5
  const result = command(game, 'rest 2.5 yes')
  assert.match(result, /torpedo tube repairs complete[\s\S]*ran out of time/)
  assert.doesNotMatch(result, /warp engine repairs complete/)
  assert.notEqual(game.warpRepairAt, null)
})

test('warp above nine can travel normally or enter a positive time portal', () => {
  const normal = openSector()
  normal.warp = 10
  assert.match(command(normal, 'move 90 0.1', values(0.99, 0.1)), /equilibrium restored[\s\S]*arrived/)
  assert.deepEqual(normal.sector, [4, 6])

  const portal = openSector()
  portal.warp = 10
  portal.torpedoRepairAt = portal.stardate + 1
  portal.tractorAt = portal.stardate + 0.5
  const date = portal.stardate
  const time = portal.timeLeft
  const result = command(portal, 'move 90 0.2', values(0.99, 0, 0.69, 0.5))
  assert.match(result, /Positive time portal entered/)
  assert.ok(Math.abs(portal.stardate - date - 0.62) < 1e-9)
  assert.ok(Math.abs(portal.timeLeft - time + 0.02) < 1e-9)
  assert.ok(Math.abs(portal.torpedoRepairAt! - date - 1.6) < 1e-9)
  assert.ok(Math.abs(portal.tractorAt! - date - 1.1) < 1e-9)
})

test('positive portals process overdue events at their scheduled dates', () => {
  const game = openSector()
  game.warp = 10
  const date = game.stardate
  const time = game.timeLeft
  game.snapshotAt = date + 0.05
  const delaySample = Math.exp(-0.2 / 4)
  const result = command(game, 'move 90 0.2', values(0.99, 0, 0.1, 0.5, delaySample, delaySample, delaySample))
  assert.match(result, /Positive time portal entered/)
  assert.equal(game.snapshotTaken, true)
  assert.ok(Math.abs(game.snapshotAt! - date - 0.65) < 1e-9)
  assert.ok(Math.abs(game.stardate - date - 0.62) < 1e-9)
  assert.ok(Math.abs(game.timeLeft - time + 0.02) < 1e-9)
})

test('overdue reinforcements affect resources from their scheduled date after a portal', () => {
  const game = openSector()
  game.warp = 10
  const date = game.stardate
  game.klingons = 2
  Object.assign(game.galaxy[2]![2]!, { stars: 1, system: 'Talos IV', klingons: 1, bases: 0, holes: 0 })
  game.systemDistresses.push({ quadrant: [2, 2], system: 'Talos IV', nextAt: date + 0.1, occupied: true, reported: true })
  command(game, 'move 90 0.2', values(0.99, 0, 0.1, 0.5, 0.5))
  assert.equal(game.klingons, 3)
  assert.ok(Math.abs(game.timeLeft - (8.5 * 2 / 3 - 0.52)) < 1e-9)
  assert.ok(Math.abs(game.stardate - date - 0.62) < 1e-9)
})

test('scheduled snapshots enable the Debian negative-portal branch', () => {
  const game = openSector()
  const date = game.stardate
  game.snapshotAt = date + 0.05
  command(game, 'visual 0')
  assert.equal(game.snapshotTaken, false)
  command(game, 'visual 0', values(0.5))
  assert.equal(game.snapshotTaken, true)
  assert.ok(game.snapshotAt! > game.stardate)
  game.warp = 10
  game.torpedoRepairAt = game.stardate + 1
  const before = game.stardate
  const output = command(game, 'move 90 0.2', values(0.99, 0, 0.69))
  assert.match(output, /Negative time portal entered/)
  assert.ok(Math.abs(game.stardate - before - 0.02) < 1e-9)
  assert.equal(game.torpedoRepairAt, before + 1)
})

test('extreme warp can implode the ship or damage its devices', () => {
  const fatal = openSector()
  fatal.warp = 10
  const date = fatal.stardate
  const result = command(fatal, 'move 90 0.2', values(0.99, 0, 0.70))
  assert.match(result, /hull imploded[\s\S]*Penalty for getting killed/)
  assert.deepEqual(fatal.sector, [4, 7])
  assert.equal(fatal.stardate, date)
  assert.equal(fatal.lost, 'warp')

  const damaged = openSector()
  damaged.warp = 10
  const start = damaged.stardate
  const output = command(damaged, 'move 90 0.4', values(0, 0.5, 0.5, 0, 0.8, ...Array(32).fill(0.5)))
  assert.match(output, /Warp engines damaged[\s\S]*Extreme warp damaged ship systems[\s\S]*arrived/)
  assert.deepEqual(damaged.sector, [4, 7])
  assert.equal(damaged.shieldsUp, false)
  assert.ok(Math.abs(damaged.warpRepairAt! - start - (2.25 + 4 * Math.log(1.5))) < 1e-9)
  assert.ok(Math.abs(damaged.deviceRepairs.computer! - start - 4 * Math.log(1.5)) < 1e-9)
  assert.notEqual(damaged.torpedoRepairAt, null)
  assert.match(command(damaged, 'computer chart'), /damaged/)
})

test('a docked ship can use the starbase computer while its own is damaged', () => {
  const game = openSector()
  game.deviceRepairs.computer = game.stardate + 1
  assert.match(command(game, 'computer chart'), /Computer is damaged/)
  game.docked = true
  assert.match(command(game, 'computer chart'), /Using starbase computer\.[\s\S]*Computer record/)
  assert.match(command(game, 'computer score'), /Using starbase computer\./)
  assert.match(command(game, 'computer score; chart'), /Using starbase computer\.[\s\S]*Using starbase computer\./)
  assert.match(command(game, 'destruct yes'), /Computer is damaged/)
})

test('a damaged computer causes unavoidable collisions and barrier destruction', () => {
  const game = openSector()
  game.deviceRepairs.computer = game.stardate + 1
  game.sectors[4]![6] = '*'
  assert.match(command(game, 'move 90 0.1'), /destroyed in a star collision/)
  assert.equal(game.lost, 'star')

  const enemy = combatSector()
  enemy.deviceRepairs.computer = enemy.stardate + 2
  assert.match(command(enemy, 'move 90 0.1', values(0, ...Array(16).fill(0))), /rams Klingon[\s\S]*10 casualties/)
  assert.deepEqual(enemy.sector, [4, 6])

  const barrier = openSector()
  barrier.quadrant = [3, 7]
  barrier.sectors[4]![5] = '.'
  barrier.sector = [4, 9]
  barrier.sectors[4]![9] = 'E'
  barrier.deviceRepairs.computer = barrier.stardate + 1
  assert.match(command(barrier, 'move 90 0.3'), /destroyed crossing the galactic barrier/)
  assert.equal(barrier.lost, 'barrier')
})

test('navigation warnings honor the rounded 85 percent threshold', () => {
  const safe = openSector()
  safe.timeLeft = 0.08 / 0.844
  assert.match(command(safe, 'move 90 0.2'), /arrived/)

  const warning = openSector()
  warning.timeLeft = 0.08 / 0.846
  const before = structuredClone(warning)
  assert.match(command(warning, 'move 90 0.2'), /85% of remaining time/)
  assert.deepEqual(warning, before)
  assert.match(command(warning, 'move 90 0.2 no'), /cancelled/)
  assert.deepEqual(warning, before)
  assert.match(command(warning, 'move 90 0.2 yes'), /arrived/)
  assert.ok(warning.timeLeft > 0)
})

test('a single confirmation covers both impulse warnings', () => {
  const game = openSector()
  game.energy = 35
  game.timeLeft = 1.24
  const before = structuredClone(game)
  assert.match(command(game, 'i 90 0.1'), /86% of remaining energy and 85% of remaining time/)
  assert.match(command(game, 'i 90 0.1 maybe'), /Usage/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'i 90 0.1 y'), /arrived/)
  assert.equal(game.energy, 953)
  assert.ok(game.timeLeft > 0)
})

test('travel ends the mission on energy or time depletion, unless stopped first', () => {
  const fatal = openSector()
  fatal.skill = 'commodore'
  fatal.energy = 30
  assert.match(command(fatal, 'i 90 0.1 yes'), /Mission failed: ran out of energy/)
  assert.deepEqual(fatal.sector, [4, 6])
  assert.equal(fatal.energy, 0)
  assert.equal(fatal.lost, 'energy')
  const after = structuredClone(fatal)
  assert.match(command(fatal, 'status'), /Energy 0/)
  assert.match(command(fatal, 'move 90 0.1'), /Mission failed/)
  assert.deepEqual(fatal, after)

  const regenerated = openSector()
  regenerated.energy = 30
  assert.match(command(regenerated, 'i 90 0.1 yes'), /arrived/)
  assert.equal(regenerated.energy, 949)
  assert.equal(regenerated.lost, null)

  const outOfTime = openSector()
  outOfTime.timeLeft = 0.1 / 0.095
  outOfTime.energy = 30
  assert.match(command(outOfTime, 'i 90 0.1 yes'), /Mission failed: ran out of time/)
  assert.equal(outOfTime.lost, 'time')
  assert.equal(outOfTime.energy, 0)
  assert.ok(outOfTime.timeLeft <= 0)

  const stopped = openSector()
  stopped.timeLeft = 1
  stopped.sectors[4]![6] = '*'
  assert.match(command(stopped, 'i 90 0.1 yes'), /navigation error/)
  assert.equal(stopped.timeLeft, 1)
  assert.equal(stopped.lost, null)
})

test('docking requires an adjacent base, restores supplies, and prevents travel', () => {
  const game = openSector()
  game.energy = 1234
  game.torpedoes = 3
  game.shields = 200
  game.crew = 320
  game.brigSpace = 350
  game.sectors[6]![6] = '#'
  const before = structuredClone(game)
  assert.match(command(game, 'dock'), /not adjacent/)
  assert.deepEqual(game, before)

  game.sectors[6]![6] = '.'
  game.sectors[3]![4] = '#'
  assert.match(command(game, 'do'), /docked/)
  assert.equal(condition(game), 'DOCKED')
  assert.equal(game.energy, 5000)
  assert.equal(game.torpedoes, 10)
  assert.equal(game.shields, 1500)
  assert.equal(game.crew, 387)
  assert.equal(game.brigSpace, 400)
  assert.equal(game.captivesDelivered, 50)
  assert.equal(game.shieldsUp, false)
  assert.match(command(game, 'dock'), /already docked/)
  assert.equal(game.captivesDelivered, 50)
  assert.match(command(game, 'shield up'), /while docked/)
  assert.match(command(game, 'move 90 0.1'), /Undock/)
  assert.match(command(game, 'impulse 90 0.1'), /Undock/)
  assert.match(command(game, 'u'), /undocked/)
  assert.notEqual(condition(game), 'DOCKED')
  assert.match(command(game, 'undock'), /not docked/)
})

test('undocking exposes the ship to Klingon fire', () => {
  const game = combatSector()
  game.docked = true
  game.shieldsUp = false
  game.sectors[3]![5] = '#'
  assert.match(command(game, 'undock', values(0.99, 0, 0.5, 0, 0.99)), /undocked[\s\S]*Klingon attack/)
  assert.equal(game.energy, 4888)
  assert.equal(game.docked, false)
})

test('help rematerializes and docks at a local starbase with a score penalty', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.bases = 0
  game.baseLocations = []
  addCurrentBase(game)
  game.sectors[4]![7] = '#'
  game.energy = 500
  game.brigSpace = 350
  const date = game.stardate
  const result = command(game, 'help', values(0.5, 0, 0))
  assert.match(result, /Starbase in 3,3 responds[\s\S]*attempt 1 succeeds[\s\S]*docked/)
  assert.deepEqual(game.sector, [3, 6])
  assert.equal(game.docked, true)
  assert.equal(game.energy, 5000)
  assert.equal(game.captivesDelivered, 50)
  assert.equal(game.stardate, date)
  assert.match(command(game, 'computer score'), /1 calls for help: -100/)
})

test('help selects a nearest remote base and fails after three unsuccessful attempts', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.bases = 0
  game.baseLocations = [[3, 4], [7, 7]]
  Object.assign(game.galaxy[3]![4]!, { bases: 1, stars: 0, klingons: 0, holes: 0, system: null })
  Object.assign(game.galaxy[7]![7]!, { bases: 1 })
  const result = command(game, 'help', values(0.5, 0.5, 0.99, 0, 0))
  assert.match(result, /Starbase in 3,4 responds[\s\S]*attempt 1 succeeds/)
  assert.deepEqual(game.quadrant, [3, 4])
  assert.deepEqual(game.sector, [4, 4])
  assert.equal(game.docked, true)

  const failure = openSector()
  for (const q of failure.galaxy.flat()) q.bases = 0
  failure.baseLocations = []
  addCurrentBase(failure)
  failure.sectors[4]![7] = '#'
  const output = command(failure, 'help', values(0, 0, 0))
  assert.match(output, /attempt 3 fails[\s\S]*could not be rematerialized/)
  assert.match(output, /Penalty for getting killed: -500/)
  assert.equal(failure.lost, 'rematerialization')
  assert.equal(failure.sectors[4]![5], 'E')
})

test('help is unavailable when docked or no starbase remains', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.bases = 0
  game.baseLocations = []
  const before = structuredClone(game)
  assert.match(command(game, 'help'), /No starbase responds/)
  assert.deepEqual(game, before)
  game.docked = true
  assert.match(command(game, 'help'), /already docked/)
  assert.equal(game.helpCalls, 0)
  assert.match(command(game, 'help extra'), /Usage/)
})

test('help retries after blocked landing sites and rematerialization failures', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.bases = 0
  game.baseLocations = []
  addCurrentBase(game)
  game.sectors[0]![0] = '#'
  game.sectors[0]![1] = '*'
  const result = command(game, 'help', values(
    0.5, 0, 0, 0, 0, 0,
    0.5, 0.99, 0.99,
  ))
  assert.match(result, /attempt 1 fails[\s\S]*attempt 2 succeeds/)
  assert.deepEqual(game.sector, [1, 1])
})

test('help breaks nearest-base ties using the original swap-on-destruction order', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.bases = 0
  game.baseLocations = [[3, 3], [3, 4], [3, 2]]
  for (const [x, y] of game.baseLocations) {
    Object.assign(game.galaxy[x]![y]!, { bases: 1, stars: 0, klingons: 0, holes: 0, system: null })
  }
  game.sectors[4]![7] = '#'
  assert.match(command(game, 't 90', values(0.5, 0.5)), /Starbase at 4,7 destroyed/)
  assert.deepEqual(game.baseLocations, [[3, 2], [3, 4]])
  assert.match(command(game, 'help', values(0.5, 0.5, 0.99, 0, 0)), /Starbase in 3,2 responds/)
})

test('shields consume energy only when raised and affect warp energy use', () => {
  const game = openSector()
  assert.match(command(game, 'sh d'), /lowered/)
  assert.equal(game.energy, 5000)
  assert.match(command(game, 'shield down'), /already down/)
  assert.match(command(game, 'm 90 0.2'), /arrived/)
  assert.equal(game.energy, 4975)
  assert.match(command(game, 'shields u'), /raised/)
  assert.equal(game.energy, 4935)
  assert.match(command(game, 'sh up'), /already up/)
  assert.equal(game.energy, 4935)
  assert.match(command(game, 'shield maybe'), /Usage/)
  game.shieldsUp = false
  game.energy = 40
  assert.match(command(game, 'shield up'), /Mission failed: ran out of energy/)
  assert.equal(game.energy, 0)
  assert.equal(game.shieldsUp, true)
})

test('cloaking controls report their state and docking lowers the cloak', () => {
  const game = openSector()
  assert.match(command(game, 'cl u'), /raised/)
  assert.equal(game.cloaked, true)
  assert.match(command(game, 'status'), /Cloaking device up/)
  assert.match(command(game, 'cloak up'), /already up/)
  assert.match(command(game, 'cloak down'), /lowered/)
  assert.match(command(game, 'cloak down'), /already down/)
  const before = structuredClone(game)
  for (const input of ['cl', 'cloak maybe', 'cloak up extra']) {
    assert.match(command(game, input), /Usage/)
    assert.deepEqual(game, before)
  }
  command(game, 'cloak up')
  game.sectors[4]![6] = '#'
  assert.match(command(game, 'dock'), /docked/)
  assert.equal(game.cloaked, false)
  assert.match(command(game, 'cloak up'), /down while docked/)
  assert.equal(game.cloaked, false)
})

test('cloaking prevents firing and surrender requests without spending resources', () => {
  const game = combatSector()
  game.shieldsUp = false
  command(game, 'cloak up', values(0.99, 0, 0.5, 0, 0.99))
  const before = structuredClone(game)
  for (const input of ['phasers automatic 100', 'phasers manual 100 90 0', 'torpedo 90', 'torpedo 90 5', 'capture']) {
    assert.match(command(game, input, values()), /cloak/i, input)
    assert.deepEqual(game, before, input)
  }
  command(game, 'cloak down', values(0.99, 0, 0.5, 0, 0.99))
  assert.match(command(game, 't 90', values(0.5, 0.5, 0)), /destroyed/)
})

test('cloak energy use precedes regeneration and applies to movement and resting', () => {
  const game = openSector()
  command(game, 'cloak up')
  assert.match(command(game, 'rest 1'), /Rested/)
  assert.equal(game.energy, 4181)

  const movement = openSector()
  movement.skill = 'commodore'
  movement.energy = 200
  command(movement, 'cloak up')
  assert.match(command(movement, 'move 90 0.1 yes'), /arrived/)
  assert.equal(movement.energy, 135)

  const fractional = openSector()
  fractional.skill = 'commodore'
  fractional.energy = 2000
  command(fractional, 'cloak up')
  command(fractional, 'rest 1.0015')
  assert.equal(fractional.energy, 998)
})

test('cloaked timed actions check energy depletion after time depletion', () => {
  const game = openSector()
  game.skill = 'commodore'
  game.energy = 60
  command(game, 'cloak up')
  assert.match(command(game, 'visual 0'), /Visual scan/)
  assert.equal(game.energy, 10)
  assert.match(command(game, 'visual 0'), /Mission failed: ran out of energy/)
  assert.equal(game.lost, 'energy')

  const outOfTime = openSector()
  outOfTime.skill = 'commodore'
  outOfTime.energy = 10
  outOfTime.timeLeft = 0.05
  command(outOfTime, 'cloak up')
  assert.match(command(outOfTime, 'visual 0'), /Mission failed: ran out of time/)
  assert.equal(outOfTime.energy, 10)
  assert.equal(outOfTime.lost, 'time')
  assert.equal(game.lost, 'energy')
})

test('galaxy chart reveals only previously scanned data and known bases', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.scanned = null
  game.galaxy[0]![0]!.scanned = 1001
  game.galaxy[0]![1]!.scanned = 1000
  game.galaxy[0]![2]!.scanned = 207
  assert.equal(chartCell(game, 0, 0), '.1.')
  assert.equal(chartCell(game, 0, 1), '///')
  assert.equal(chartCell(game, 0, 2), '207')
  assert.equal(chartCell(game, 0, 3), '...')
  assert.equal(chartCell(game, 3, 3), '$$$')
  assert.equal(chartCellDescription(game, 0, 0), 'Known starbase; other details unknown')
  assert.equal(chartCellDescription(game, 0, 1), 'Supernova')
  assert.equal(chartCellDescription(game, 0, 2), 'Last scan: 2 Klingons, 0 starbases, 7 stars')
  assert.equal(chartCellDescription(game, 0, 3), 'Unknown')
  assert.equal(chartCellDescription(game, 3, 3), 'Current quadrant')
  assert.match(command(game, 'c ch'), /Computer record of galaxy/)
  assert.match(command(game, 'computer trajectory'), /No Klingons/)
  longScan(game)
  assert.notEqual(chartCell(game, 2, 2), '...')
  assert.equal(chartCell(game, 7, 7), '...')
})

test('charted starbases use visible chart information rather than current galaxy contents', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.scanned = null
  game.galaxy[0]![0]!.scanned = 1001
  game.galaxy[0]![0]!.bases = 0
  game.galaxy[0]![1]!.scanned = 213
  game.galaxy[0]![2]!.scanned = 203
  game.galaxy[0]![3]!.scanned = 1000
  game.galaxy[0]![4]!.bases = 1
  game.galaxy[3]![3]!.scanned = 1001
  const before = structuredClone(game)
  assert.deepEqual(chartedStarbases(game), [[0, 1], [0, 0]])
  assert.deepEqual(game, before)
})

test('charted starbases sort by quadrant distance and break ties by coordinates', () => {
  const game = openSector()
  for (const q of game.galaxy.flat()) q.scanned = null
  for (const [x, y] of [[0, 0], [2, 3], [3, 2], [4, 3]] as const) game.galaxy[x]![y]!.scanned = 1001
  assert.deepEqual(chartedStarbases(game), [[2, 3], [3, 2], [4, 3], [0, 0]])
  game.quadrant = [0, 1]
  assert.deepEqual(chartedStarbases(game), [[0, 0], [2, 3], [3, 2], [4, 3]])
})

test('computer calculates courses to local and distant sectors without moving', () => {
  const game = openSector()
  const before = structuredClone(game)
  for (const [target, course, distance] of [
    ['/2,5', 0, '0.200'], ['/4,7', 90, '0.200'],
    ['/6,5', 180, '0.200'], ['/4,3', 270, '0.200'],
    ['/3,6', 45, '0.141'], ['/4,5', 0, '0.000'],
    ['4,4/4,5', 135, '1.414'], ['4 4 4 5', 135, '1.414'],
  ] as const) {
    assert.ok(command(game, `c c ${target}`).endsWith(`course ${course}  dist ${distance}`), target)
  }
  assert.deepEqual(game, before)
})

test('computer moves use calculated courses and normal warp obstacle handling', () => {
  const game = openSector()
  assert.match(command(game, 'c m /4,7'), /course 90  dist 0\.200[\s\S]*arrived at 3,3\/4,7/)
  assert.deepEqual(game.sector, [4, 7])
  assert.ok(game.energy < 5000)
  const date = game.stardate
  assert.match(command(game, 'computer move 3,3/4,7'), /already at the target/)
  assert.equal(game.stardate, date)

  const blocked = openSector()
  blocked.sectors[4]![7] = '*'
  assert.match(command(blocked, 'c move /4,8'), /navigation error/)
  assert.deepEqual(blocked.sector, [4, 6])
})

test('computer moves validate coordinates and honor navigation warnings and cancellation', () => {
  const game = openSector()
  game.timeLeft = 0.09
  const before = structuredClone(game)
  for (const input of ['c move', 'c move /4,10', 'c move /-1,2', 'c move /4,7 maybe', 'c move 8,0/1,2']) {
    assert.match(command(game, input), /Usage|must be/, input)
    assert.deepEqual(game, before, input)
  }
  assert.match(command(game, 'c move /4,7'), /Warning.*remaining time/)
  assert.match(command(game, 'c move /4,7 no'), /cancelled/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'c move /4,7 yes'), /arrived/)
  assert.deepEqual(game.sector, [4, 7])

  const docked = openSector()
  docked.docked = true
  assert.match(command(docked, 'c move /4,7'), /docked/)
  docked.docked = false
  docked.warp = 10
  assert.match(command(docked, 'c move /4,7', values(0.99, 0, 0.8, ...Array(32).fill(0.5))), /Extreme warp damaged/)
})

test('computer moves can cross into a target quadrant', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![4]!, { klingons: 0, stars: 0, bases: 0, system: null, holes: 0 })
  assert.match(command(game, 'computer move 3,4/4,1', seeded(22)), /arrived at 3,4\/4,1/)
  assert.deepEqual(game.quadrant, [3, 4])
  assert.deepEqual(game.sector, [4, 1])
})

test('cross-quadrant travel matches original arithmetic at rounding boundaries', () => {
  function emptyTravel(quadrant: [number, number], sector: [number, number]): Game {
    const game = openSector()
    for (const cell of game.galaxy.flat()) {
      Object.assign(cell, { klingons: 0, stars: 0, bases: 0, system: null, holes: 0 })
    }
    game.galaxy[7]![7]!.klingons = 1
    game.quadrant = quadrant
    game.sector = sector
    game.sectors = Array.from({ length: 10 }, () => Array<Sector>(10).fill('.'))
    game.sectors[sector[0]]![sector[1]] = 'E'
    game.skill = 'impossible'
    game.klingons = 1
    game.timeLeft = 100
    game.energy = 5000
    game.shieldsUp = true
    return game
  }

  const course = emptyTravel([0, 0], [0, 0])
  assert.match(command(course, 'computer move 6,6/0,3 yes'), /arrived/)
  assert.deepEqual(course.quadrant, [6, 6])
  assert.deepEqual(course.sector, [0, 3])
  assert.equal(course.energy, 2825)

  const warp = emptyTravel([6, 4], [4, 5])
  warp.warp = 5.0449
  assert.match(command(warp, 'move 0 4.077171687971579 yes'), /arrived/)
  assert.deepEqual(warp.quadrant, [2, 4])
  assert.deepEqual(warp.sector, [3, 5])
  assert.equal(warp.energy, 3953)

  const boundary = emptyTravel([6, 1], [0, 0])
  assert.match(command(boundary, 'move 6 3.3483702855390436 yes'), /arrived/)
  assert.deepEqual(boundary.quadrant, [2, 1])
  assert.deepEqual(boundary.sector, [7, 3])
})

test('computer trajectory reports local Klingons and rejects malformed coordinates', () => {
  const game = openSector()
  assert.match(command(game, 'c t'), /No Klingons/)
  game.enemies = [{ x: 4, y: 6, power: 250 }, { x: 6, y: 5, power: 250 }]
  const before = structuredClone(game)
  assert.equal(command(game, 'computer trajectory'), [
    'Klingon at 4,6: course 90  dist 0.100',
    'Klingon at 6,5: course 180  dist 0.200',
  ].join('\n'))
  for (const input of [
    'c course', 'c course /-1,2', 'c course /1.5,2',
    'c course /10,2', 'c course 8,0/1,2', 'c course 0,0/1,10',
    'c trajectory extra',
  ]) {
    assert.match(command(game, input), /Usage|must be/, input)
  }
  assert.deepEqual(game, before)
})

test('computer course calculation provides a non-mutating torpedo bearing', () => {
  const game = openSector()
  const before = structuredClone(game)
  const east = calculateCourse(game, game.quadrant, [4, 6])
  const south = calculateCourse(game, game.quadrant, [6, 5])
  assert.equal(east.course, 90)
  assert.ok(Math.abs(east.distance - 0.1) < 1e-9)
  assert.equal(south.course, 180)
  assert.ok(Math.abs(south.distance - 0.2) < 1e-9)
  assert.deepEqual(game, before)
})

test('computer course distance uses the original square-root calculation', () => {
  const game = openSector()
  game.quadrant = [0, 0]
  game.sector = [0, 0]
  const { distance } = calculateCourse(game, [6, 6], [0, 3])
  assert.equal(distance, Math.sqrt(6 * 6 + 6.3 * 6.3))
  assert.notEqual(distance, Math.hypot(6, 6.3))
})

test('computer score applies original rounding, elapsed time, and delivered captives', () => {
  const game = openSector()
  game.klingons = 2
  game.klingonsKilled = 3
  game.stardate = game.startDate + 4
  game.captivesDelivered = 5
  const before = structuredClone(game)
  assert.equal(command(game, 'c s'), [
    '*** Your score:',
    '3 Klingons killed: 186',
    'Kill rate 0.75 Klingons/stardate: 300',
    'Penalty for 2 Klingons remaining: -200',
    '5 Klingons captured: 15',
    'TOTAL: 301',
  ].join('\n'))
  assert.deepEqual(game, before)
})

function combatSector(): Game {
  const game = openSector()
  game.galaxy[3]![3]!.klingons = 1
  game.galaxy[3]![3]!.scanned = 101
  game.sectors[4]![6] = 'K'
  game.enemies = [{ x: 4, y: 6, power: 250 }]
  game.klingons = 2
  return game
}

function values(...numbers: number[]): () => number {
  let index = 0
  return () => {
    const value = numbers[index++]
    assert.notEqual(value, undefined, 'Unexpected random draw')
    return value
  }
}

test('capture requests select a Klingon, use the surrender threshold, and take time on refusal', () => {
  const game = combatSector()
  game.galaxy[3]![3]!.klingons = 2
  game.enemies.push({ x: 4, y: 7, power: 250 })
  game.sectors[4]![7] = 'K'
  const start = game.stardate
  assert.match(command(game, 'ca', values(0.6, 0.08, 0.99, 0.99, 0, 0.5, 0, 0, 0.5, 0, 0.99, 0.99)), /refuses[\s\S]*Klingon attack/)
  assert.equal(game.stardate, start + 0.05)
  assert.equal(game.timeLeft, 7.95)
  assert.equal(game.enemies.length, 2)
  assert.match(command(game, 'capture', values(0.6, 0.07, 0.5, 0.99, 0, 0.5, 0, 0.99)), /Klingon at 4,7 surrenders[\s\S]*Klingon attack/)
  assert.equal(game.sectors[4]![7], '.')
  assert.equal(game.enemies[0]!.y, 6)
  assert.equal(game.brigSpace, 300)
  assert.equal(game.klingonsKilled, 1)
})

test('captives are limited by brig space and score only when delivered', () => {
  const game = combatSector()
  game.brigSpace = 30
  game.timeLeft = 0.04
  const output = command(game, 'capture', values(0.16, 0.5))
  assert.match(output, /100 enemy crew available; 30 captives taken/)
  assert.equal(game.brigSpace, 0)
  assert.ok(Math.abs(game.timeLeft - 0.03) < 1e-10)
  assert.equal(game.klingons, 1)
  assert.doesNotMatch(command(game, 'computer score'), /captured/)
  game.sectors[3]![5] = '#'
  assert.match(command(game, 'dock'), /docked/)
  assert.equal(game.brigSpace, 400)
  assert.equal(game.captivesDelivered, 400)
  assert.match(command(game, 'computer score'), /400 Klingons captured: 1200/)
})

test('surrender handles no targets, time defeat, and final victory', () => {
  const empty = openSector()
  const before = structuredClone(empty)
  assert.match(command(empty, 'ca now'), /Usage/)
  assert.match(command(empty, 'capture'), /no response/)
  assert.deepEqual(empty, before)

  const failed = combatSector()
  failed.timeLeft = 0.04
  assert.match(command(failed, 'capture', values(0.17)), /refuses[\s\S]*ran out of time/)
  assert.equal(failed.lost, 'time')
  assert.equal(failed.brigSpace, 400)

  const final = combatSector()
  final.klingons = 1
  final.timeLeft = 0.01
  const date = final.stardate
  const result = command(final, 'capture', values(0, 0.25))
  assert.match(result, /50 enemy crew available; 50 captives taken[\s\S]*Mission accomplished/)
  assert.equal(final.stardate, date)
  assert.equal(final.brigSpace, 350)
  assert.equal(final.won, true)
  assert.equal(final.lost, null)
  assert.doesNotMatch(result, /Klingons captured:/)
})

test('automatic phasers preserve damage and update counts and remaining time after a kill', () => {
  const game = combatSector()
  assert.match(command(game, 'p a 300'), /raised shields/)
  assert.equal(game.energy, 5000)
  game.shieldsUp = false
  assert.match(command(game, 'p a 300', () => 0.5), /211 unit hit[\s\S]*Klingon attack/)
  assert.equal(game.energy, 4683)
  assert.equal(game.enemies[0]!.power, 31)
  assert.equal(game.klingons, 2)
  assert.match(command(game, 'phasers automatic 100', () => 0.5), /destroyed/)
  assert.equal(game.energy, 4583)
  assert.equal(game.sectors[4]![6], '.')
  assert.equal(game.enemies.length, 0)
  assert.equal(game.galaxy[3]![3]!.klingons, 0)
  assert.equal(game.galaxy[3]![3]!.scanned, 1)
  assert.equal(game.klingons, 1)
  assert.equal(game.klingonsKilled, 1)
  assert.equal(game.timeLeft, 16)
  assert.equal(game.won, false)
})

test('automatic phasers preserve enemy order for equal squared distances', () => {
  const game = openSector()
  game.sectors[4]![5] = '.'
  game.sector = [0, 0]
  game.sectors[0]![0] = 'E'
  game.enemies = [{ x: 2, y: 9, power: 10000 }, { x: 6, y: 7, power: 10000 }]
  game.sectors[2]![9] = 'K'
  game.sectors[6]![7] = 'K'
  game.galaxy[3]![3]!.klingons = 2
  game.klingons = 3
  game.shieldsUp = false
  const output = command(game, 'phasers automatic 1', () => 0.5)
  assert.match(output, /Phaser bank 0 fires:\n0 unit hit on Klingon at 2,9\./)
})

test('automatic banks can destroy multiple Klingons and the last kill ends the mission', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.galaxy[3]![3]!.klingons = 2
  game.galaxy[3]![3]!.scanned = 201
  game.enemies[0]!.power = 60
  game.enemies.push({ x: 4, y: 7, power: 60 })
  game.sectors[4]![7] = 'K'
  const output = command(game, 'phasers automatic 1000', () => 0.5)
  assert.match(output, /Mission accomplished/)
  assert.match(output, /Bonus for winning a novice game: 100/)
  assert.match(output, /TOTAL: 1024/)
  assert.equal(game.won, true)
  assert.equal(game.klingons, 0)
  assert.equal(game.enemies.length, 0)
  assert.equal(game.galaxy[3]![3]!.scanned, 1)
  assert.equal(game.timeLeft, 16)
  assert.match(command(game, 'computer score'), /TOTAL: 1024/)
  const before = structuredClone(game)
  assert.match(command(game, 'move 90 1'), /Mission complete/)
  assert.deepEqual(game, before)
})

test('victory promotions require the original score and collateral thresholds', () => {
  for (const [power, captives, bases, systems, stars, promoted] of [
    [4, 166, 0, 0, 0, false],
    [8, 166, 0, 0, 0, true],
    [8, 300, 1, 0, 0, false],
    [8, 300, 0, 1, 0, false],
    [8, 300, 0, 0, 19, true],
    [8, 300, 0, 0, 20, false],
  ] as const) {
    const game = combatSector()
    Object.assign(game, {
      klingons: 1, klingonPower: power, captivesDelivered: captives,
      basesDestroyed: bases, systemsDestroyed: systems, starsDestroyed: stars,
      stardate: game.startDate + 1,
    })
    const result = command(game, 't 90', values(0.5, 0.5, 0.5))
    assert.equal(result.includes('Promoted from novice to fair.'), promoted)
    assert.equal(game.promotion, promoted ? 'Promoted from novice to fair.' : null)
    if (captives === 166) assert.match(result, new RegExp(`TOTAL: ${promoted ? 1000 : 999}`))
  }
  const game = combatSector()
  Object.assign(game, { skill: 'impossible', klingons: 1, captivesDelivered: 300 })
  assert.match(command(game, 't 90', values(0.5, 0.5, 0.5)), /Promoted to Commodore Emeritus/)
  assert.equal(game.promotion, 'Promoted to Commodore Emeritus.')
  const rescued = combatSector()
  Object.assign(rescued, { klingons: 1, captivesDelivered: 300, helpCalls: 1 })
  assert.doesNotMatch(command(rescued, 't 90', values(0.5, 0.5, 0.5)), /Promoted/)
})

test('victory in the Fairie Queene cannot earn promotion', () => {
  const game = combatSector()
  Object.assign(game, { ship: 'fairie', klingons: 1, captivesDelivered: 300, shields: 1250, torpedoes: 6 })
  const result = command(game, 't 90', values(0.5, 0.5, 0.5))
  assert.match(result, /Mission accomplished/)
  assert.doesNotMatch(result, /Promoted/)
  assert.equal(game.promotion, null)
})

test('self-destruct requires confirmation and can win with casualty penalties', () => {
  const game = combatSector()
  game.klingons = 1
  const before = structuredClone(game)
  assert.match(command(game, 'destruct'), /confirmation required/)
  assert.match(command(game, 'destruct no'), /cancelled/)
  assert.deepEqual(game, before)
  const result = command(game, 'destruct yes')
  assert.match(result, /self-destruct[\s\S]*Mission accomplished/)
  assert.match(result, /Penalty for getting killed: -500/)
  assert.match(result, /387 casualties: -387/)
  assert.doesNotMatch(result, /Promoted/)
  assert.equal(game.won, true)
  assert.equal(game.crew, 0)
  assert.equal(game.casualties, 387)
  assert.equal(game.selfDestructed, true)
})

test('self-destruct destroys only enemies within the blast threshold', () => {
  const game = combatSector()
  game.energy = 30
  game.klingons = 3
  game.galaxy[3]![3]!.klingons = 2
  game.enemies[0]!.power = 600
  game.enemies.push({ x: 4, y: 8, power: 201 })
  game.sectors[4]![8] = 'K'
  const date = game.stardate
  const result = command(game, 'destruct y')
  assert.match(result, /Klingon at 4,6 destroyed[\s\S]*self-destruct sequence completed/)
  assert.equal(game.klingons, 2)
  assert.equal(game.enemies.length, 1)
  assert.equal(game.enemies[0]!.y, 8)
  assert.equal(game.lost, 'destruct')
  assert.equal(game.stardate, date)
  assert.match(command(game, 'computer score'), /387 casualties: -387/)
})

test('phasers reject invalid or unsafe actions without changing game state', () => {
  const game = combatSector()
  game.shieldsUp = false
  const before = structuredClone(game)
  assert.match(command(game, 'p manual 10'), /Usage/)
  assert.match(command(game, 'p a 0'), /positive integer/)
  assert.match(command(game, 'p a 1.5'), /positive integer/)
  assert.match(command(game, 'p a 5001'), /energy exceeded/)
  assert.deepEqual(game, before)
  game.docked = true
  assert.match(command(game, 'p a 1'), /starbase shields/)
  game.docked = false
  game.enemies = []
  assert.match(command(game, 'p a 1'), /no Klingons/)
})

test('a damaged computer prevents automatic targeting but permits manual fire', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.deviceRepairs.computer = game.stardate + 1
  const before = structuredClone(game)
  assert.match(command(game, 'phasers automatic 100'), /Computer is damaged; use manual phasers/)
  assert.deepEqual(game, before)
  assert.match(command(game, 'phasers manual 100 90 0', values(0.5, 0.99, 0, 0.5, 0, 0.99)), /Phasers fired/)
})

test('phaser hit reports omit coordinates while short-range scanners are damaged', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.enemies[0]!.power = 100
  game.deviceRepairs.shortScan = game.stardate + 1
  const result = command(game, 'phasers manual 10 90 0', seeded(7))
  assert.match(result, /unit hit on Klingon\./)
  assert.doesNotMatch(result, /unit hit on Klingon at/)
})

test('phaser energy depletion loses unless the final shot wins first', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.energy = 100
  game.enemies[0]!.power = 50
  const output = command(game, 'p a 100', () => 0.5)
  assert.match(output, /destroyed/)
  assert.match(output, /Mission failed: ran out of energy/)
  assert.match(output, /Penalty for getting killed: -500/)
  assert.match(output, /TOTAL: -238/)
  assert.equal(game.lost, 'energy')
  assert.equal(game.won, false)

  const finalShot = combatSector()
  finalShot.shieldsUp = false
  finalShot.energy = 100
  finalShot.enemies[0]!.power = 50
  finalShot.klingons = 1
  assert.match(command(finalShot, 'p a 100', () => 0.5), /Mission accomplished/)
  assert.equal(finalShot.energy, 0)
  assert.equal(finalShot.won, true)
  assert.equal(finalShot.lost, null)

  const empty = openSector()
  empty.shieldsUp = false
  empty.energy = 10
  assert.match(command(empty, 'p m 10 90 0'), /Mission failed: ran out of energy/)
  assert.equal(empty.lost, 'energy')
})

test('surviving Klingons retaliate before phaser energy depletion is checked', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.energy = 10
  const output = command(game, 'phasers automatic 10', seeded(41))
  assert.match(output, /Phasers fired[\s\S]*Klingon attack[\s\S]*destroyed by Klingon attack/)
  assert.equal(game.lost, 'attack')
})

test('time defeat reports a score without the killed penalty', () => {
  const game = openSector()
  game.klingons = 2
  game.timeLeft = 1
  const output = command(game, 'i 90 0.1 yes')
  assert.match(output, /Mission failed: ran out of time/)
  assert.match(output, /TOTAL: -800/)
  assert.doesNotMatch(output, /Penalty for getting killed/)
  assert.match(command(game, 'c s'), /TOTAL: -800/)
})

test('manual phaser banks aim independently and share kill accounting', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.klingons = 3
  game.galaxy[3]![3]!.klingons = 2
  game.galaxy[3]![3]!.scanned = 201
  game.enemies.push({ x: 6, y: 5, power: 900 })
  game.sectors[6]![5] = 'K'
  const output = command(game, 'p m 300 90 1 100 180 1', values(0.5, 0.5, 0.5, 0.99, 0, 0.5, 0, 0.5, 0.99))
  assert.match(output, /282 unit hit on Klingon at 4,6/)
  assert.match(output, /Klingon at 4,6 destroyed/)
  assert.match(output, /Phaser bank 1 fires/)
  assert.match(output, /92 unit hit on Klingon at 6,5/)
  assert.equal(game.enemies.length, 1)
  assert.equal(game.enemies[0]!.power, 646)
  assert.equal(game.energy, 4273)
  assert.equal(game.klingons, 2)
  assert.equal(game.galaxy[3]![3]!.scanned, 101)
})

test('manual phasers allow empty space and reject invalid banks without firing', () => {
  const game = combatSector()
  game.shieldsUp = false
  const before = structuredClone(game)
  for (const input of [
    'p m', 'p m 10 90', 'p m 0 90 0', 'p m 1.5 90 0',
    'p m 10 361 0', 'p m 10 90 -0.1', 'p m 10 90 1.1',
    'p m 3000 90 0 2001 90 0',
    `p m ${Array(7).fill('1 90 0').join(' ')}`,
  ]) {
    command(game, input)
    assert.deepEqual(game, before, input)
  }
  game.shieldsUp = true
  assert.match(command(game, 'p m 10 90 0'), /raised shields/)
  game.shieldsUp = false
  game.docked = true
  assert.match(command(game, 'p m 10 90 0'), /starbase shields/)
  game.docked = false
  game.enemies = []
  assert.match(command(game, 'p m 10 90 0'), /10 units expended on empty space/)
  assert.equal(game.energy, 4990)
})

test('enemy power is reinitialized when a quadrant is re-entered', () => {
  const game = combatSector()
  game.enemies[0]!.power = 39
  game.sectors[4]![6] = '.'
  game.sectors[4]![5] = '.'
  game.sector = [4, 8]
  game.sectors[4]![8] = 'E'
  game.enemies[0]!.x = 8
  game.enemies[0]!.y = 8
  game.sectors[8]![8] = 'K'
  Object.assign(game.galaxy[3]![4]!, { klingons: 0, stars: 1, bases: 0, system: null, holes: 0 })
  Object.assign(game.galaxy[3]![3]!, { klingons: 1, stars: 1, bases: 0, system: null, holes: 0 })
  game.cloaked = true
  assert.match(command(game, 'move 90 0.3', seeded(11)), /arrived/)
  assert.equal(game.enemies.length, 0)
  game.cloaked = true
  assert.match(command(game, 'move 270 0.3', seeded(12)), /arrived/)
  assert.deepEqual(game.quadrant, [3, 3])
  assert.equal(game.enemies.length, 1)
  assert.equal(game.enemies[0]!.power, game.klingonPower)
})

test('travel triggers attacks in the arrival quadrant', () => {
  const game = combatSector()
  assert.match(command(game, 'move 270 0.1', values(0.99, 0, 0.5, 0, 0.99)), /arrived[\s\S]*Klingon attack/)
  assert.deepEqual(game.sector, [4, 4])
  assert.equal(game.enemies[0]!.power, 200)
})

test('travel retaliation precedes the life-support defeat check', () => {
  const game = combatSector()
  game.lifeSupportReserves = 0.01
  game.deviceRepairs.lifeSupport = game.stardate + 1
  const result = command(game, 'move 270 0.1', values(0.99, 0, 0.5, 0, 0.99))
  assert.match(result, /arrived[\s\S]*Klingon attack[\s\S]*life support reserves exhausted/)
  assert.equal(game.lost, 'lifeSupport')
})

test('Klingon maneuvering accounts for the ship movement before the attack', () => {
  const game = combatSector()
  game.sectors[4]![6] = '.'
  game.enemies[0]!.y = 9
  game.sectors[4]![9] = 'K'
  const result = command(game, 'move 270 0.3', values(0, 0.36, 0.5, 0.5, 0, 0.5, 0, 0.99))
  assert.match(result, /arrived[\s\S]*Klingon attack/)
  assert.doesNotMatch(result, /moves to/)
  assert.deepEqual(game.sector, [4, 2])
  assert.deepEqual([game.enemies[0]!.x, game.enemies[0]!.y], [4, 9])
})

test('Klingons can fire on a departing ship before it enters the next quadrant', () => {
  const game = combatSector()
  game.sectors[4]![5] = '.'
  game.sector = [4, 8]
  game.sectors[4]![8] = 'E'
  game.shieldsUp = false
  Object.assign(game.galaxy[3]![4]!, { klingons: 0, stars: 0, bases: 0, system: null, holes: 0 })
  const result = command(game, 'move 90 0.3', values(0.99, 0, 0.5, 0, 0.99))
  assert.match(result, /Hit: 82 units[\s\S]*arrived/)
  assert.deepEqual(game.quadrant, [3, 4])
  assert.deepEqual(game.sector, [4, 1])

  const fatal = combatSector()
  fatal.sectors[4]![5] = '.'
  fatal.sector = [4, 8]
  fatal.sectors[4]![8] = 'E'
  fatal.shieldsUp = false
  fatal.energy = 1
  assert.match(command(fatal, 'move 90 0.3 yes', values(0.99, 0, 0.5, 0)), /destroyed by Klingon attack/)
  assert.deepEqual(fatal.quadrant, [3, 3])
  assert.equal(fatal.lost, 'attack')
})

test('departure clears local distress when the last Klingon escapes during the attack', () => {
  const game = combatSector()
  game.sectors[4]![5] = '.'
  game.sectors[4]![6] = '.'
  game.sector = [4, 8]
  game.sectors[4]![8] = 'E'
  game.sectors[0]![0] = 'K'
  Object.assign(game.enemies[0]!, { x: 0, y: 0 })
  Object.assign(game.galaxy[3]![3]!, { stars: 1, system: 'Rigel III', bases: 1, holes: 0 })
  game.sectors[7]![7] = '#'
  game.sectors[7]![8] = '@'
  addCurrentBase(game)
  game.baseAttacks.push({ quadrant: [3, 3], destroyAt: game.stardate + 1, reported: true })
  game.systemDistresses.push({ quadrant: [3, 3], system: 'Rigel III', nextAt: game.stardate + 1, occupied: true, reported: true })
  Object.assign(game.galaxy[3]![2]!, { klingons: 0, stars: 0, bases: 0, system: null, holes: 0 })
  Object.assign(game.galaxy[3]![4]!, { klingons: 0, stars: 0, bases: 0, system: null, holes: 0 })
  const output = command(game, 'move 90 0.3', values(0.99, 0, 0.5, 0, 0, 0, 0.5, 0.5))
  assert.match(output, /escapes to quadrant 3,2[\s\S]*starbase in quadrant 3,3 nullified[\s\S]*Rigel III in quadrant 3,3 nullified/)
  assert.equal(game.galaxy[3]![3]!.klingons, 0)
  assert.equal(game.baseAttacks.length, 0)
  assert.equal(game.systemDistresses.length, 0)
  assert.deepEqual(game.quadrant, [3, 4])
})

test('departing ships leave their old sector free for Klingon movement', () => {
  const game = combatSector()
  game.sectors[4]![6] = '.'
  game.sectors[4]![4] = 'K'
  game.enemies[0]!.y = 4
  Object.assign(game.galaxy[3]![4]!, { klingons: 0, stars: 0, bases: 0, system: null, holes: 0 })
  const output = command(game, 'move 90 0.6', values(0.99, 0.5, 0.5, 0, 0, 0.35, 0.5, 0.5))
  assert.match(output, /Klingon at 4,4 moves to 4,5/)
  assert.deepEqual(game.quadrant, [3, 4])
})

test('a fatal departure attack retains the ship position in the final map', () => {
  const game = combatSector()
  game.energy = 1
  game.shieldsUp = false
  const output = command(game, 'move 270 0.6 yes', values(0.99, 0.5, 0.5, 0))
  assert.match(output, /destroyed by Klingon attack/)
  assert.deepEqual(game.quadrant, [3, 3])
  assert.deepEqual(game.sector, [4, 5])
  assert.equal(game.sectors[4]![5], 'E')
})

test('barrier defeat preserves a Klingon that enters the previous ship sector', () => {
  const game = combatSector()
  game.quadrant = [0, 3]
  game.sectors[4]![5] = '.'
  game.sectors[4]![6] = '.'
  game.sector = [0, 5]
  game.sectors[0]![5] = 'E'
  game.sectors[1]![5] = 'K'
  Object.assign(game.enemies[0]!, { x: 1, y: 5 })
  game.deviceRepairs.computer = game.stardate + 1
  const output = command(game, 'move 0 0.2 yes', values(0.99, 0.5, 0.5, 0, 0, 0.41, 0.5, 0.5))
  assert.match(output, /Klingon at 1,5 moves to 0,5[\s\S]*destroyed crossing the galactic barrier/)
  assert.equal(game.sectors[0]![5], 'K')
  assert.equal(game.sectors[game.sector[0]]![game.sector[1]], 'E')
})

test('single torpedoes damage and destroy Klingons with shared kill accounting', () => {
  const game = combatSector()
  game.enemies[0]!.power = 800
  assert.match(command(game, 't 90 no', values(0.5, 0.5, 0, 0.99, 0, 0.5, 0, 0.99)), /extensive damage[\s\S]*Klingon attack/)
  assert.equal(game.enemies[0]!.power, 240)
  assert.equal(game.torpedoes, 9)
  assert.match(command(game, 'torpedo 90 n', values(0.5, 0.5, 0)), /destroyed/)
  assert.equal(game.torpedoes, 8)
  assert.equal(game.sectors[4]![6], '.')
  assert.equal(game.enemies.length, 0)
  assert.equal(game.klingons, 1)
  assert.equal(game.galaxy[3]![3]!.scanned, 1)
  assert.equal(game.timeLeft, 16)
})

test('torpedoes miss or disappear into black holes, and are not expended while docked', () => {
  const game = openSector()
  assert.match(command(game, 't 90', values(0.5, 0.5)), /missed/)
  assert.equal(game.torpedoes, 9)
  game.sectors[4]![7] = ' '
  assert.match(command(game, 'torpedo 90 no', values(0.5, 0.5)), /black hole/)
  assert.equal(game.sectors[4]![7], ' ')
  assert.equal(game.torpedoes, 8)
  game.docked = true
  assert.match(command(game, 't 270 no', values(0.5, 0.5)), /missed/)
  assert.equal(game.torpedoes, 8)
})

test('raised shields increase the random torpedo course deviation', () => {
  const game = combatSector()
  game.sectors[4]![6] = '.'
  game.sectors[4]![9] = 'K'
  game.enemies[0]!.y = 9
  const shieldsDown = structuredClone(game)
  shieldsDown.shieldsUp = false
  assert.match(command(game, 't 90 no', values(0.75, 0.5, 0.99, 0, 0.5, 0, 0.99)), /missed/)
  assert.equal(game.enemies.length, 1)
  assert.match(command(shieldsDown, 't 90 no', values(0.75, 0.5, 0)), /destroyed/)
  assert.equal(shieldsDown.enemies.length, 0)
})

test('torpedoes reject malformed input without changing game state', () => {
  const game = openSector()
  const before = structuredClone(game)
  assert.match(command(game, 't 90 yes'), /Usage/)
  assert.match(command(game, 't 361 no'), /course.*integer/)
  assert.deepEqual(game, before)
  game.torpedoes = 0
  assert.match(command(game, 't 90 no'), /expended/)
})

test('tube-damaging misfires fire the affected torpedo and stop a burst', () => {
  const game = openSector()
  game.shieldsUp = false
  const result = command(game, 't 90 5', values(0.99, 0.99, 0.5, 0, 0.5))
  assert.match(result, /Torpedo 1:[\s\S]*misfire[\s\S]*tubes damaged[\s\S]*track[\s\S]*Burst stopped/)
  assert.doesNotMatch(result, /Torpedo 2:/)
  assert.equal(game.torpedoes, 9)
  assert.ok(Math.abs(game.torpedoRepairAt! - game.stardate - 3.8) < 1e-9)
  assert.match(command(game, 'damages'), /3\.80 stardates in flight, 1\.90 docked/)
  const before = structuredClone(game)
  assert.match(command(game, 't 90', values()), /tubes are damaged/)
  assert.deepEqual(game, before)

  assert.match(command(game, 'rest 1'), /Rested/)
  assert.match(command(game, 'da'), /2\.80 stardates in flight, 1\.40 docked/)
  assert.match(command(game, 'rest 2.81'), /torpedo tube repairs complete/)
  assert.equal(game.torpedoRepairAt, null)
  assert.match(command(game, 't 90', values(0.5, 0.5)), /track/)
})

test('tube repairs reschedule on docking and undocking and complete on timed actions', () => {
  const game = openSector()
  game.shieldsUp = false
  game.sectors[4]![6] = '#'
  assert.match(command(game, 't 0', values(0.99, 0.99, 0.5, 0, 0.5)), /tubes damaged/)
  assert.match(command(game, 'dock'), /docked/)
  assert.match(command(game, 'damages'), /3\.80 stardates in flight, 1\.90 docked/)
  command(game, 'rest 0.5')
  assert.match(command(game, 'damages'), /2\.80 stardates in flight, 1\.40 docked/)
  command(game, 'undock')
  assert.match(command(game, 'damages'), /2\.80 stardates in flight, 1\.40 docked/)
  const remaining = game.torpedoRepairAt! - game.stardate
  assert.doesNotMatch(command(game, `rest ${remaining}`), /repairs complete/)
  assert.notEqual(game.torpedoRepairAt, null)
  assert.match(command(game, 'visual 0'), /repairs complete/)
  assert.equal(game.torpedoRepairAt, null)
  assert.match(command(game, 'damages'), /All tracked devices functional/)
})

test('tracked device repairs reschedule at bases and complete on timed actions', () => {
  const game = openSector()
  addCurrentBase(game)
  game.sectors[4]![6] = '#'
  game.deviceRepairs.phasers = game.stardate + 2
  assert.match(command(game, 'dock'), /docked/)
  assert.match(command(game, 'damages'), /Phasers; repair time 2\.00 stardates in flight, 1\.00 docked/)
  command(game, 'rest 0.5')
  command(game, 'undock')
  assert.match(command(game, 'damages'), /Phasers; repair time 1\.00 stardates in flight, 0\.50 docked/)
  assert.match(command(game, 'rest 1.1'), /Phasers repairs complete/)
  assert.equal(game.deviceRepairs.phasers, null)
})

test('docked long scans use starbase scanners without repairing the ship', () => {
  const game = openSector()
  game.deviceRepairs.longScan = game.stardate + 1
  const before = structuredClone(game.galaxy)
  assert.match(command(game, 'lrscan'), /damaged/)
  assert.deepEqual(game.galaxy, before)
  game.docked = true
  assert.match(command(game, 'lrscan'), /Using starbase long-range scanners\.[\s\S]*Long range scan/)
  assert.notDeepEqual(game.galaxy, before)
  assert.notEqual(game.deviceRepairs.longScan, null)
  game.docked = false
  assert.match(command(game, 'lrscan'), /damaged/)
})

test('docked short scans and trajectories can use starbase scanners', () => {
  const game = combatSector()
  game.deviceRepairs.shortScan = game.stardate + 1
  assert.match(command(game, 'srscan no'), /damaged/)
  assert.match(command(game, 'computer trajectory'), /damaged/)
  game.docked = true
  assert.match(command(game, 'srscan no'), /Using starbase short-range scanners\.[\s\S]*Short range sensor scan/)
  assert.equal(game.showScanStatus, false)
  assert.match(command(game, 'computer trajectory'), /Using starbase short-range scanners\.[\s\S]*Klingon at/)
  assert.notEqual(game.deviceRepairs.shortScan, null)
})

test('docked ships can fire with damaged tubes using the starbase', () => {
  const game = openSector()
  game.torpedoRepairAt = game.stardate + 1
  assert.match(command(game, 'torpedo 90'), /damaged/)
  game.docked = true
  const supplies = game.torpedoes
  assert.match(command(game, 'torpedo 90 5', values(0.5, 0.5)), /Using starbase torpedo tubes\.[\s\S]*Torpedo 1:[\s\S]*Burst stopped: torpedo tubes damaged/)
  assert.equal(game.torpedoes, supplies)
  const repair = game.torpedoRepairAt
  assert.match(command(game, 'torpedo 90', values(0.99, 0.99, 0.9, 0.5, 0.5)), /tubes damaged/i)
  assert.ok(game.torpedoRepairAt! > repair!)
})

test('damaged scanners, phasers, and impulse engines reject use until repaired', () => {
  const game = combatSector()
  game.shieldsUp = false
  for (const device of ['shortScan', 'longScan', 'phasers', 'impulse'] as const) {
    game.deviceRepairs[device] = game.stardate + 0.1
  }
  const before = structuredClone(game)
  for (const input of ['srscan no', 'lrscan', 'computer trajectory', 'phasers automatic 100', 'impulse 90 0.1']) {
    assert.match(command(game, input), /damaged/, input)
    assert.deepEqual(game, before, input)
  }
  assert.match(command(game, 'rest 0.11', values(0.99, 0, 0.5, 0, 0.99)), /Short-range scanners repairs complete/)
  assert.match(command(game, 'srscan'), /Short range sensor scan/)
  assert.match(command(game, 'lrscan'), /Long range scan/)
  assert.match(command(game, 'phasers automatic 100', seeded(123)), /Phasers fired/)
  assert.doesNotMatch(command(game, 'impulse 270 0.1', seeded(56)), /damaged/)
})

test('damaged bridge devices reject their commands until repaired', () => {
  const game = combatSector()
  for (const device of ['shields', 'cloak', 'computer', 'radio'] as const) {
    game.deviceRepairs[device] = game.stardate + 0.1
  }
  const before = structuredClone(game)
  for (const input of ['shield down', 'cloak up', 'computer chart', 'computer score', 'destruct yes', 'capture', 'help']) {
    assert.match(command(game, input), /damaged/, input)
    assert.deepEqual(game, before, input)
  }
  assert.match(command(game, 'status'), /Shields damaged/)
  command(game, 'rest 0.11', values(0.99, 0, 0.5, 0, 0.99))
  assert.match(command(game, 'shield down', values(0.99, 0.5, 0, 0.5, 0, 0.99)), /lowered/)
  assert.match(command(game, 'computer chart'), /Computer record/)
  assert.match(command(game, 'capture', values(0.99, 0.99, 0, 0.5, 0, 0.99)), /refuses/)
  assert.match(command(game, 'cloak up'), /raised/)
})

test('final scores remain available with a damaged computer', () => {
  for (const ending of ['won', 'lost', 'terminated'] as const) {
    const game = openSector()
    game.deviceRepairs.computer = game.stardate + 1
    if (ending === 'lost') game.lost = 'time'
    else game[ending] = true
    const before = structuredClone(game)
    assert.match(command(game, 'computer score'), /TOTAL:/, ending)
    assert.doesNotMatch(command(game, 'computer score; chart'), /Computer record|Computer is damaged|Mission terminated/, ending)
    assert.deepEqual(game, before, ending)
  }
})

test('ended computer commands report the mission outcome before device damage', () => {
  for (const [ending, expected] of [['won', /Mission complete/], ['lost', /Mission failed/], ['terminated', /Mission terminated/]] as const) {
    const game = openSector()
    game.deviceRepairs.computer = game.stardate + 1
    if (ending === 'lost') game.lost = 'time'
    else game[ending] = true
    const before = structuredClone(game)
    assert.match(command(game, 'computer chart'), expected)
    assert.deepEqual(game, before)
  }
})

test('ended missions allow read-only status and damage reports', () => {
  for (const ending of ['won', 'lost', 'terminated'] as const) {
    const game = openSector()
    game.deviceRepairs.computer = game.stardate + 1
    if (ending === 'lost') game.lost = 'time'
    else game[ending] = true
    const before = structuredClone(game)
    assert.match(command(game, 'st'), /Stardate.*Condition/, ending)
    assert.match(command(game, 'da'), /Damage control report:.*Computer/i, ending)
    assert.match(command(game, 'status extra'), /Usage: status/, ending)
    assert.match(command(game, 'damages extra'), /Usage: damages/, ending)
    assert.deepEqual(game, before, ending)
  }
})

test('damaged life support consumes reserves and fails only below zero', () => {
  const game = openSector()
  game.lifeSupportReserves = 1
  game.deviceRepairs.lifeSupport = game.stardate + 3
  assert.match(command(game, 'rest 1'), /Rested/)
  assert.equal(game.lifeSupportReserves, 0)
  assert.match(command(game, 'rest 0.1'), /life support reserves exhausted/)
  assert.equal(game.lost, 'lifeSupport')
  assert.match(command(game, 'computer score'), /Penalty for getting killed: -500/)
})

test('repairing life support or docking replenishes reserves', () => {
  const repaired = openSector()
  repaired.lifeSupportReserves = 0.5
  repaired.deviceRepairs.lifeSupport = repaired.stardate + 0.1
  assert.match(command(repaired, 'rest 0.2'), /Life support repairs complete/)
  assert.equal(repaired.lifeSupportReserves, 10)
  const docked = openSector()
  addCurrentBase(docked)
  docked.sectors[4]![6] = '#'
  docked.lifeSupportReserves = 0.5
  docked.deviceRepairs.lifeSupport = docked.stardate + 3
  command(docked, 'dock')
  assert.equal(docked.lifeSupportReserves, 10)
  command(docked, 'rest 1')
  assert.equal(docked.lifeSupportReserves, 10)
})

test('damaged navigation drifts and flight repairs require starbase calibration', () => {
  const game = openSector()
  game.deviceRepairs.navigation = game.stardate + 0.01
  assert.match(command(game, 'move 90 0.3', values(0.99)), /Navigation requires recalibration/)
  assert.deepEqual(game.sector, [5, 8])
  assert.equal(game.navigationUncalibrated, true)
  const calibrated = structuredClone(game)
  calibrated.navigationUncalibrated = false
  command(game, 'move 270 0.2', values(0.99))
  command(calibrated, 'move 270 0.2', values())
  assert.notDeepEqual(game.sector, calibrated.sector)

  const docked = openSector()
  addCurrentBase(docked)
  docked.sectors[4]![6] = '#'
  docked.navigationUncalibrated = true
  docked.deviceRepairs.navigation = docked.stardate + 1
  command(docked, 'dock')
  assert.equal(docked.navigationUncalibrated, false)
  assert.doesNotMatch(command(docked, 'rest 0.6'), /requires recalibration/)
  assert.equal(docked.deviceRepairs.navigation, null)
  assert.equal(docked.navigationUncalibrated, false)
})

test('tube repairs complete during warp travel', () => {
  const game = openSector()
  game.torpedoRepairAt = game.stardate + 0.05
  assert.match(command(game, 'move 90 0.3'), /arrived[\s\S]*repairs complete/)
  assert.equal(game.torpedoRepairAt, null)
  assert.deepEqual(game.sector, [4, 8])
})

test('damaging misfire and base destruction reschedule repair when forced to undock', () => {
  const game = openSector()
  addCurrentBase(game)
  game.sectors[3]![6] = '#'
  command(game, 'dock')
  const output = command(game, 't 0', values(0.99, 0.99, 0.5, 0, 0))
  assert.match(output, /tubes damaged[\s\S]*Starbase at 3,6 destroyed/)
  assert.equal(game.docked, false)
  assert.equal(game.torpedoes, 10)
  assert.ok(Math.abs(game.torpedoRepairAt! - game.stardate - 3.8) < 1e-9)
})

test('tube repair events honor time defeat and supernova collisions', () => {
  const beforeDeadline = openSector()
  beforeDeadline.torpedoRepairAt = beforeDeadline.stardate + 0.5
  beforeDeadline.timeLeft = 1
  assert.match(command(beforeDeadline, 'rest 1.5 yes'), /repairs complete[\s\S]*ran out of time/)
  assert.equal(beforeDeadline.torpedoRepairAt, null)

  const atDeadline = openSector()
  atDeadline.torpedoRepairAt = atDeadline.stardate + 1
  atDeadline.timeLeft = 1
  assert.doesNotMatch(command(atDeadline, 'rest 1.5 yes'), /repairs complete/)
  assert.notEqual(atDeadline.torpedoRepairAt, null)

  const collision = openSector()
  collision.shieldsUp = false
  Object.assign(collision.galaxy[3]![3]!, { stars: 1, system: null, klingons: 0, bases: 0, holes: 0 })
  Object.assign(collision.galaxy[3]![4]!, { stars: 0, system: null, klingons: 0, bases: 0, holes: 0 })
  collision.sectors[6]![7] = '*'
  const result = command(collision, 't 90', values(0.99, 0.99, 0.5, 0, 0.5, 0.15, 0, 0.5, 0.25, 0.99))
  assert.match(result, /tubes damaged[\s\S]*Supernova[\s\S]*emergency override/)
  assert.notEqual(collision.torpedoRepairAt, null)
  assert.equal(collision.torpedoes, 9)
})

test('non-damaging torpedo misfires amplify positive and negative course deviations', () => {
  for (const [randoms, targetX] of [
    [[0.99, 0.99, 0, 0.5], 6],
    [[0.025, 0.025, 0, 0.5], 2],
  ] as const) {
    const game = openSector()
    game.shieldsUp = false
    game.sectors[targetX]![7] = ' '
    const output = command(game, 't 90', values(...randoms))
    assert.match(output, /Photon tubes misfire[\s\S]*black hole/)
    assert.equal(game.torpedoes, 9)
  }
})

test('a star can fail to nova after a torpedo impact', () => {
  const game = openSector()
  game.sectors[4]![7] = '*'
  const q = structuredClone(game.galaxy[3]![3]!)
  assert.match(command(game, 't 90', values(0.5, 0.5, 0.149)), /Star at 4,7 failed to nova/)
  assert.equal(game.torpedoes, 9)
  assert.equal(game.sectors[4]![7], '*')
  assert.deepEqual(game.galaxy[3]![3], q)
})

test('isolated stars can go nova, sometimes leaving a black hole', () => {
  for (const [roll, cell, holes] of [[0, ' ', 1], [0.25, '.', 0]] as const) {
    const game = openSector()
    game.klingons = 2
    const q = game.galaxy[3]![3]!
    Object.assign(q, { stars: 3, holes: 0, scanned: 103 })
    game.sectors[4]![7] = '*'
    assert.match(command(game, 't 90', values(0.5, 0.5, 0.15, 0.05, roll)), /went nova/)
    assert.equal(game.sectors[4]![7], cell)
    assert.equal(q.stars, 2)
    assert.equal(q.holes, holes)
    assert.equal(q.scanned, 103)
    assert.equal(game.torpedoes, 9)
    assert.match(command(game, 'computer score'), /1 stars destroyed: -5/)
  }
})

test('adjacent nova hits the Enterprise and shields absorb damage first', () => {
  for (const shieldsUp of [true, false]) {
    const game = openSector()
    game.shieldsUp = shieldsUp
    game.sectors[4]![6] = '*'
    assert.match(command(game, 't 90', values(0.5, 0.5, 0.5, 0.5, 0.5)), /Enterprise hit by nova/)
    assert.equal(game.energy, shieldsUp ? 4500 : 3000)
    assert.equal(game.shields, shieldsUp ? 0 : 1500)
    assert.equal(game.lost, null)
  }
})

test('a lethal nova ends a torpedo burst and applies the killed penalty', () => {
  const game = openSector()
  game.energy = 500
  game.sectors[4]![6] = '*'
  const output = command(game, 't 90 5', values(0.5, 0.5, 0.5, 0.5, 0.5))
  assert.match(output, /Mission failed: destroyed by a nova/)
  assert.match(output, /Penalty for getting killed: -500/)
  assert.doesNotMatch(output, /Torpedo 2:/)
  assert.equal(game.torpedoes, 9)
  assert.equal(game.lost, 'nova')
})

test('novas destroy adjacent Klingons and update mission accounting', () => {
  const game = openSector()
  game.sectors[4]![7] = '*'
  game.sectors[3]![7] = 'K'
  game.enemies = [{ x: 3, y: 7, power: 5000 }]
  game.klingons = 2
  const q = game.galaxy[3]![3]!
  Object.assign(q, { klingons: 1, stars: 2, bases: 0, scanned: 102 })
  const output = command(game, 't 90', values(0.5, 0.5, 0.5, 0.5, 0.5))
  assert.match(output, /went nova[\s\S]*Klingon at 3,7 destroyed/)
  assert.equal(game.klingons, 1)
  assert.equal(q.klingons, 0)
  assert.equal(q.scanned, 2)
  assert.equal(game.enemies.length, 0)
  assert.equal(game.timeLeft, 16)
})

test('nova effects stop on victory or defeat in sector order', () => {
  for (const [enemyX, expected] of [[3, 'win'], [5, 'loss']] as const) {
    const game = openSector()
    game.energy = 500
    game.sectors[4]![6] = '*'
    game.sectors[enemyX]![6] = 'K'
    game.enemies = [{ x: enemyX, y: 6, power: 250 }]
    game.klingons = 1
    game.galaxy[3]![3]!.klingons = 1
    const output = command(game, 't 90', values(0.5, 0.5, 0.5, 0.5, 0.5))
    assert.equal(game.won, expected === 'win')
    assert.equal(game.lost, expected === 'loss' ? 'nova' : null)
    if (expected === 'win') {
      assert.match(output, /Mission accomplished/)
      assert.equal(game.energy, 500)
    } else {
      assert.match(output, /destroyed by a nova/)
      assert.equal(game.klingons, 1)
    }
  }
})

test('novas destroy adjacent bases and inhabited systems with score penalties', () => {
  const game = openSector()
  game.klingons = 2
  const q = game.galaxy[3]![3]!
  Object.assign(q, { klingons: 0, stars: 2, bases: 1, system: 'Rigel III', scanned: 12 })
  addCurrentBase(game)
  game.sectors[4]![7] = '*'
  game.sectors[3]![7] = '@'
  game.sectors[3]![8] = '#'
  const result = command(game, 't 90', values(0.5, 0.5, 0.5, 0.5, 0.5))
  assert.match(result, /Rigel III at 3,7 destroyed[\s\S]*Starbase at 3,8 destroyed/)
  assert.equal(q.stars, 0)
  assert.equal(q.bases, 0)
  assert.equal(q.system, null)
  assert.equal(q.scanned, 2)
  assert.equal(game.sectors[3]![7], '.')
  assert.equal(game.sectors[3]![8], '.')
  const score = command(game, 'computer score')
  assert.match(score, /1 starbases destroyed: -100/)
  assert.match(score, /1 stars destroyed: -5/)
  assert.match(score, /1 inhabited starsystems destroyed: -150/)
  assert.match(score, /TOTAL: -1055/)
})

test('novas can trigger neighboring stars in sector order', () => {
  const game = openSector()
  const q = game.galaxy[3]![3]!
  Object.assign(q, { stars: 2, system: null, holes: 0 })
  game.sectors[4]![7] = '*'
  game.sectors[3]![7] = '*'
  const result = command(game, 't 90', values(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5))
  assert.match(result, /Star at 4,7 went nova[\s\S]*Star at 3,7 went nova/)
  assert.equal(q.stars, 0)
  assert.equal(game.starsDestroyed, 2)
  assert.equal(game.sectors[3]![7], '.')
  assert.equal(game.sectors[4]![7], '.')
})

test('a supernova in a nova chain triggers emergency escape', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![3]!, { stars: 2, system: null, klingons: 0, bases: 0, holes: 0 })
  Object.assign(game.galaxy[3]![4]!, { stars: 0, system: null, klingons: 0, bases: 0, holes: 0 })
  game.sectors[4]![7] = '*'
  game.sectors[3]![7] = '*'
  const result = command(game, 't 90', values(0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0, 0.5, 0.25, 0.99))
  assert.match(result, /went nova[\s\S]*Supernova[\s\S]*emergency override[\s\S]*arrived/)
  assert.deepEqual(game.quadrant, [3, 4])
  assert.equal(game.galaxy[3]![3]!.stars, -1)
  assert.equal(game.torpedoes, 9)
})

test('torpedo emergency escape honors an optional entry-shield request', () => {
  for (const option of ['', ' raise']) {
    const game = openSector()
    game.shieldsUp = false
    Object.assign(game.galaxy[3]![3]!, { stars: 2, system: null, klingons: 0, bases: 0, holes: 0 })
    Object.assign(game.galaxy[3]![4]!, { stars: 0, system: null, klingons: 1, bases: 0, holes: 0 })
    game.klingons = 1
    game.sectors[4]![7] = '*'
    game.sectors[3]![7] = '*'
    const initial = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0, 0.5, 0.25, 0.99]
    const fallback = seeded(91)
    const result = command(game, `t 90${option}`, () => initial.shift() ?? fallback())
    assert.match(result, /Supernova[\s\S]*emergency override[\s\S]*Condition RED/)
    assert.equal(game.shieldsUp, !!option)
    if (option) assert.match(result, /Shields raised on quadrant entry/)
    else assert.doesNotMatch(result, /Shields raised on quadrant entry/)
  }
})

test('an adjacent supernova immediately destroys the ship before clearing the quadrant', () => {
  const game = openSector()
  game.sectors[4]![6] = '*'
  const q = structuredClone(game.galaxy[3]![3]!)
  const result = command(game, 't 90 5', values(0.5, 0.5, 0.5, 0))
  assert.match(result, /Supernova at 4,6[\s\S]*destroyed by a supernova/)
  assert.match(result, /Penalty for getting killed: -500/)
  assert.doesNotMatch(result, /Torpedo 2:/)
  assert.equal(game.torpedoes, 9)
  assert.equal(game.lost, 'supernova')
  assert.equal(game.sectors[4]![6], '*')
  assert.deepEqual(game.galaxy[3]![3], q)
})

test('a distant supernova can win by destroying the last Klingons', () => {
  const game = openSector()
  const q = game.galaxy[3]![3]!
  Object.assign(q, { klingons: 2, stars: 2, bases: 1, system: 'Rigel III', holes: 1, scanned: 212 })
  addCurrentBase(game)
  game.klingons = 2
  game.enemies = [{ x: 2, y: 1, power: 250 }, { x: 7, y: 1, power: 250 }]
  game.sectors[2]![1] = 'K'
  game.sectors[7]![1] = 'K'
  game.sectors[4]![7] = '*'
  game.sectors[8]![8] = '@'
  game.sectors[8]![7] = '#'
  game.sectors[9]![9] = ' '
  const result = command(game, 't 90 5', values(0.5, 0.5, 0.5, 0))
  assert.match(result, /Supernova at 4,7[\s\S]*Mission accomplished/)
  assert.match(result, /2 Klingons killed/)
  assert.match(result, /2 stars destroyed: -10/)
  assert.match(result, /Promoted from novice to fair/)
  assert.doesNotMatch(result, /starbases destroyed|inhabited starsystems destroyed|Torpedo 2:/)
  assert.equal(game.torpedoes, 9)
  assert.equal(game.won, true)
  assert.equal(game.klingons, 0)
  assert.equal(game.klingonsKilled, 2)
  assert.deepEqual(q, { klingons: 0, stars: -1, bases: 0, system: null, holes: 0, scanned: 1000 })
  assert.equal(game.enemies.length, 0)
  assert.equal(game.sectors.flat().filter(cell => cell !== '.').join(''), 'E')
  shortScan(game)
  assert.equal(q.scanned, 1000)
})

test('a distant supernova counts local kills and escapes while remote Klingons remain', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![3]!, { stars: 1, system: null, klingons: 1, bases: 0, holes: 0 })
  Object.assign(game.galaxy[3]![4]!, { stars: 0, system: null, klingons: 0, bases: 0, holes: 0 })
  game.klingons = 2
  game.enemies = [{ x: 2, y: 1, power: 250 }]
  game.sectors[2]![1] = 'K'
  game.sectors[4]![7] = '*'
  game.baseAttacks.push({ quadrant: [3, 3], destroyAt: game.stardate + 1, reported: true })
  const result = command(game, 't 90', values(0.5, 0.5, 0.5, 0, 0.5, 0.25, 0.99))
  assert.match(result, /Supernova[\s\S]*Distress call[\s\S]*nullified[\s\S]*emergency override[\s\S]*arrived/)
  assert.deepEqual(game.baseAttacks, [])
  assert.equal(game.klingons, 1)
  assert.equal(game.klingonsKilled, 1)
  assert.ok(game.timeLeft > 15)
  assert.deepEqual(game.quadrant, [3, 4])
  assert.equal(game.galaxy[3]![3]!.stars, -1)
})

test('emergency escape triggers immediate destination attacks without advancing time again', () => {
  const game = openSector()
  Object.assign(game.galaxy[3]![3]!, { stars: 1, system: null, klingons: 1, bases: 0, holes: 0 })
  Object.assign(game.galaxy[3]![4]!, { stars: 0, system: null, klingons: 1, bases: 0, holes: 0 })
  game.klingons = 2
  game.enemies = [{ x: 2, y: 1, power: 250 }]
  game.sectors[2]![1] = 'K'
  game.sectors[4]![7] = '*'
  const date = game.stardate
  const output = command(game, 't 90', values(0.5, 0.5, 0.5, 0, 0.5, 0.25, 0.99, 0, 0, 0.99, 0, 0.5, 0, 0.99))
  assert.match(output, /emergency override[\s\S]*arrived[\s\S]*Klingon attack/)
  assert.equal(game.stardate, date)
  assert.equal(game.enemies[0]!.power, 200)
})

test('nova destruction of a docked base undocks before hitting the ship', () => {
  const game = openSector()
  addCurrentBase(game)
  game.sectors[3]![6] = '#'
  game.sectors[4]![6] = '*'
  command(game, 'dock')
  const result = command(game, 't 90', values(0.5, 0.5, 0.5, 0.5, 0.5))
  assert.match(result, /Starbase at 3,6 destroyed[\s\S]*Enterprise hit by nova/)
  assert.equal(game.docked, false)
  assert.equal(game.torpedoes, 10)
  assert.equal(game.energy, 3000)
})

test('a non-damaging burst misfire does not prevent subsequent shots', () => {
  const game = openSector()
  game.shieldsUp = false
  const output = command(game, 't 90 5', values(0.99, 0.99, 0, 0.5, 0.5, 0.5, 0.5, 0.5))
  assert.match(output, /Torpedo 1:[\s\S]*misfire[\s\S]*Torpedo 2:[\s\S]*Torpedo 3:/)
  assert.equal(game.torpedoes, 7)
})

test('shield and docked effects apply after non-damaging misfire deviation', () => {
  for (const docked of [false, true]) {
    const game = openSector()
    game.docked = docked
    game.shieldsUp = !docked
    game.sectors[6]![5] = ' '
    assert.match(command(game, 't 90', values(0.99, 0.99, 0, 0.5)), /misfire[\s\S]*black hole/)
    assert.equal(game.torpedoes, docked ? 10 : 9)
  }
})

test('torpedoes destroy inhabited systems and record the score penalty', () => {
  const game = openSector()
  game.klingons = 2
  const q = game.galaxy[3]![3]!
  Object.assign(q, { stars: 3, system: 'Talos IV', scanned: 103 })
  game.sectors[4]![7] = '@'
  assert.match(command(game, 't 90', values(0.5, 0.5)), /Inhabited starsystem Talos IV at 4,7 destroyed/)
  assert.equal(game.torpedoes, 9)
  assert.equal(game.sectors[4]![7], '.')
  assert.equal(q.system, null)
  assert.equal(q.stars, 2)
  assert.equal(q.scanned, 103)
  const score = command(game, 'computer score')
  assert.match(score, /1 inhabited starsystems destroyed: -150/)
  assert.match(score, /TOTAL: -950/)
  command(game, 'srscan')
  assert.equal(q.scanned, q.klingons * 100 + q.bases * 10 + 2)
})

test('destroying a docked starbase undocks and later burst shots use ammunition', () => {
  const game = openSector()
  game.klingons = 2
  const q = game.galaxy[3]![3]!
  Object.assign(q, { bases: 1, scanned: 111 })
  addCurrentBase(game)
  game.sectors[4]![6] = '#'
  assert.match(command(game, 'dock'), /docked/)
  const output = command(game, 't 90 5', values(0.5, 0.5, 0.5, 0.5, 0.5, 0.5))
  assert.match(output, /Torpedo 1:[\s\S]*Starbase at 4,6 destroyed[\s\S]*Torpedo 3:/)
  assert.equal(game.docked, false)
  assert.equal(game.sectors[4]![6], '.')
  assert.equal(q.bases, 0)
  assert.equal(q.scanned, 101)
  assert.equal(game.torpedoes, 8)
  assert.match(command(game, 'dock'), /not adjacent/)
  const score = command(game, 'computer score')
  assert.match(score, /1 starbases destroyed: -100/)
  assert.match(score, /TOTAL: -900/)
})

test('destroying a known but unscanned starbase removes it from the chart', () => {
  const game = openSector()
  const q = game.galaxy[3]![3]!
  Object.assign(q, { bases: 1, scanned: 1001 })
  addCurrentBase(game)
  game.sectors[4]![7] = '#'
  assert.match(command(game, 't 90', values(0.5, 0.5)), /Starbase at 4,7 destroyed/)
  assert.equal(q.scanned, null)
  game.quadrant = [3, 4]
  assert.equal(chartCell(game, 3, 3), '...')
})

test('a damaged radio leaves the starbase chart unchanged after destruction', () => {
  const game = openSector()
  addCurrentBase(game)
  game.galaxy[3]![3]!.scanned = 1001
  game.sectors[4]![6] = '#'
  game.deviceRepairs.radio = game.stardate + 2
  assert.match(command(game, 'torpedo 90', values(0.5, 0.5)), /Starbase.*destroyed/)
  assert.equal(game.galaxy[3]![3]!.bases, 0)
  assert.equal(game.galaxy[3]![3]!.scanned, 1001)
})

test('torpedo bursts fire three independently deviated shots and stop on victory', () => {
  const game = combatSector()
  game.shieldsUp = false
  game.enemies[0]!.power = 1600
  const output = command(game, 'torpedo 90 yes 5', values(0.5, 0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, 0.99, 0, 0.5, 0, 0.99, 0.34, 0.5, 0.5))
  assert.match(output, /Torpedo 1:[\s\S]*Torpedo 2:[\s\S]*Torpedo 3:[\s\S]*Klingon attack/)
  assert.equal(game.torpedoes, 7)
  assert.equal(game.enemies[0]!.power, 80)

  const final = combatSector()
  final.klingons = 1
  assert.match(command(final, 't 90 5', values(0.5, 0.5, 0)), /Mission accomplished/)
  assert.equal(final.torpedoes, 9)
  assert.equal(final.won, true)
})

test('burst courses fan out around the requested bearing', () => {
  const game = openSector()
  game.shieldsUp = false
  for (const x of [3, 4, 5]) game.sectors[x]![7] = ' '
  const output = command(game, 't 90 15', values(0.5, 0.5, 0.5, 0.5, 0.5, 0.5))
  assert.equal((output.match(/black hole/g) ?? []).length, 3)
  assert.equal(game.torpedoes, 7)
  const north = openSector()
  assert.match(command(north, 't 0 15', values(0.5, 0.5, 0.5, 0.5, 0.5, 0.5)), /Torpedo 3:/)
  assert.equal(north.torpedoes, 7)
})

test('a supernova stops a torpedo burst before emergency escape', () => {
  const collision = openSector()
  collision.shieldsUp = false
  Object.assign(collision.galaxy[3]![3]!, { stars: 1, system: null, klingons: 0, bases: 0, holes: 0 })
  Object.assign(collision.galaxy[3]![4]!, { stars: 0, system: null, klingons: 0, bases: 0, holes: 0 })
  collision.sectors[4]![7] = '*'
  const result = command(collision, 't 90 15', values(0.5, 0.5, 0.5, 0.5, 0.15, 0, 0.5, 0.25, 0.99))
  assert.match(result, /Torpedo 2:[\s\S]*Supernova[\s\S]*Burst stopped[\s\S]*emergency override/)
  assert.doesNotMatch(result, /Torpedo 3:/)
  assert.equal(collision.torpedoes, 8)
  assert.equal(collision.galaxy[3]![3]!.stars, -1)
})

test('bursts validate angle and fall back to a single shot when ammunition is low', () => {
  const game = openSector()
  for (const input of ['t 90 0', 't 90 16', 't 90 1.5', 't 90 yes nope', 't 90 no 5']) {
    const before = structuredClone(game)
    assert.match(command(game, input), /Usage|burst angle/, input)
    assert.deepEqual(game, before)
  }
  game.torpedoes = 2
  assert.match(command(game, 't 90 5', values(0.5, 0.5)), /No-burst mode selected[\s\S]*missed/)
  assert.equal(game.torpedoes, 1)
  game.docked = true
  assert.match(command(game, 't 90 5', values(0.5, 0.5)), /No-burst mode selected/)
  assert.equal(game.torpedoes, 1)
  game.torpedoes = 3
  assert.match(command(game, 't 90 5', values(0.5, 0.5, 0.5, 0.5, 0.5, 0.5)), /Torpedo 3:/)
  assert.equal(game.torpedoes, 3)
})

test('destroying the last Klingon with a torpedo ends the mission', () => {
  const game = combatSector()
  game.klingons = 1
  assert.match(command(game, 't 90 no', values(0.5, 0.5, 0)), /Mission accomplished/)
  assert.equal(game.won, true)
  assert.equal(game.klingons, 0)
  assert.equal(game.torpedoes, 9)
  assert.match(command(game, 't 90 no'), /Mission complete/)
})

test('invalid mission settings and random values are rejected', () => {
  assert.throws(() => newGame('bad' as Length, 'novice'), RangeError)
  assert.throws(() => newGame('short', 'novice', () => 1), RangeError)
})
