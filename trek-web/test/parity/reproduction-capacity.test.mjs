import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { command, startSeededMission } from '../../src/game.ts'
import { serializeMission } from '../../src/save.ts'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')

function execute(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('reproduction into crowded quadrants preserves web sector capacity', t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-reproduction-capacity-'))
  const executable = join(directory, 'original')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable,
      join(here, 'reproduction-capacity-original.c'),
      ...['events.c', 'damaged.c', 'schedule.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    const cases = [
      { mode: 'origin', holes: 81, c: [9, 0, 0], web: [9, 0, 0] },
      { mode: 'origin', holes: 82, c: [9, 0, 0], web: [8, 1, 0] },
      { mode: 'neighbor', holes: 89, c: [9, 1, 0], web: [9, 1, 0] },
      { mode: 'neighbor', holes: 90, c: [9, 1, 0], web: [9, 0, 1] },
      { mode: 'blocked', holes: 0, c: [9, 1, 0], web: [9, 0, 0] },
    ]
    for (const { mode, holes, c: expectedC, web: expectedWeb } of cases) {
      const context = `${mode}, holes=${holes}`
      const originalRun = execute(executable, [mode, String(holes)])
      const c = JSON.parse(originalRun.stderr)
      const game = startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const q of row)
        Object.assign(q, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      const source = game.galaxy[1][1]
      Object.assign(source, { stars: mode === 'origin' ? 9 : 1, klingons: mode === 'origin' ? 8 : 9,
        holes: mode === 'origin' ? holes : 0, system: 'Talos IV' })
      if (mode === 'neighbor') Object.assign(game.galaxy[0][0], { stars: 9, holes })
      if (mode === 'blocked') {
        for (let x = 0; x <= 2; x++) for (let y = 0; y <= 2; y++)
          if (x !== 1 || y !== 1) Object.assign(game.galaxy[x][y], { stars: 9, holes: 90 })
      }
      Object.assign(game, {
        quadrant: [7, 7], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: [], baseLocations: [], baseAttacks: [], pendingBaseLosses: [], pendingSystemLosses: [],
        systemDistresses: [{ quadrant: [1, 1], system: 'Talos IV', nextAt: 3200.05, occupied: true, reported: true }],
        klingons: source.klingons, stardate: 3200, startDate: 3200, timeLeft: 10,
        energy: 5000, shields: 1500, shieldsUp: false, cloaked: false, docked: false,
        supernovaAt: 3300, tractorAt: 3300, baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300,
      })

      game.sectors[5][5] = 'E'
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      serializeMission(game)
      let draws = 0
      const output = command(game, 'rest 0.1', () => { draws++; return 0.5 })
      assert.equal(originalRun.stdout, '', context)
      assert.equal(output, 'Rested for 0.10 stardates.', context)
      assert.deepEqual([c.source, c.first, c.second], expectedC, context)
      assert.deepEqual([source.klingons, game.galaxy[0][0].klingons, game.galaxy[0][1].klingons], expectedWeb, context)
      assert.equal(c.total, expectedC.reduce((sum, count) => sum + count, 0), context)
      assert.equal(game.klingons, expectedWeb.reduce((sum, count) => sum + count, 0), context)
      assert.equal(c.draws, 1, context)
      assert.equal(draws, 1, context)
      assert.equal(c.nextAt, game.systemDistresses[0].nextAt, context)
      if (c.total === game.klingons) assert.ok(Math.abs(c.timeLeft - game.timeLeft) < 1e-10, context)
      else {
        assert.ok(Math.abs(c.timeLeft - 8.905) < 1e-10, context)
        assert.ok(Math.abs(game.timeLeft - 9.9) < 1e-10, context)
      }
      serializeMission(game)
    }
    t.diagnostic('Five synthetic active saves compare reproduction capacity, destination, timing and draws')
  } finally {
    try { unlinkSync(executable) } catch (error) { if (error.code !== 'ENOENT') throw error }
    rmdirSync(directory)
  }
})

test('enemy escape into crowded quadrants preserves web sector capacity', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-escape-capacity-'))
  const executable = join(directory, 'original')
  const instrumented = join(directory, 'game.ts')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable,
      join(here, 'escape-capacity-original.c'),
      ...['klmove.c', 'compkl.c', 'damaged.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    const source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    const marker = 'function moveKlingons('
    assert.equal(source.split(marker).length, 2)
    writeFileSync(instrumented, source.replace(marker, `export ${marker}`))
    const engine = await import(pathToFileURL(instrumented).href)
    for (const holes of [89, 90]) for (const damaged of [false, true]) {
      const context = `holes=${holes}, scanner damaged=${damaged}`
      const originalRun = execute(executable, [String(holes), damaged ? '1' : '0'])
      const c = JSON.parse(originalRun.stderr)
      const game = startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const q of row)
        Object.assign(q, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      Object.assign(game.galaxy[3][3], { klingons: 1, scanned: 100 })
      Object.assign(game.galaxy[2][3], { stars: 9, holes, scanned: 9 })
      Object.assign(game, {
        quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: [{ x: 0, y: 5, power: 250 }], baseLocations: [], baseAttacks: [],
        pendingBaseLosses: [], pendingSystemLosses: [], systemDistresses: [], klingons: 1,
        stardate: 3200, startDate: 3200, timeLeft: 10,
        supernovaAt: 3300, tractorAt: 3300, baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300,
      })
      game.sectors[5][5] = 'E'
      game.sectors[0][5] = 'K'
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      if (damaged) game.deviceRepairs.shortScan = 3300
      serializeMission(game)
      const draws = [0, 0, 0.5, 0.5]
      let used = 0
      const messages = engine.moveKlingons(game, () => {
        assert.ok(used < draws.length, context)
        return draws[used++]
      }, 'before', 'old', game.sector, new Map([[game.enemies[0], 5]]))
      const webEscaped = holes === 89
      assert.deepEqual([c.local, c.target, c.enemies], [0, 1, 0], context)
      assert.deepEqual([game.galaxy[3][3].klingons, game.galaxy[2][3].klingons, game.enemies.length],
        webEscaped ? [0, 1, 0] : [1, 0, 1], context)
      assert.deepEqual([c.localChart, c.targetChart], damaged ? [100, 9] : [0, 109], context)
      assert.deepEqual([game.galaxy[3][3].scanned, game.galaxy[2][3].scanned],
        !damaged && webEscaped ? [0, 109] : [100, 9], context)
      assert.equal(originalRun.stdout, damaged ? '' : 'Klingon at 0,5 escapes to quadrant 2,3\n', context)
      assert.deepEqual(messages, !damaged && webEscaped ? ['Klingon at 0,5 escapes to quadrant 2,3.'] : [], context)
      assert.equal(c.draws, 4, context)
      assert.equal(used, 4, context)
      serializeMission(game)
    }
    t.diagnostic('Four synthetic cases compare enemy escape, chart updates, scanner condition and draws')
  } finally {
    for (const file of [executable, instrumented]) {
      try { unlinkSync(file) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(directory)
  }
})
