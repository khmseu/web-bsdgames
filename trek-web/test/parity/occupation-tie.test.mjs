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

test('radio repair and system occupation ordering during rest', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-occupation-tie-'))
  const executable = join(directory, 'original')
  const instrumented = join(directory, 'game.ts')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'occupation-tie-original.c'),
      ...['events.c', 'damaged.c', 'dumpssradio.c', 'schedule.c', 'systemname.c', 'kill.c', 'externs.c']
        .map(file => join(original, file)), '-lm'])
    let cases = 0, staleSlots = 0, interrupted = 0, contactDifferences = 0
    let followupGame
    for (const [radioOffset, occupationOffset] of [[0.04, 0.05], [0.05, 0.04], [0.05, 0.05],
      [0.1, 0.1], [0.05, 0.1], [0.1, 0.05]])
      for (const repairFirst of [0, 1]) for (const stop of [false, true]) {
        const key = `${radioOffset},${occupationOffset},repairFirst=${repairFirst},stop=${stop}`
        const result = execute(executable, [repairFirst, radioOffset, occupationOffset].map(String))
        const c = JSON.parse(result.stderr)
        const game = startSeededMission('short', 'novice', 7).game
        for (const row of game.galaxy) for (const quadrant of row)
          Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
        Object.assign(game.galaxy[0][0], { stars: 1, klingons: 1, system: 'Talos IV' })
        Object.assign(game, {
          quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
          enemies: [], baseLocations: [], baseAttacks: [], klingons: 1,
          systemDistresses: [{ quadrant: [0, 0], system: 'Talos IV',
            nextAt: 3200 + occupationOffset, occupied: false, reported: false }],
          energy: 5000, shields: 1500, shieldsUp: false, cloaked: false, docked: false,
          stardate: 3200, startDate: 3200, timeLeft: 10, lifeSupportReserves: 10,
          torpedoRepairAt: null, warpRepairAt: null, supernovaAt: 3300, tractorAt: 3300,
          baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300, won: false, lost: null,
        })
        game.sectors[5][5] = 'E'
        for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
        game.deviceRepairs.radio = 3200 + radioOffset
        let draws = 0
        const output = command(game, `rest 0.1${stop ? ' stop' : ''}`, () => { draws++; return 0.5 })
        const radioDue = radioOffset < 0.1
        const cOccupied = occupationOffset < 0.1
        const webInterrupted = stop && radioDue
        const webOccupied = cOccupied && (!webInterrupted || occupationOffset < radioOffset)
        const cContact = cOccupied && radioDue && (radioOffset < occupationOffset ||
          radioOffset === occupationOffset && repairFirst === 1)
        const webContact = webOccupied && radioDue && radioOffset < occupationOffset
        assert.equal(c.occupied, cOccupied, key)
        assert.equal(game.systemDistresses[0].occupied, webOccupied, key)
        assert.equal(c.radioPending, !radioDue, key)
        assert.equal(game.deviceRepairs.radio !== null, !radioDue, key)
        assert.equal(game.systemDistresses[0].reported, radioDue, key)
        assert.equal(c.hidden, !cContact, key)
        const cRepair = 'Uhura reports repair work on the subspace radio finished.'
        const webRepair = 'Subspace radio repairs complete.'
        assert.equal(result.stdout.includes(cRepair), radioDue, key)
        assert.equal(output.includes(webRepair), radioDue, key)
        assert.equal(result.stdout.includes("We've lost contact with starsystem Talos IV"), cContact, key)
        assert.equal(result.stdout.includes('Starsystem Talos IV in quadrant 0,0 is distressed'), false, key)
        assert.equal(output.includes('Starsystem Talos IV in quadrant 0,0 is distressed.'), radioDue, key)
        assert.equal(output.includes('Starfleet has lost contact with starsystem Talos IV'), webContact, key)
        if (cContact) assert.ok(result.stdout.indexOf(cRepair) < result.stdout.indexOf("We've lost contact"), key)
        if (webContact) assert.ok(output.indexOf(webRepair) < output.indexOf('Starfleet has lost contact'), key)
        assert.equal(c.date, 3200.1, key)
        assert.equal(game.stardate, 3200 + (webInterrupted ? radioOffset : 0.1), key)
        assert.ok(Math.abs(c.timeLeft - 9.9) < 1e-10, key)
        assert.ok(Math.abs(game.timeLeft - (10 - (webInterrupted ? radioOffset : 0.1))) < 1e-10, key)
        assert.equal(c.draws, cOccupied ? 1 : 0, key)
        assert.equal(draws, webOccupied ? 1 : 0, key)
        assert.equal(c.nextAt, 3200 + occupationOffset + (cOccupied ? 1 : 0), key)
        assert.equal(game.systemDistresses[0].nextAt, 3200 + occupationOffset + (webOccupied ? 1 : 0), key)
        const stale = cOccupied && repairFirst === 1 && radioDue &&
          radioOffset <= occupationOffset
        assert.equal(c.systemSlot !== c.eventSlot, stale, key)
        if (stale) staleSlots++
        if (webInterrupted) interrupted++
        if (cContact !== webContact) contactDifferences++
        if (repairFirst === 1 && radioOffset === 0.04 && occupationOffset === 0.05 && !stop)
          followupGame = structuredClone(game)
        cases++
      }
    assert.ok(followupGame)
    const result = execute(executable, ['1', '0.04', '0.05', 'followup'])
    const c = JSON.parse(result.stderr)
    assert.deepEqual(c.followup, {
      name: 'Deneb VII', repairPending: false, reproductionPending: true, systemCleared: true,
    })
    assert.match(result.stdout, /Distress call for Deneb VII invalidated/)
    const source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    const marker = 'function destroySystem('
    assert.equal(source.split(marker).length, 2, 'Expected one system-destruction function')
    writeFileSync(instrumented, source.replace(marker, `export ${marker}`))
    const engine = await import(pathToFileURL(instrumented).href)
    followupGame.quadrant = [0, 0]
    followupGame.sector = [5, 5]
    followupGame.sectors = Array.from({ length: 10 }, () => Array(10).fill('.'))
    followupGame.sectors[5][5] = 'E'
    followupGame.sectors[5][6] = '@'
    followupGame.deviceRepairs.phasers = followupGame.stardate + 1
    const message = engine.destroySystem(followupGame, 5, 6)
    assert.match(message, /Inhabited starsystem Talos IV at 5,6 destroyed/)
    assert.match(message, /Distress call for Talos IV nullified/)
    assert.equal(followupGame.deviceRepairs.phasers, followupGame.stardate + 1)
    assert.equal(followupGame.systemDistresses.length, 0)
    assert.equal(followupGame.galaxy[0][0].system, null)
    t.diagnostic(`${cases} synthetic cases; ${staleSlots} stale slot references, ` +
      `${interrupted} web interruptions, ${contactDifferences} lost-contact report differences; ` +
      'one stale-slot destruction follow-up')
  } finally {
    for (const file of [executable, instrumented]) {
      try { unlinkSync(file) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(directory)
  }
})
