import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { chartCell, command, newGame, startSeededMission } from '../src/game.ts'
import { deleteSavedMission, hasSavedMission, loadMission, parseMission, saveMission, SaveError, serializeMission } from '../src/save.ts'

class MemoryStorage implements Storage {
  private values = new Map<string, string>()
  get length() { return this.values.size }
  clear() { this.values.clear() }
  getItem(key: string) { return this.values.get(key) ?? null }
  key(index: number) { return [...this.values.keys()][index] ?? null }
  removeItem(key: string) { this.values.delete(key) }
  setItem(key: string, value: string) { this.values.set(key, value) }
}

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

test('a saved mission round-trips and remains playable', () => {
  const storage = new MemoryStorage()
  const game = newGame('short', 'novice', seeded(7))
  command(game, 'rest 0.1')
  assert.equal(hasSavedMission(storage), false)
  saveMission(storage, game)
  assert.equal(hasSavedMission(storage), true)
  const loaded = loadMission(storage)
  assert.deepEqual(loaded, game)
  assert.notEqual(loaded, game)
  assert.match(command(loaded, 'rest 0.1'), /Rested/)
  assert.ok(loaded.stardate > game.stardate)
})

test('large captive counts remain exact in saved mission scores', () => {
  const game = newGame('short', 'novice', seeded(7))
  const baseScore = BigInt(/TOTAL: (-?\d+)/.exec(command(game, 'computer score'))![1]!)
  for (const captives of [715827882, 715827883, Number.MAX_SAFE_INTEGER]) {
    game.captivesDelivered = captives
    const restored = parseMission(serializeMission(game))
    const score = command(restored, 'computer score')
    assert.match(score, new RegExp(`${captives} Klingons captured: ${3n * BigInt(captives)}\\n`))
    assert.match(score, new RegExp(`TOTAL: ${baseScore + 3n * BigInt(captives)}$`))
  }
})

test('a galactic barrier defeat after departure remains saveable', () => {
  const game = startSeededMission('short', 'novice', 9).game
  assert.equal(game.quadrant[0], 0)
  assert.equal(game.sector[0], 0)
  game.deviceRepairs.computer = game.stardate + 10
  assert.match(command(game, 'move 0 0.1 yes'), /destroyed crossing the galactic barrier/)
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('mission saves reject unknown or duplicated inhabited systems', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  const systems = saved.game.galaxy.flat().filter((q: { system: string | null }) => q.system !== null)
  const original = systems[0].system
  systems[0].system = 'Unknown system'
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  systems[0].system = systems[1].system
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  systems[0].system = original
  assert.deepEqual(parseMission(JSON.stringify(saved)), game)
})

test('mission saves reject more destroyed systems than the galaxy could have lost', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  saved.game.systemsDestroyed = 1
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  const remote = game.galaxy.flatMap((row, x) => row.map((q, y) => ({ q, x, y })))
    .find(({ q, x, y }) => q.system !== null && (x !== game.quadrant[0] || y !== game.quadrant[1]))!
  saved.game.galaxy[remote.x][remote.y].system = null
  assert.equal(parseMission(JSON.stringify(saved)).systemsDestroyed, 1)
})

test('mission saves reject impossible starbase destruction totals', () => {
  const game = newGame('short', 'impossible', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  saved.game.basesDestroyed = 1
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  const [x, y] = game.baseLocations[0]!
  saved.game.galaxy[x][y].bases = 0
  saved.game.baseLocations = []
  for (const row of saved.game.sectors) {
    const index = row.indexOf('#')
    if (index >= 0) row[index] = '.'
  }
  assert.equal(parseMission(JSON.stringify(saved)).basesDestroyed, 1)
})

test('mission saves reject impossible total star destruction', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  const stars = game.galaxy.flat().reduce((total, q) => total + q.stars, 0)
  saved.game.starsDestroyed = 8 * 8 * 9 - stars + 1
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  saved.game.starsDestroyed--
  assert.equal(parseMission(JSON.stringify(saved)).starsDestroyed, 8 * 8 * 9 - stars)
})

