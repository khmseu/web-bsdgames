import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { startMission } from '../../src/game.ts'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')

function execute(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('fresh setup parameters and briefing across lengths and skills', t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-setup-'))
  const executable = join(directory, 'original')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable,
      join(here, 'setup-original.c'),
      ...['setup.c', 'schedule.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    const lengths = ['short', 'medium', 'long']
    const skills = ['novice', 'fair', 'good', 'expert', 'commodore', 'impossible']
    let cases = 0, signedOverflow = 0
    for (const [li, length] of lengths.entries()) for (const [si, skill] of skills.entries())
      for (let index = 1; index <= 16; index++) {
        const seed = Math.imul(index, 2246822519) >>> 0
        const context = `${length}, ${skill}, seed=${seed}`
        const result = execute(executable, [li, si, seed].map(String))
        const c = JSON.parse(result.stderr)
        let state = seed
        const random = () => {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0
          return state / 0x100000000
        }
        const { game, briefing, openingReport } = startMission(length, skill, random)
        assert.deepEqual({
          bases: game.baseLocations.length, klingons: game.klingons, date: game.startDate, time: game.timeLeft,
          energy: game.energy, shields: game.shields, torpedoes: game.torpedoes, crew: game.crew,
          brig: game.brigSpace, reserves: game.lifeSupportReserves, power: game.klingonPower, shieldsUp: game.shieldsUp,
        }, {
          bases: c.bases, klingons: c.klingons, date: c.date, time: c.time,
          energy: c.energy, shields: c.shields, torpedoes: c.torpedoes, crew: c.crew,
          brig: c.brig, reserves: c.reserves, power: c.power, shieldsUp: c.shieldsUp,
        }, context)
        const locations = c.locations.map(location => location.join(',')).join(', ')
        assert.equal(result.stdout, `${c.klingons} Klingons\n${c.bases} starbase${c.bases > 1 ? 's' : ''} at ${locations}\nIt takes ${c.power} units to kill a Klingon\n`, context)
        assert.equal(briefing, `Mission initialized. ${game.klingons} Klingons remain.\nStarbases: ${game.baseLocations.map(location => location.join(',')).join('; ')}.\nInitial Klingon power: ${game.klingonPower} units.`, context)
        assert.equal(c.order, 'ISA', context)
        assert.equal(c.free, false, context)
        assert.deepEqual(openingReport, [], context)
        assert.equal(c.validGalaxy, true, context)
        assert.equal(c.galaxyKlingons, c.klingons, context)
        assert.equal(c.galaxyBases, c.bases, context)
        assert.equal(c.systems, 31, context)
        assert.deepEqual(c.start, c.locations[0], context)
        assert.equal(new Set(c.locations.map(location => location.join(','))).size, c.bases, context)
        assert.deepEqual(game.quadrant, game.baseLocations[0], context)
        assert.equal(game.galaxy.flat().reduce((sum, q) => sum + q.klingons, 0), game.klingons, context)
        assert.equal(game.galaxy.flat().filter(q => q.system !== null).length, 31, context)
        const firstDraw = ((Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000
        if (skill === 'impossible' && length === 'long' && Math.floor(84 * (firstDraw + 0.75)) > 127) {
          assert.equal(c.klingons, 120, context)
          signedOverflow++
        }
        cases++
      }
    assert.ok(signedOverflow > 0)
    t.diagnostic(`${cases} synthetic setups, including ${signedOverflow} signed-overflow samples; sector placement, scan and attack are stubbed in C`)
  } finally {
    try { unlinkSync(executable) } catch (error) { if (error.code !== 'ENOENT') throw error }
    rmdirSync(directory)
  }
})
