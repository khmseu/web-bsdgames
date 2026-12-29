import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { command, startSeededMission } from '../../src/game.ts'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')

function execute(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('space warp processes snapshot, base and tractor events', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-spacewarp-'))
  const executable = join(directory, 'original')
  const instrumented = join(directory, 'game.ts')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'spacewarp-original.c'),
      ...['warp.c', 'move.c', 'dumpme.c', 'events.c', 'initquad.c', 'compkl.c', 'shield.c',
        'kill.c', 'systemname.c', 'damaged.c', 'schedule.c', 'out.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    let cases = 0
    for (const entry of ['hole', 'barrier'])
      for (const mode of ['snapshot', 'base', 'start', 'start-hidden', 'issue', 'issue-hidden',
        'occupy', 'occupy-hidden', 'reproduce', 'reproduce-hidden'])
      for (const offset of [0.1, 0.299, 0.3, 0.301, 0.34, 0.38, 0.4]) {
      const key = `${entry},${mode},${offset}`
      const start = mode.startsWith('start'), issue = mode.startsWith('issue')
      const reproduce = mode.startsWith('reproduce')
      const occupy = mode.startsWith('occupy') || reproduce, hidden = mode.endsWith('-hidden')
      const result = execute(executable, [String(offset), mode, entry, '0'])
      const c = JSON.parse(result.stderr)
      const game = startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const quadrant of row)
        Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      if (entry === 'hole') game.galaxy[3][3].holes = 1
      game.galaxy[7][7].klingons = 1
      if (mode === 'base' || start) Object.assign(game.galaxy[2][2], { bases: 1, klingons: 1 })
      if (issue || occupy) Object.assign(game.galaxy[1][4], { stars: 1, klingons: 1, system: 'Talos IV' })
      Object.assign(game, {
        quadrant: [entry === 'hole' ? 3 : 0, 3], sector: [entry === 'hole' ? 5 : 0, 5],
        sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: [], baseLocations: mode === 'base' || start ? [[2, 2]] : [],
        baseAttacks: mode === 'base' ? [{ quadrant: [2, 2], destroyAt: 3200 + offset, reported: true }] : [],
        systemDistresses: occupy ? [{ quadrant: [1, 4], system: 'Talos IV', nextAt: 3200 + offset, occupied: reproduce, reported: !hidden }] : [],
        klingons: mode !== 'snapshot' ? 2 : 1,
        energy: 5000, shields: 1500, shieldsUp: false, cloaked: false, docked: false,
        stardate: 3200, startDate: 3200, timeLeft: 10, lifeSupportReserves: 10,
        torpedoRepairAt: null, warpRepairAt: null, supernovaAt: 3300, tractorAt: 3300,
        baseAttackAt: start ? 3200 + offset : 3300,
        systemDistressAt: issue ? 3200 + offset : 3300,
        snapshotAt: mode === 'snapshot' ? 3200 + offset : 3300, snapshotTaken: false,
        warp: 5, won: false, lost: null,
      })
      game.sectors[game.sector[0]][game.sector[1]] = 'E'
      if (entry === 'hole') game.sectors[5][6] = ' '
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      game.deviceRepairs.phasers = 3201
      if (hidden) game.deviceRepairs.radio = 3201
      const draws = [0.55, 0.55, 0.5, 0.5, 0.2, 0.5, 0.2, 0.6, 0.6]
      let used = 0
      const output = command(game, entry === 'hole' ? 'ram 90 0.2 yes' : 'move 0 0.2 yes', () => {
        assert.ok(used < draws.length, `Unexpected random draw: ${key}`)
        return draws[used++]
      })
      assert.match(result.stdout, entry === 'hole' ? /falls into a black hole/ : /negative energy barrier/, key)
      assert.match(output, entry === 'hole' ? /falls into a black hole/ : /Galactic barrier avoided/, key)
      assert.deepEqual(game.quadrant, c.quadrant, key)
      assert.deepEqual(game.sector, c.sector, key)
      assert.deepEqual(game.sectors.map(row => row.join('')), c.sectors, key)
      assert.equal(game.energy, c.energy, key)
      assert.ok(Math.abs(game.stardate - c.date) < 1e-10, key)
      assert.ok(Math.abs(game.timeLeft - c.timeLeft) < 1e-10, key)
      assert.ok(Math.abs(game.deviceRepairs.phasers - c.repair) < 1e-10, key)
      if (hidden) assert.ok(Math.abs(game.deviceRepairs.radio - c.radioRepair) < 1e-10, key)
      assert.equal(game.snapshotTaken, c.snapshot, key)
      const triggered = offset < 0.38
      if (mode === 'snapshot') {
        assert.equal(game.snapshotTaken, triggered, key)
        assert.ok(Math.abs(game.snapshotAt - c.eventAt) < 1e-10, key)
      }
      else if (mode === 'base') {
        assert.equal(game.baseAttacks.length > 0, c.eventActive, key)
        assert.equal(game.baseLocations.length, c.bases, key)
        assert.equal(game.baseLocations.length, triggered ? 0 : 1, key)
        assert.equal(output.includes('starbase in quadrant 2,2'), result.stdout.includes('starbase in'), key)
        assert.equal(output.includes('starbase in quadrant 2,2'), triggered, key)
      }
      else if (start) {
        assert.equal(game.baseAttacks.length, triggered ? 1 : 0, key)
        assert.equal(c.destructionPending, triggered, key)
        assert.equal(game.baseLocations.length, c.bases, key)
        assert.ok(Math.abs(game.baseAttackAt - c.eventAt) < 1e-10, key)
        if (triggered) {
          assert.ok(Math.abs(game.baseAttacks[0].destroyAt - c.destructionAt) < 1e-10, key)
          assert.equal(game.baseAttacks[0].reported, !hidden, key)
          assert.equal(c.hidden, hidden, key)
        }
        assert.equal(output.includes('Starbase in quadrant 2,2 reports a Klingon attack.'), triggered && !hidden, key)
        assert.equal(result.stdout.includes('received a distress signal'), triggered && !hidden, key)
      }
      else if (issue) {
        assert.equal(game.systemDistresses.length, triggered ? 1 : 0, key)
        assert.equal(c.occupationPending, triggered, key)
        assert.ok(Math.abs(game.systemDistressAt - c.eventAt) < 1e-10, key)
        if (triggered) {
          assert.deepEqual(game.systemDistresses[0].quadrant, [1, 4], key)
          assert.equal(game.systemDistresses[0].system, 'Talos IV', key)
          assert.equal(game.systemDistresses[0].reported, !hidden, key)
          assert.equal(c.hidden, hidden, key)
          assert.ok(Math.abs(game.systemDistresses[0].nextAt - c.occupationAt) < 1e-10, key)
        }
        assert.equal(output.includes('Starsystem Talos IV in quadrant 1,4 is under Klingon attack.'), triggered && !hidden, key)
        assert.equal(result.stdout.includes('starsystem Talos IV in quadrant 1,4 is under attack'), triggered && !hidden, key)
      }
      else {
        assert.equal(game.systemDistresses.length, 1, key)
        const call = game.systemDistresses[0]
        assert.equal(call.occupied, reproduce || triggered, key)
        assert.equal(c.reproductionPending, reproduce || triggered, key)
        assert.equal(call.reported, !hidden, key)
        assert.equal(c.reproductionHidden, hidden, key)
        assert.ok(Math.abs(call.nextAt - c.eventAt) < 1e-10, key)
        assert.equal(game.klingons, c.klingons, key)
        assert.equal(game.galaxy[1][4].klingons, c.distressKlingons, key)
        assert.equal(game.galaxy[1][4].klingons, reproduce && triggered ? 2 : 1, key)
        assert.equal(output.includes('Starfleet has lost contact with starsystem Talos IV'), !reproduce && triggered && !hidden, key)
        assert.equal(result.stdout.includes("We've lost contact with starsystem Talos IV"), !reproduce && triggered && !hidden, key)
      }
      assert.equal(used, c.draws, key)
      cases++
    }
    t.diagnostic(`${cases} synthetic snapshot, base and system-distress cases around hole/barrier space-warp and travel endpoints`)

    const source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    const start = source.indexOf('function klingonAttack(')
    const end = source.indexOf('\nfunction rest(', start)
    if (start < 0 || end < 0 || source.indexOf('\nfunction ', start) !== end ||
        source.indexOf('function klingonAttack(', start + 1) !== -1) {
      throw new Error('Cannot locate the attack function for space-warp isolation')
    }
    writeFileSync(instrumented, source.slice(0, start) +
      'function klingonAttack(..._args: unknown[]): string[] { return [] }\n' + source.slice(end))
    const engine = await import(pathToFileURL(instrumented).href)
    for (const offset of [0.1, 0.301]) for (const raise of [false, true]) {
      const result = execute(executable, [String(offset), 'local', 'hole', raise ? '1' : '0'])
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const quadrant of row)
        Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      Object.assign(game.galaxy[3][3], { holes: 1, bases: 1 })
      Object.assign(game.galaxy[4][4], { bases: 1, klingons: 1 })
      game.galaxy[7][7].klingons = 1
      Object.assign(game, {
        quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: [], baseLocations: [[4, 4], [3, 3]],
        baseAttacks: [{ quadrant: [4, 4], destroyAt: 3200 + offset, reported: true }],
        systemDistresses: [], klingons: 2, energy: 5000, shields: 1500, shieldsUp: false,
        cloaked: false, docked: false, stardate: 3200, startDate: 3200, timeLeft: 10,
        lifeSupportReserves: 10, torpedoRepairAt: null, warpRepairAt: null, supernovaAt: 3300,
        tractorAt: 3300, baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300,
        snapshotTaken: false, warp: 5, won: false, lost: null,
      })
      game.sectors[5][5] = 'E'
      game.sectors[5][6] = ' '
      game.sectors[0][0] = '#'
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      game.deviceRepairs.phasers = 3201
      const draws = [0.55, 0.55, 0.5, 0.5, 0.2, 0.5, 0.2, 0.6, 0.6]
      let used = 0
      const output = engine.command(game, `ram 90 0.2 yes${raise ? ' raise' : ''}`, () => {
        assert.ok(used < draws.length, `Unexpected random draw: local,${offset}`)
        return draws[used++]
      })
      const duringJump = offset < 0.3
      assert.deepEqual(game.quadrant, c.quadrant)
      assert.deepEqual(game.sector, c.sector)
      assert.deepEqual(game.sectors.map(row => row.join('')), c.sectors)
      assert.equal(game.baseLocations.length, c.bases)
      assert.equal(game.baseAttacks.length, 0)
      assert.equal(c.eventActive, false)
      assert.equal(game.energy, c.energy)
      assert.equal(game.shieldsUp, c.shieldsUp)
      assert.equal(game.shieldsUp, raise)
      assert.ok(Math.abs(game.stardate - c.date) < 1e-10)
      assert.ok(Math.abs(game.timeLeft - c.timeLeft) < 1e-10)
      assert.ok(Math.abs(game.deviceRepairs.phasers - c.repair) < 1e-10)
      assert.equal(used, 9)
      assert.equal(c.draws, duringJump ? 7 : 9)
      assert.match(output, /Starbase at 6,6 destroyed/)
      assert.match(result.stdout, duringJump ? /Starbase at 0,0 destroyed/ : /Starbase at 6,6 destroyed/)
      assert.equal(result.stdout.indexOf('Starbase at') < result.stdout.indexOf('Condition RED'), duringJump)
      assert.match(result.stdout, /PROMPT Shields are down\.  Do you want them up/)
      assert.equal(result.stdout.indexOf('Starbase at') < result.stdout.indexOf('PROMPT'), duringJump)
      assert.ok(output.indexOf('Condition RED') < output.indexOf('Starbase at'))
      assert.equal(output.includes('Shields raised on quadrant entry.'), raise)
    }
    t.diagnostic('Four destination-base cases compare shield choices, event timing and stale coordinates (M31)')

    for (const entry of ['hole', 'barrier']) for (const raise of [false, true]) for (const offset of [0.1, 0.299, 0.301]) {
      const key = `${entry},raise=${raise},offset=${offset}`
      const result = execute(executable, [String(offset), 'tractor', entry, raise ? '1' : '0'])
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const quadrant of row)
        Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      if (entry === 'hole') game.galaxy[3][3].holes = 1
      game.galaxy[7][7].klingons = 1
      Object.assign(game, {
        quadrant: [entry === 'hole' ? 3 : 0, 3], sector: [entry === 'hole' ? 5 : 0, 5],
        sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: [], baseLocations: [], baseAttacks: [], systemDistresses: [], klingons: 1,
        energy: 5000, shields: 1500, shieldsUp: false, cloaked: false, docked: false,
        stardate: 3200, startDate: 3200, timeLeft: 10, lifeSupportReserves: 10,
        torpedoRepairAt: null, warpRepairAt: null, supernovaAt: 3300, tractorAt: 3200 + offset,
        baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300, snapshotTaken: false,
        warp: 5, won: false, lost: null,
      })
      game.sectors[game.sector[0]][game.sector[1]] = 'E'
      if (entry === 'hole') game.sectors[5][6] = ' '
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      game.deviceRepairs.phasers = 3201
      const draws = [0.55, 0.55, 0.5, 0.5, 0.2, 0.5, 0.2, 0.6, 0.6, 0.1, 0.1, 0.8, 0.8]
      let used = 0
      const output = engine.command(game, `${entry === 'hole' ? 'ram 90' : 'move 0'} 0.2 yes${raise ? ' raise' : ''}`, () => {
        assert.ok(used < draws.length, `Unexpected tractor-event random draw: ${key}`)
        return draws[used++]
      })
      assert.deepEqual(c.quadrant, [7, 7])
      assert.deepEqual(game.quadrant, c.quadrant)
      assert.deepEqual(game.sector, c.sector)
      assert.deepEqual(game.sector, [6, 6])
      const duringJump = offset < 0.3
      assert.equal(c.sectors[8][8], duringJump ? 'K' : '.')
      assert.equal(game.sectors[1][1], 'K')
      assert.equal(c.sectors[1][1], duringJump ? '.' : 'K')
      assert.equal(game.sectors[8][8], '.')
      if (!duringJump) assert.deepEqual(game.sectors.map(row => row.join('')), c.sectors, key)
      assert.equal(c.draws, duringJump ? 13 : 11)
      assert.equal(used, 11)
      assert.equal((result.stdout.match(/Condition RED/g) ?? []).length, duringJump ? 2 : 1)
      assert.equal((result.stdout.match(/PROMPT Shields are down/g) ?? []).length, duringJump && !raise ? 2 : 1)
      assert.equal((output.match(/Condition RED/g) ?? []).length, 1)
      assert.equal(output.includes('Shields raised on quadrant entry.'), raise, key)
      assert.equal(game.shieldsUp, c.shieldsUp, key)
      assert.equal(game.shieldsUp, raise, key)
      assert.equal(game.energy, c.energy)
      assert.ok(Math.abs(game.stardate - c.date) < 1e-10)
      assert.ok(Math.abs(game.timeLeft - c.timeLeft) < 1e-10)
      assert.ok(Math.abs(game.deviceRepairs.phasers - c.repair) < 1e-10)
    }
    t.diagnostic('Twelve tractor-event cases cover hole/barrier jumps, three event dates and both shield choices')
  } finally {
    for (const file of [executable, instrumented]) {
      try { unlinkSync(file) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(directory)
  }
})