test('mission saves reject life support reserves above the skill capacity', () => {
  for (const skill of ['novice', 'impossible'] as const) {
    const game = newGame('short', skill, seeded(7))
    const saved = JSON.parse(serializeMission(game))
    saved.game.lifeSupportReserves = game.lifeSupportReserves + 0.01
    assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
    assert.equal(parseMission(serializeMission(game)).lifeSupportReserves, game.lifeSupportReserves)
  }
})

test('mission saves reject promotion text inconsistent with the skill level', () => {
  const game = newGame('short', 'novice', seeded(7))
  for (const row of game.galaxy) for (const q of row) q.klingons = 0
  for (const row of game.sectors) for (let i = 0; i < row.length; i++) if (row[i] === 'K') row[i] = '.'
  game.enemies = []
  game.klingons = 0
  game.won = true
  game.promotion = 'Promoted from novice to fair.'
  const saved = JSON.parse(serializeMission(game))
  saved.game.promotion = 'Promoted to Commodore Emeritus.'
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  assert.equal(parseMission(serializeMission(game)).promotion, game.promotion)
})

test('deleting a saved mission leaves the current mission and other storage untouched', () => {
  const storage = new MemoryStorage()
  const game = newGame('short', 'novice', seeded(7))
  const before = structuredClone(game)
  storage.setItem('other', 'keep')
  assert.throws(() => deleteSavedMission(storage), /No saved mission/)
  saveMission(storage, game)
  deleteSavedMission(storage)
  assert.equal(hasSavedMission(storage), false)
  assert.equal(storage.getItem('other'), 'keep')
  assert.deepEqual(game, before)
  assert.throws(() => loadMission(storage), /No saved mission/)
})

test('seeded missions replay commands after save and load', () => {
  const first = startSeededMission('long', 'expert', 12345, true)
  const second = startSeededMission('long', 'expert', 12345, true)
  assert.deepEqual(first, second)
  assert.match(first.briefing, /Mission seed: 12345/)
  const restored = parseMission(serializeMission(first.game))
  for (const action of ['visual 90', 'rest 0.2', 'move 90 0.1 yes raise', 'shield down']) {
    assert.equal(command(first.game, action), command(restored, action), action)
    assert.deepEqual(first.game, restored, action)
  }
  assert.notDeepEqual(startSeededMission('long', 'expert', 12346).game, second.game)
  for (const seed of [-1, 0x100000000, 1.5, NaN]) {
    assert.throws(() => startSeededMission('short', 'novice', seed), RangeError)
  }
})

test('seeded random state is validated and version 17 saves migrate', () => {
  const game = startSeededMission('short', 'novice', 0).game
  const saved = JSON.parse(serializeMission(game))
  for (const value of [-1, 0x100000000, 1.5, '1']) {
    saved.game.randomState = value
    assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  }
  delete saved.game.randomState
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  saved.version = 17
  assert.deepEqual(parseMission(JSON.stringify(saved)), { ...game, missionSeed: null, seedOpeningAttack: null, randomState: null })
})

test('mission seeds survive saves and older seeded saves retain their random stream', () => {
  const game = startSeededMission('short', 'novice', 4294967295).game
  assert.equal(parseMission(serializeMission(game)).missionSeed, 4294967295)
  const saved = JSON.parse(serializeMission(game))
  for (const value of [-1, 0x100000000, 1.5, '1']) {
    saved.game.missionSeed = value
    assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  }
  saved.game.missionSeed = game.missionSeed
  saved.game.randomState = null
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  saved.version = 18
  saved.game.randomState = game.randomState
  delete saved.game.missionSeed
  const migrated = parseMission(JSON.stringify(saved))
  assert.equal(migrated.missionSeed, null)
  assert.equal(command(migrated, 'torpedo 90'), command(game, 'torpedo 90'))
  assert.deepEqual(migrated, { ...game, missionSeed: null, seedOpeningAttack: null })
})

