import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { command, deviceNames, startSeededMission } from '../../src/game.ts'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')
const devices = [
  ['warpRepairAt', 'warp drive', 'Scotty reports warp engine repairs complete.'],
  ['shortScan', 'S.R. scanners', `${deviceNames.shortScan} repairs complete.`],
  ['longScan', 'L.R. scanners', `${deviceNames.longScan} repairs complete.`],
  ['phasers', 'phasers', `${deviceNames.phasers} repairs complete.`],
  ['torpedoRepairAt', 'photon tubes', 'Scotty reports torpedo tube repairs complete.'],
  ['impulse', 'impulse engines', `${deviceNames.impulse} repairs complete.`],
  ['shields', 'shield control', `${deviceNames.shields} repairs complete.`],
  ['computer', 'computer', `${deviceNames.computer} repairs complete.`],
  ['radio', 'subspace radio', `${deviceNames.radio} repairs complete.`],
  ['lifeSupport', 'life support', `${deviceNames.lifeSupport} repairs complete.`],
  ['navigation', 'navigation system', `${deviceNames.navigation} repairs complete.`],
  ['cloak', 'cloaking device', `${deviceNames.cloak} repairs complete.`],
  ['transporter', 'transporter', `${deviceNames.transporter} repairs complete.`],
  ['shuttle', 'shuttlecraft', `${deviceNames.shuttle} repairs complete.`],
]

function execute(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('repair pair order and action-end boundaries', t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-repairs-'))
  const executable = join(directory, 'original')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'repairs-original.c'),
      ...['events.c', 'damaged.c', 'schedule.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    let cases = 0, orderDifferences = 0
    for (let a = 0; a < devices.length; a++) for (let b = a + 1; b < devices.length; b++)
      for (const [first, second] of [[a, b], [b, a]]) for (const offset of [0.05, 0.1, 0.15]) {
        const key = `${first},${second},${offset}`
        const result = execute(executable, [first, second, offset].map(String))
        const c = JSON.parse(result.stderr)
        const game = startSeededMission('short', 'novice', 7).game
        for (const row of game.galaxy) for (const quadrant of row)
          Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
        game.galaxy[0][0].klingons = 1
        Object.assign(game, {
          quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
          enemies: [], baseLocations: [], baseAttacks: [], systemDistresses: [], klingons: 1,
          energy: 5000, shields: 1500, shieldsUp: false, cloaked: false, docked: false,
          stardate: 3200, startDate: 3200, timeLeft: 10, lifeSupportReserves: 5,
          navigationUncalibrated: false, torpedoRepairAt: null, warpRepairAt: null,
          supernovaAt: 3300, tractorAt: 3300, baseAttackAt: 3300,
          systemDistressAt: 3300, snapshotAt: 3300, won: false, lost: null,
        })
        game.sectors[5][5] = 'E'
        for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
        for (const index of [first, second]) {
          const field = devices[index][0]
          if (field === 'warpRepairAt' || field === 'torpedoRepairAt') game[field] = 3200 + offset
          else game.deviceRepairs[field] = 3200 + offset
        }
        const output = command(game, 'rest 0.1', () => { throw new Error(`Unexpected random draw: ${key}`) })
        const pending = devices.map(([field]) =>
          field === 'warpRepairAt' || field === 'torpedoRepairAt'
            ? game[field] !== null : game.deviceRepairs[field] !== null)
        assert.deepEqual(pending, c.pending, key)
        assert.equal(game.stardate, c.date, key)
        assert.ok(Math.abs(game.timeLeft - c.timeLeft) < 1e-10, key)
        assert.ok(Math.abs(game.lifeSupportReserves - c.reserves) < 1e-10, key)
        assert.equal(game.navigationUncalibrated, c.navigationUncalibrated, key)
        const cOrder = [...result.stdout.matchAll(/reports repair work on the (.+?) finished\./g)]
          .map(match => devices.findIndex(([, name]) => name === match[1]))
        const webOrder = devices.map(([, , message], index) => ({ index, position: output.indexOf(message) }))
          .filter(item => item.position >= 0).sort((x, y) => x.position - y.position).map(item => item.index)
        const completed = offset < 0.1 ? [first, second] : []
        assert.deepEqual(cOrder, completed, key)
        assert.deepEqual([...webOrder].sort((x, y) => x - y), [...completed].sort((x, y) => x - y), key)
        if (cOrder.join(',') !== webOrder.join(',')) orderDifferences++
        cases++
      }
    assert.equal(orderDifferences, 91)
    t.diagnostic(`${cases} synthetic cases; ${orderDifferences} equal-date ordering differences (M07)`)

    const start = 2032, originalRepair = 2032.0536101503226, webRepair = 2032.0536101503228
    const duration = webRepair - start
    const result = execute(executable, [4, 3, originalRepair, 2100, start, duration].map(String))
    const c = JSON.parse(result.stderr)
    const game = startSeededMission('short', 'novice', 7).game
    for (const row of game.galaxy) for (const quadrant of row)
      Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
    game.galaxy[0][0].klingons = 1
    Object.assign(game, {
      quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
      enemies: [], baseLocations: [], baseAttacks: [], systemDistresses: [], klingons: 1,
      energy: 5000, shields: 1500, shieldsUp: false, cloaked: false, docked: false,
      stardate: start, startDate: 2000, timeLeft: 10, lifeSupportReserves: 10,
      torpedoRepairAt: webRepair, warpRepairAt: null, supernovaAt: 2100,
      tractorAt: 2100, baseAttackAt: 2100, systemDistressAt: 2100, snapshotAt: 2100,
      won: false, lost: null,
    })
    game.sectors[5][5] = 'E'
    for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
    game.deviceRepairs.phasers = 2100
    const output = command(game, `rest ${duration}`, () => { throw new Error('Unexpected random draw') })
    assert.equal(c.date, webRepair)
    assert.equal(game.stardate, webRepair)
    assert.equal(c.pending[4], false)
    assert.equal(game.torpedoRepairAt, webRepair)
    assert.match(result.stdout, /photon tubes finished/)
    assert.doesNotMatch(output, /torpedo tube repairs complete/)
    t.diagnostic('A later rest ending at the M61 web repair date completes only the earlier C repair')
  } finally {
    try { unlinkSync(executable) } catch (error) { if (error.code !== 'ENOENT') throw error }
    rmdirSync(directory)
  }
})
