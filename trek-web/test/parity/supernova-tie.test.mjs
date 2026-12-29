import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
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

test('radio repair and remote supernova event ordering', t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-supernova-tie-'))
  const executable = join(directory, 'original')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'supernova-tie-original.c'),
      ...['events.c', 'snova.c', 'damaged.c', 'schedule.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    let cases = 0, differences = 0
    for (const [radioOffset, supernovaOffset] of [[0.04, 0.05], [0.05, 0.04], [0.05, 0.05],
      [0.1, 0.1], [0.05, 0.1], [0.1, 0.05]]) for (const repairFirst of [0, 1]) {
      const key = `${radioOffset},${supernovaOffset},${repairFirst}`
      const result = execute(executable, [repairFirst, radioOffset, supernovaOffset].map(String))
      const c = JSON.parse(result.stderr)
      const game = startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const quadrant of row)
        Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      game.galaxy[0][0].stars = 1
      game.galaxy[7][7].klingons = 1
      Object.assign(game, {
        quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: [], baseLocations: [], baseAttacks: [], systemDistresses: [], klingons: 1,
        energy: 5000, shields: 1500, shieldsUp: false, cloaked: false, docked: false,
        stardate: 3200, startDate: 3200, timeLeft: 10, lifeSupportReserves: 10,
        torpedoRepairAt: null, warpRepairAt: null, supernovaAt: 3200 + supernovaOffset,
        tractorAt: 3300, baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300,
        won: false, lost: null,
      })
      game.sectors[5][5] = 'E'
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      game.deviceRepairs.radio = 3200 + radioOffset
      const draws = [0, 0, 0.5]
      let used = 0
      const output = command(game, 'rest 0.1', () => {
        assert.ok(used < draws.length, `Unexpected random draw: ${key}`)
        return draws[used++]
      })
      const due = supernovaOffset < 0.1
      const originalReports = result.stdout.includes('Starfleet Command reports a supernova')
      const webReports = output.includes('Starfleet reports a supernova')
      const repairEarlier = radioOffset < supernovaOffset
      const originalReportsExpected = due && (repairEarlier ||
        radioOffset === supernovaOffset && repairFirst === 1)
      const webReportsExpected = due && repairEarlier
      assert.equal(originalReports, originalReportsExpected, key)
      assert.equal(webReports, webReportsExpected, key)
      assert.equal(c.chart, originalReports ? 1000 : null, key)
      assert.equal(game.galaxy[0][0].scanned, webReports ? 1000 : null, key)
      assert.equal(c.stars, due ? -1 : 1, key)
      assert.equal(game.galaxy[0][0].stars, c.stars, key)
      assert.equal(game.deviceRepairs.radio !== null, c.radioPending, key)
      assert.equal(game.stardate, c.date, key)
      assert.ok(Math.abs(game.timeLeft - c.timeLeft) < 1e-10, key)
      assert.equal(c.draws, due ? 3 : 0, key)
      assert.equal(used, due ? 2 : 0, key)
      if (originalReports !== webReports) differences++
      cases++
    }
    assert.equal(differences, 1)
    t.diagnostic(`${cases} synthetic cases; ${differences} tied-order chart/report difference (M64)`)
  } finally {
    try { unlinkSync(executable) } catch (error) { if (error.code !== 'ENOENT') throw error }
    rmdirSync(directory)
  }
})