test('seeded opening-attack settings persist and older saves leave them unknown', () => {
  for (const opening of [false, true]) {
    const game = startSeededMission('long', 'expert', 1, opening).game
    const saved = JSON.parse(serializeMission(game))
    assert.equal(parseMission(JSON.stringify(saved)).seedOpeningAttack, opening)
    saved.game.seedOpeningAttack = 'yes'
    assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
    saved.game.seedOpeningAttack = opening
    saved.game.missionSeed = null
    assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
    saved.version = 19
    saved.game.missionSeed = game.missionSeed
    delete saved.game.seedOpeningAttack
    assert.deepEqual(parseMission(JSON.stringify(saved)), { ...game, seedOpeningAttack: null })
  }
})

test('mission imports reject impossible Klingon power values', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  for (const power of [0, game.klingonPower + 1]) {
    saved.game.klingonPower = power
    assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  }
  saved.game.klingonPower = game.klingonPower
  if (saved.game.enemies.length === 0) {
    const [x, y] = game.quadrant
    const sector = game.sectors.flat().findIndex(cell => cell === '.')
    assert.notEqual(sector, -1)
    saved.game.galaxy[x][y].klingons++
    saved.game.klingons++
    saved.game.sectors[Math.floor(sector / 10)][sector % 10] = 'K'
    saved.game.enemies.push({ x: Math.floor(sector / 10), y: sector % 10, power: game.klingonPower })
  }
  saved.game.enemies[0].power = game.klingonPower + 1
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
})

test('mission imports reject energy exceeding the current ship capacity', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  assert.equal(parseMission(JSON.stringify(saved)).energy, 5000)
  saved.game.energy = 5001
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)

  game.ship = 'fairie'
  game.captivesDelivered = 20
  game.energy = 3000
  game.shields = 1250
  game.torpedoes = 6
  const replacement = JSON.parse(serializeMission(game))
  assert.equal(parseMission(JSON.stringify(replacement)).energy, 3000)
  replacement.game.energy = 3001
  assert.throws(() => parseMission(JSON.stringify(replacement)), SaveError)
})

test('mission imports reject impossible starting stardates', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  for (const date of [0, 1999, 2001, 3901, 4000, 1e308]) {
    saved.game.startDate = date
    assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  }
  for (const date of [2000, 3900]) {
    const boundary = newGame('short', 'novice', () => date === 2000 ? 0 : 0.999)
    assert.equal(boundary.startDate, date)
    assert.equal(parseMission(serializeMission(boundary)).startDate, date)
  }
})

test('supernova quadrants in saved missions cannot contain systems or black holes', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  const quadrants = saved.game.galaxy.flat()
  const target = quadrants.find((q: { bases: number; klingons: number; system: string | null }, index: number) =>
    q.bases === 0 && q.klingons === 0 && q.system === null && index !== game.quadrant[0] * 8 + game.quadrant[1])
  assert.ok(target)
  target.stars = -1
  target.holes = 0
  assert.doesNotThrow(() => parseMission(JSON.stringify(saved)))
  target.holes = 1
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  target.holes = 0
  const source = quadrants.find((q: { system: string | null }, index: number) =>
    q.system !== null && index !== game.quadrant[0] * 8 + game.quadrant[1])
  assert.ok(source)
  target.system = source.system
  source.system = null
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
})

test('active missions reject overdue events and repairs but allow boundary dates', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  for (const field of ['supernovaAt', 'tractorAt', 'baseAttackAt', 'systemDistressAt', 'snapshotAt', 'torpedoRepairAt', 'warpRepairAt']) {
    const original = saved.game[field]
    saved.game[field] = game.stardate
    assert.doesNotThrow(() => parseMission(JSON.stringify(saved)), field)
    saved.game[field] = game.stardate - 1
    assert.throws(() => parseMission(JSON.stringify(saved)), SaveError, field)
    saved.game[field] = original
  }
  saved.game.deviceRepairs.radio = game.stardate - 1
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
})

