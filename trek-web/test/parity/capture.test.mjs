import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')
const gameSource = resolve(here, '../../src/game.ts')

function execute(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('capture guards, selection, thresholds, captives and final-enemy wins', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-capture-'))
  const executable = join(directory, 'original')
  const instrumented = join(directory, 'game.ts')
  try {
    const sources = ['capture.c', 'kill.c', 'win.c', 'score.c', 'damaged.c', 'out.c',
      'schedule.c', 'systemname.c', 'externs.c']
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'capture-original.c'),
      ...sources.map(source => join(original, source)), '-lm'])
    const source = readFileSync(gameSource, 'utf8')
    const start = source.indexOf('function finishTimedAction(')
    const end = source.indexOf('\nfunction moveKlingons(', start)
    if (start < 0 || end < 0 || source.indexOf('\nfunction ', start) !== end ||
        source.indexOf('function finishTimedAction(', start + 1) !== -1) {
      throw new Error('Cannot locate the timed-action function for capture isolation')
    }
    const replacement = `export let auditElapsed: number | null = null
export function resetAuditElapsed() { auditElapsed = null }
function finishTimedAction(_game: Game, message: string | ((elapsed: number) => string), elapsed: number, ..._args: unknown[]): string {
  auditElapsed = elapsed
  return typeof message === 'string' ? message : message(elapsed)
}
`
    writeFileSync(instrumented, source.slice(0, start) + replacement + source.slice(end))
    const engine = await import(pathToFileURL(instrumented).href)
    let cases = 0, wins = 0, surrenders = 0, refusals = 0, timeDifferences = 0, maxTimeDifference = 0

    function compare({ cloak, radio, local, remote, energy, brig, draws }) {
      const key = JSON.stringify({ cloak, radio, local, remote, energy, brig, draws })
      const originalResult = execute(executable, [cloak, radio, local, remote, energy, brig, draws.join(',')].map(String))
      const c = JSON.parse(originalResult.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const quadrant of row) {
        Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      }
      game.galaxy[3][3].klingons = local
      game.galaxy[3][3].scanned = 100 * local
      game.galaxy[0][0].klingons = remote
      const positions = [[4, 5], [5, 7], [8, 5]], powers = [50, 100, 250]
      Object.assign(game, {
        quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: positions.slice(0, local).map(([x, y], i) => ({ x, y, power: powers[i] })),
        baseLocations: [], baseAttacks: [], systemDistresses: [], klingons: local + remote,
        klingonsKilled: 0, energy, crew: 387, brigSpace: brig, cloaked: Boolean(cloak),
        docked: false, shieldsUp: false, stardate: 3200, startDate: 3200, timeLeft: 100,
        won: false, lost: null,
      })
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      if (radio) game.deviceRepairs.radio = 3201
      game.sectors[5][5] = 'E'
      for (const enemy of game.enemies) game.sectors[enemy.x][enemy.y] = 'K'
      let used = 0
      engine.resetAuditElapsed()
      const output = engine.command(game, 'capture', () => {
        assert.ok(used < draws.length, `Web random stream exhausted: ${key}`)
        return draws[used++]
      })
      const elapsed = engine.auditElapsed
      const web = {
        won: game.won, free: elapsed === null && !game.won, time: elapsed ?? (game.won ? 0.05 : 0),
        klingons: game.klingons, killed: game.klingonsKilled, brig: game.brigSpace,
        timeLeft: game.timeLeft, chart: game.galaxy[3][3].scanned, draws: used, enemies: game.enemies,
      }
      const { timeLeft: webTime, ...webRest } = web
      const { timeLeft: originalTime, ...originalRest } = c
      assert.deepEqual(webRest, originalRest, key)
      if (webTime !== originalTime) {
        const difference = Math.abs(webTime - originalTime)
        assert.ok(difference < 1e-10, `${key}: time difference ${difference}`)
        timeDifferences++
        maxTimeDifference = Math.max(maxTimeDifference, difference)
      }
      assert.equal(output.includes('surrenders'), originalResult.stdout.includes('surrenders'), key)
      if (cloak) {
        assert.match(originalResult.stdout, /communications out when cloaked/, key)
        assert.match(output, /communications are unavailable while cloaked/, key)
      } else if (radio) {
        assert.match(originalResult.stdout, /subspace radio is damaged/, key)
        assert.match(output, /Subspace radio is damaged/, key)
      } else if (local === 0) {
        assert.match(originalResult.stdout, /Getting no response/, key)
        assert.match(output, /Getting no response/, key)
      } else if (game.klingonsKilled) {
        const available = Math.floor(draws.at(-1) * 200)
        const captured = Math.min(available, brig)
        assert.ok(originalResult.stdout.includes(`${captured} captives taken`), key)
        assert.ok(output.includes(`${available} enemy crew available; ${captured} captives taken`), key)
        assert.equal(originalResult.stdout.includes('commit suicide'), available > 0, key)
      } else {
        assert.match(originalResult.stdout, /Fat chance/, key)
        assert.match(output, /refuses to surrender/, key)
      }
      if (game.won) wins++
      if (output.includes('surrenders')) surrenders++
      if (output.includes('refuses')) refusals++
      cases++
    }

    for (let cloak = 0; cloak <= 1; cloak++) for (let radio = 0; radio <= 1; radio++) {
      for (let local = 0; local <= 3; local++) {
        if (!cloak && !radio && local > 0) continue
        compare({ cloak, radio, local, remote: 1, energy: 3200, brig: 200, draws: [] })
      }
    }
    const powers = [50, 100, 250]
    for (let local = 1; local <= 3; local++) for (let selected = 0; selected < local; selected++) {
      for (const remote of [0, 1]) for (const energy of [100, 1000, 3200, 5000]) {
        const chance = Math.trunc(250 * energy / (powers[selected] * local) * 0.0035)
        const indices = chance > 0 ? [chance - 1, chance] : [0]
        for (const roll of indices) for (const brig of [0, 1, 100, 199, 200, 400]) {
          for (const crew of roll < chance ? [0, 1, 199] : [0]) {
            const draws = [...(local > 1 ? [(selected + 0.5) / local] : []), (roll + 0.25) / 100]
            if (roll < chance) draws.push((crew + 0.25) / 200)
            compare({ cloak: 0, radio: 0, local, remote, energy, brig, draws })
          }
        }
      }
    }
    t.diagnostic(`${cases} cases: ${surrenders} surrenders, ${refusals} refusals, ${wins} wins; ` +
      `${timeDifferences} time-rounding differences, maximum ${maxTimeDifference}`)
  } finally {
    for (const file of [executable, instrumented]) {
      try { unlinkSync(file) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(directory)
  }
})
