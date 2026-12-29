import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { command, startSeededMission } from '../../src/game.ts'
import { serializeMission } from '../../src/save.ts'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')

function execute(program, args) {
  const result = spawnSync(program, args.map(String), { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('time expiry against repairs and snapshots during short rests', t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-deadline-'))
  const executable = join(directory, 'original')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'deadline-original.c'),
      ...['events.c', 'damaged.c', 'schedule.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    let cases = 0
    for (const mode of ['none', 'repair', 'snapshot', 'repair-first', 'snapshot-first'])
      for (const duration of [0.125, 0.25, 0.375, 0.5])
        for (const remaining of [0.125, 0.25, 0.375, 0.5])
          for (const offset of mode === 'none' ? [0.0625] : [0.0625, 0.125, 0.25, 0.375, 0.5, 0.625]) {
            const key = `${mode},duration=${duration},remaining=${remaining},offset=${offset}`
            const result = execute(executable, [mode, duration, remaining, offset])
            const c = JSON.parse(result.stderr)
            const hasRepair = mode === 'repair' || mode.endsWith('-first')
            const hasSnapshot = mode === 'snapshot' || mode.endsWith('-first')
            const eventProcessed = mode !== 'none' && offset < duration && offset < remaining
            const stop = mode !== 'none' && offset < duration && offset >= remaining ? offset : duration
            assert.equal(c.lost, remaining <= duration, key)
            assert.equal(c.date, 3200 + stop, key)
            assert.equal(c.repairPending, hasRepair && !eventProcessed, key)
            assert.equal(c.snapshot, hasSnapshot && eventProcessed, key)
            const game = startSeededMission('short', 'novice', 7).game
            for (const row of game.galaxy) for (const quadrant of row)
              Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
            game.galaxy[0][0].klingons = 1
            Object.assign(game, {
              quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
              enemies: [], baseLocations: [], baseAttacks: [], systemDistresses: [], klingons: 1,
              energy: 5000, shields: 1500, shieldsUp: false, cloaked: false, docked: false,
              stardate: 3200, startDate: 3200, timeLeft: remaining, lifeSupportReserves: 10,
              torpedoRepairAt: null, warpRepairAt: null, supernovaAt: 3300, tractorAt: 3300,
              baseAttackAt: 3300, systemDistressAt: 3300,
              snapshotAt: hasSnapshot ? 3200 + offset : 3300,
              snapshotTaken: false, won: false, lost: null,
            })
            game.sectors[5][5] = 'E'
            for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
            if (hasRepair) game.deviceRepairs.phasers = 3200 + offset
            let draws = 0
            const output = command(game, `rest ${duration} yes`, () => { draws++; return 0.5 })
            assert.equal(game.lost === 'time', c.lost, key)
            assert.equal(game.stardate, c.date, key)
            assert.equal(game.timeLeft, c.timeLeft, key)
            assert.equal(game.deviceRepairs.phasers !== null, c.repairPending, key)
            assert.equal(game.snapshotTaken, c.snapshot, key)
            assert.equal(draws, c.draws, key)
            assert.equal(output.includes('Phasers repairs complete.'), result.stdout.includes('repair work on the phasers finished.'), key)
            assert.equal(output.includes('Phasers repairs complete.'), hasRepair && eventProcessed, key)
            cases++
          }
    t.diagnostic(`${cases} synthetic short rests compare expiry, repair, snapshot, messages and draw counts`)

    for (const remaining of [0, 0.125]) for (const duration of [0, -0.125]) {
      const result = execute(executable, ['none', duration, remaining, 0.0625])
      const c = JSON.parse(result.stderr)
      const game = startSeededMission('short', 'novice', 7).game
      game.timeLeft = remaining
      const date = game.stardate
      const output = command(game, `rest ${duration} yes`, () => { throw new Error('Unexpected random draw') })
      assert.equal(c.lost, false)
      assert.equal(c.date, 3200)
      assert.equal(c.timeLeft, remaining)
      assert.equal(output, 'Rest duration must be a positive number.')
      assert.equal(game.stardate, date)
    }

    const result = execute(executable, ['none', 0.125, 0, 0.0625])
    const c = JSON.parse(result.stderr)
    const game = startSeededMission('short', 'novice', 7).game
    assert.doesNotThrow(() => serializeMission(game))
    game.timeLeft = 0
    assert.throws(() => serializeMission(game), /Current mission state is invalid/)
    const date = game.stardate
    assert.equal(command(game, 'rest 0.125 yes', () => { throw new Error('Unexpected random draw') }),
      'Rest duration is too large.')
    assert.equal(game.stardate, date)
    assert.equal(c.lost, true)
    assert.equal(c.date, 3200.125)
    t.diagnostic('Five synthetic zero-resource/nonpositive-duration cases compare guarded and invalid starting states')
  } finally {
    try { unlinkSync(executable) } catch (error) { if (error.code !== 'ENOENT') throw error }
    rmdirSync(directory)
  }
})