test('mission setup completes and saves with repeated random choices', () => {
  const game = newGame('long', 'impossible', () => 0)
  assert.equal(game.galaxy.flat().filter(q => q.system !== null).length, 31)
  assert.equal(game.galaxy.flat().reduce((sum, q) => sum + q.klingons, 0), game.klingons)
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('termination persists and older missions remain active', () => {
  const game = newGame('short', 'novice', seeded(7))
  const previous = JSON.parse(serializeMission(game))
  previous.version = 15
  delete previous.game.terminated
  assert.deepEqual(parseMission(JSON.stringify(previous)), { ...game, snapshotAt: null, snapshotTaken: false })
  command(game, 'terminate yes')
  assert.deepEqual(parseMission(serializeMission(game)), game)
  game.lost = 'time'
  assert.throws(() => serializeMission(game), SaveError)
})

test('replacement-ship limits are preserved and validated in saves', () => {
  const game = newGame('short', 'novice', seeded(7))
  const previous = JSON.parse(serializeMission(game))
  previous.version = 14
  delete previous.game.ship
  assert.deepEqual(parseMission(JSON.stringify(previous)), { ...game, snapshotAt: null, snapshotTaken: false })
  game.ship = 'fairie'
  game.captivesDelivered = 20
  game.energy = 3000
  game.shields = 1250
  game.torpedoes = 6
  assert.deepEqual(parseMission(serializeMission(game)), game)
  game.captivesDelivered = 19
  assert.throws(() => serializeMission(game), SaveError)
  game.captivesDelivered = 20
  game.deviceRepairs.shuttle = game.stardate + 1
  assert.throws(() => serializeMission(game), SaveError)
  game.deviceRepairs.shuttle = null
  game.torpedoes = 7
  assert.throws(() => serializeMission(game), SaveError)
})

test('snapshot schedule and availability round-trip and migrate from version 16', () => {
  const game = newGame('short', 'novice', seeded(7))
  const previous = JSON.parse(serializeMission(game))
  previous.version = 16
  delete previous.game.snapshotAt
  delete previous.game.snapshotTaken
  assert.deepEqual(parseMission(JSON.stringify(previous)), { ...game, snapshotAt: null, snapshotTaken: false })
  game.snapshotTaken = true
  assert.deepEqual(parseMission(serializeMission(game)), game)
  previous.version = 17
  assert.throws(() => parseMission(JSON.stringify(previous)), SaveError)
})

test('abandonment outcomes remain saveable', () => {
  const captured = newGame('short', 'novice', seeded(7))
  command(captured, 'abandon', seeded(8))
  assert.equal(captured.lost, 'captured')
  assert.deepEqual(parseMission(serializeMission(captured)), captured)

  const exchanged = newGame('short', 'novice', seeded(7))
  exchanged.captivesDelivered = 20
  command(exchanged, 'abandon', seeded(8))
  assert.equal(exchanged.ship, 'fairie')
  assert.deepEqual(parseMission(serializeMission(exchanged)), exchanged)
})

test('replacement placement completes with a repeating random source', () => {
  const game = newGame('short', 'novice', seeded(7))
  game.captivesDelivered = 20
  assert.match(command(game, 'abandon', () => 0), /Fairie Queene docked/)
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('replacement placement handles a densely occupied starbase quadrant', () => {
  const game = newGame('short', 'novice', seeded(7))
  game.captivesDelivered = 20
  const [x, y] = game.baseLocations[0]!
  const quadrant = game.galaxy[x]![y]!
  quadrant.holes = 97 - quadrant.stars - quadrant.klingons
  const result = command(game, 'abandon', () => 0)
  assert.match(result, /Fairie Queene docked/)
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('missions remain saveable after a remote scheduled supernova', () => {
  const game = newGame('short', 'novice', seeded(7))
  const target = game.galaxy.flatMap((row, x) => row.map((q, y) => ({ q, x, y })))
    .find(({ q, x, y }) => (x !== game.quadrant[0] || y !== game.quadrant[1]) && q.stars > 0 && q.klingons < game.klingons)!
  game.supernovaAt = game.stardate + 0.01
  game.tractorAt = game.stardate + 100
  const rolls = [(target.x + 0.5) / 8, (target.y + 0.5) / 8, 0.5]
  const fallback = seeded(91)
  assert.match(command(game, 'visual 0', () => rolls.shift() ?? fallback()), /supernova/)
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('real hidden system-loss reports remain saveable after a supernova', () => {
  const game = startSeededMission('short', 'novice', 0).game
  const target = game.galaxy.flatMap((row, x) => row.map((q, y) => ({ q, x, y })))
    .find(({ q, x, y }) => q.system !== null && q.klingons > 0 && q.klingons < game.klingons &&
      (x !== game.quadrant[0] || y !== game.quadrant[1]))!
  const system = target.q.system!
  game.deviceRepairs.radio = game.stardate + 2
  game.systemDistresses.push({ quadrant: [target.x, target.y], system, nextAt: game.stardate + 1, occupied: false, reported: false })
  game.supernovaAt = game.stardate + 0.01
  game.tractorAt = game.stardate + 100
  const rolls = [(target.x + 0.5) / 8, (target.y + 0.5) / 8, 0.5]
  command(game, 'visual 0', () => rolls.shift() ?? 0.5)
  assert.deepEqual(game.pendingSystemLosses, [{ quadrant: [target.x, target.y], system }])
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('pending remote starbase loss reports survive saving and reject duplicates', () => {
  const game = newGame('short', 'novice', seeded(7))
  const [x, y] = game.galaxy.flatMap((row, x) => row.map((q, y) => ({ q, x, y })))
    .filter(({ q }) => q.bases === 0).map(({ x, y }) => [x, y] as [number, number])[0]!
  game.pendingBaseLosses.push([x, y])
  const saved = serializeMission(game)
  assert.deepEqual(parseMission(saved), game)
  game.pendingBaseLosses.push([x, y])
  assert.throws(() => serializeMission(game), SaveError)
})

test('active starbase attacks survive save migration and reject malformed entries', () => {
  const game = newGame('short', 'novice', seeded(7))
  game.baseAttacks.push({ quadrant: game.baseLocations[0]!, destroyAt: game.stardate + 2, reported: false })
  const saved = JSON.parse(serializeMission(game))
  assert.deepEqual(parseMission(JSON.stringify(saved)), game)
  saved.version = 10
  delete saved.game.pendingBaseLosses
  assert.deepEqual(parseMission(JSON.stringify(saved)), { ...game, systemDistressAt: null, snapshotAt: null })
  const withoutBase = game.galaxy.flatMap((row, x) => row.map((q, y) => ({ q, x, y }))).find(({ q }) => q.bases === 0)!
  saved.game.baseAttacks[0].quadrant = [withoutBase.x, withoutBase.y]
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  saved.game.baseAttacks[0].quadrant = game.baseLocations[0]
  saved.game.baseAttacks[0].destroyAt = null
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
})

test('inhabited-system distress survives saving and rejects mismatched systems', () => {
  const game = newGame('short', 'novice', seeded(7))
  const target = game.galaxy.flatMap((row, x) => row.map((q, y) => ({ q, x, y }))).find(({ q }) => q.system !== null)!
  game.systemDistresses.push({ quadrant: [target.x, target.y], system: target.q.system!, nextAt: game.stardate + 1, occupied: false, reported: true })
  const saved = serializeMission(game)
  assert.deepEqual(parseMission(saved), game)
  game.systemDistresses[0]!.system = 'Unknown'
  assert.throws(() => serializeMission(game), SaveError)
})

test('a system attack, occupation, and reinforcement remain saveable', () => {
  const game = newGame('short', 'novice', seeded(7))
  const target = game.galaxy.flatMap((row, x) => row.map((q, y) => ({ q, x, y })))
    .find(({ q, x, y }) => q.system !== null && q.klingons > 0 && q.klingons < 9 &&
      (x !== game.quadrant[0] || y !== game.quadrant[1]))!
  const start = game.stardate
  game.supernovaAt = game.tractorAt = game.baseAttackAt = start + 100
  game.systemDistressAt = start + 0.01
  const rolls = [0.5, (target.x + 0.5) / 8, (target.y + 0.5) / 8, 0.5]
  assert.match(command(game, 'rest 0.05', () => rolls.shift()!), /under Klingon attack/)
  game.systemDistresses[0]!.nextAt = game.stardate + 0.02
  assert.match(command(game, 'rest 0.05', () => 0.5), /lost contact/)
  game.systemDistresses[0]!.nextAt = game.stardate + 0.02
  const before = game.klingons
  command(game, 'rest 0.05', () => 0.5)
  assert.equal(game.klingons, before + 1)
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('saves reject Klingon populations above the original global limit', () => {
  const game = newGame('short', 'novice', seeded(7))
  let remaining = 128 - game.enemies.length
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      if (x === game.quadrant[0] && y === game.quadrant[1]) continue
      const count = Math.min(9, remaining)
      game.galaxy[x]![y]!.klingons = count
      remaining -= count
    }
  }
  assert.equal(remaining, 0)
  game.klingons = 128
  assert.throws(() => serializeMission(game), SaveError)
})

test('queued system-loss notices round-trip and migrate older saves', () => {
  const game = newGame('short', 'novice', seeded(7))
  const target = game.galaxy.flatMap((row, x) => row.map((q, y) => ({ q, x, y })))
    .find(({ q, x, y }) => q.system !== null && !q.bases && !q.klingons &&
      (x !== game.quadrant[0] || y !== game.quadrant[1]))!
  const system = target.q.system!
  target.q.system = null
  target.q.stars = -1
  target.q.holes = 0
  game.pendingSystemLosses.push({ quadrant: [target.x, target.y], system })
  assert.deepEqual(parseMission(serializeMission(game)), game)
  const invalid = JSON.parse(serializeMission(game))
  invalid.game.pendingSystemLosses[0].system = 'Unknown system'
  assert.throws(() => parseMission(JSON.stringify(invalid)), SaveError)
  invalid.game.pendingSystemLosses[0].system = game.galaxy.flat().find(q => q.system !== null)!.system
  assert.throws(() => parseMission(JSON.stringify(invalid)), SaveError)
  invalid.game.pendingSystemLosses[0].system = system
  invalid.game.galaxy[target.x][target.y].stars = 1
  assert.throws(() => parseMission(JSON.stringify(invalid)), SaveError)
  const old = JSON.parse(serializeMission(game))
  old.version = 13
  delete old.game.pendingSystemLosses
  assert.deepEqual(parseMission(JSON.stringify(old)), { ...game, pendingSystemLosses: [], snapshotAt: null })
})

test('loading reports missing, corrupt, incompatible, and inconsistent saves', () => {
  const storage = new MemoryStorage()
  assert.throws(() => loadMission(storage), SaveError)
  storage.setItem('trek-web:mission', '{')
  assert.throws(() => loadMission(storage), /not valid JSON/)
  storage.setItem('trek-web:mission', JSON.stringify({ version: 2, game: {} }))
  assert.throws(() => loadMission(storage), /unsupported version/)
  const game = newGame('short', 'novice', seeded(7))
  saveMission(storage, game)
  const saved = JSON.parse(storage.getItem('trek-web:mission')!)
  saved.game.sectors[game.sector[0]][game.sector[1]] = '.'
  storage.setItem('trek-web:mission', JSON.stringify(saved))
  assert.throws(() => loadMission(storage), /invalid/)
})

test('invalid mission state cannot overwrite a valid save', () => {
  const storage = new MemoryStorage()
  const game = newGame('short', 'novice', seeded(7))
  saveMission(storage, game)
  const before = storage.getItem('trek-web:mission')
  game.sectors[game.sector[0]]![game.sector[1]] = '.'
  assert.throws(() => saveMission(storage, game), /not saved/)
  assert.equal(storage.getItem('trek-web:mission'), before)
})

test('portable mission files use the same validated format as browser saves', () => {
  const game = newGame('medium', 'expert', seeded(22))
  const exported = serializeMission(game)
  assert.deepEqual(parseMission(exported), game)
  const altered = JSON.parse(exported)
  altered.game.baseLocations.push(altered.game.baseLocations[0])
  assert.throws(() => parseMission(JSON.stringify(altered)), /invalid/)
  assert.throws(() => parseMission('{'), /not valid JSON/)
})

test('mission imports reject impossible navigation and active mission states', () => {
  const game = newGame('short', 'novice', seeded(7))
  const save = serializeMission(game)
  const crowded = JSON.parse(save)
  crowded.game.galaxy[0][0].holes = 100
  assert.throws(() => parseMission(JSON.stringify(crowded)), /invalid/)
  const expired = JSON.parse(save)
  expired.game.timeLeft = 0
  assert.throws(() => parseMission(JSON.stringify(expired)), /invalid/)
  const overflowing = JSON.parse(save)
  overflowing.game.shields = 1501
  assert.throws(() => parseMission(JSON.stringify(overflowing)), /invalid/)
})

test('mission imports reject raised shields with damaged controls', () => {
  const game = newGame('short', 'novice', seeded(7))
  const saved = JSON.parse(serializeMission(game))
  saved.game.deviceRepairs.shields = game.stardate + 1
  saved.game.shieldsUp = true
  assert.throws(() => parseMission(JSON.stringify(saved)), SaveError)
  saved.game.shieldsUp = false
  assert.doesNotThrow(() => parseMission(JSON.stringify(saved)))
})

test('older missions migrate without changing gameplay and damaged devices round-trip', () => {
  const game = newGame('short', 'novice', seeded(7))
  const old = JSON.parse(serializeMission(game))
  old.version = 1
  delete old.game.casualties
  delete old.game.selfDestructed
  assert.deepEqual(parseMission(JSON.stringify(old)), { ...game, supernovaAt: null, tractorAt: null, baseAttackAt: null, baseAttacks: [], pendingBaseLosses: [], systemDistressAt: null, snapshotAt: null })
  const version2 = JSON.parse(serializeMission(game))
  version2.version = 2
  delete version2.game.deviceRepairs
  assert.deepEqual(parseMission(JSON.stringify(version2)), { ...game, supernovaAt: null, tractorAt: null, baseAttackAt: null, baseAttacks: [], pendingBaseLosses: [], systemDistressAt: null, snapshotAt: null })
  const version3 = JSON.parse(serializeMission(game))
  version3.version = 3
  delete version3.game.lifeSupportReserves
  assert.deepEqual(parseMission(JSON.stringify(version3)), { ...game, supernovaAt: null, tractorAt: null, baseAttackAt: null, baseAttacks: [], pendingBaseLosses: [], systemDistressAt: null, snapshotAt: null })
  const version4 = JSON.parse(serializeMission(game))
  version4.version = 4
  version4.game.lifeSupportReserves = 0.25
  delete version4.game.navigationUncalibrated
  assert.equal(parseMission(JSON.stringify(version4)).lifeSupportReserves, 0.25)
  const version5 = JSON.parse(serializeMission(game))
  version5.version = 5
  delete version5.game.cloakReady
  assert.equal(parseMission(JSON.stringify(version5)).cloakReady, true)
  const version6 = JSON.parse(serializeMission(game))
  version6.version = 6
  delete version6.game.supernovaAt
  assert.equal(parseMission(JSON.stringify(version6)).supernovaAt, null)
  const version7 = JSON.parse(serializeMission(game))
  version7.version = 7
  delete version7.game.tractorAt
  assert.deepEqual(parseMission(JSON.stringify(version7)), { ...game, tractorAt: null, baseAttackAt: null, baseAttacks: [], pendingBaseLosses: [], systemDistressAt: null, snapshotAt: null })
  const version8 = JSON.parse(serializeMission(game))
  version8.version = 8
  delete version8.game.baseAttackAt
  assert.deepEqual(parseMission(JSON.stringify(version8)), { ...game, baseAttackAt: null, baseAttacks: [], pendingBaseLosses: [], systemDistressAt: null, snapshotAt: null })
  const version9 = JSON.parse(serializeMission(game))
  version9.version = 9
  delete version9.game.baseAttacks
  assert.deepEqual(parseMission(JSON.stringify(version9)), { ...game, baseAttacks: [], pendingBaseLosses: [], systemDistressAt: null, snapshotAt: null })
  const version10 = JSON.parse(serializeMission(game))
  version10.version = 10
  delete version10.game.pendingBaseLosses
  assert.deepEqual(parseMission(JSON.stringify(version10)), { ...game, pendingBaseLosses: [], systemDistressAt: null, snapshotAt: null })
  const version11 = JSON.parse(serializeMission(game))
  version11.version = 11
  delete version11.game.systemDistressAt
  assert.deepEqual(parseMission(JSON.stringify(version11)), { ...game, systemDistressAt: null, snapshotAt: null })
  game.cloaked = true
  game.cloakReady = false
  assert.deepEqual(parseMission(serializeMission(game)), game)
  game.cloaked = false
  game.cloakReady = true
  game.deviceRepairs.phasers = game.stardate + 2
  assert.deepEqual(parseMission(serializeMission(game)), game)
  command(game, 'destruct yes')
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('collision and galactic barrier defeats can be saved', () => {
  for (const reason of ['crew', 'barrier'] as const) {
    const game = newGame('short', 'novice', seeded(7))
    game.lost = reason
    if (reason === 'crew') game.crew = 0
    assert.deepEqual(parseMission(serializeMission(game)), game)
  }
})

test('a mission remains saveable after a Klingon escapes to another quadrant', () => {
  const game = newGame('short', 'novice', seeded(7))
  const [qx, qy] = game.quadrant
  const [sx, sy] = game.sector
  game.sectors[sx]![sy] = '.'
  game.sector = [4, 5]
  game.sectors[4]![5] = 'E'
  game.galaxy[1]![5]!.klingons--
  game.galaxy[qx]![qy]!.klingons++
  game.sectors[0]![0] = 'K'
  game.enemies.push({ x: 0, y: 0, power: game.klingonPower })
  const rolls = [0, 0, 0.5, 0.5]
  assert.match(command(game, 'visual 0', () => {
    const roll = rolls.shift()
    assert.notEqual(roll, undefined)
    return roll
  }), /escapes to quadrant 2,3/)
  assert.equal(game.galaxy[qx]![qy]!.scanned, null)
  assert.deepEqual(parseMission(serializeMission(game)), game)
})

test('outdated charts remain saveable when an escaping Klingon raises the record above 1000', () => {
  const game = newGame('short', 'novice', seeded(7))
  const [qx, qy] = game.quadrant
  const [sx, sy] = game.sector
  game.sectors[sx]![sy] = '.'
  game.sector = [4, 5]
  game.sectors[4]![5] = 'E'
  game.galaxy[1]![5]!.klingons--
  game.galaxy[qx]![qy]!.klingons++
  game.sectors[0]![0] = 'K'
  game.enemies.push({ x: 0, y: 0, power: game.klingonPower })
  game.galaxy[2]![3]!.scanned = 919
  const rolls = [0, 0, 0.5, 0.5]
  assert.match(command(game, 'visual 0', () => {
    const roll = rolls.shift()
    assert.notEqual(roll, undefined)
    return roll
  }), /escapes to quadrant 2,3/)
  assert.equal(game.galaxy[2]![3]!.scanned, 1019)
  assert.equal(chartCell(game, 2, 3), '.1.')
  assert.deepEqual(parseMission(serializeMission(game)), game)
  game.galaxy[2]![3]!.scanned = 1099
  assert.equal(chartCell(game, 2, 3), '.1.')
  assert.deepEqual(parseMission(serializeMission(game)), game)
  game.galaxy[2]![3]!.scanned = 1100
  assert.throws(() => serializeMission(game), SaveError)
})
