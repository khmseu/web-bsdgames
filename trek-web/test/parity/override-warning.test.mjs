import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')

function execute(program, args) {
  const result = spawnSync(program, args.map(String), { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('emergency override warning choices against actual original movement', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-override-warning-'))
  try {
    const executable = join(directory, 'original')
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'override-warning-original.c'),
      ...['autover.c', 'warp.c', 'move.c', 'checkcond.c', 'damaged.c', 'schedule.c', 'externs.c']
        .map(file => join(original, file)), '-lm'])
    let source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    const marker = 'function emergencyOverride('
    assert.equal(source.split(marker).length, 2)
    source = source.replace(marker, `export ${marker}`)
    const start = source.indexOf('function klingonAttack(')
    const end = source.indexOf('\nfunction rest(', start)
    assert.ok(start >= 0 && end > start && source.indexOf('\nfunction ', start) === end)
    source = source.slice(0, start) + 'function klingonAttack(..._args: unknown[]): string[] { return [] }\n' + source.slice(end)
    const instrumented = join(directory, 'game.ts')
    writeFileSync(instrumented, source)
    const engine = await import(pathToFileURL(instrumented).href)
    const cases = [
      [5000, 10, [0, 0], 0, false],
      [5000, 0.1, [0, 0], 1, true],
      [5000, 0.1, [1, 0], 1, false],
      [100, 10, [0, 0], 1, true],
      [100, 10, [1, 0], 1, false],
      [100, 0.01, [0, 0], 1, true],
      [100, 0.01, [1, 0], 2, true],
      [100, 0.01, [1, 1], 2, false],
    ]
    for (const [energy, timeLeft, answers, prompts, lost] of cases) {
      const key = `${energy},${timeLeft},${answers}`
      const result = execute(executable, [energy, timeLeft, ...answers])
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const quadrant of row)
        Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      game.galaxy[3][3].stars = -1
      game.galaxy[7][7].klingons = 1
      Object.assign(game, {
        quadrant: [3, 3], sector: [5, 8], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: [], baseLocations: [], baseAttacks: [], systemDistresses: [], klingons: 1,
        energy, shields: 1500, shieldsUp: false, cloaked: false, docked: false, crew: 387,
        stardate: 3200, startDate: 3200, timeLeft, lifeSupportReserves: 10,
        torpedoRepairAt: null, warpRepairAt: null, supernovaAt: 3300, tractorAt: 3300,
        baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300, won: false, lost: null,
      })
      game.sectors[5][8] = 'E'
      game.deviceRepairs = engine.newDeviceRepairs()
      const values = [0.5, 0.25, 0.99]
      let draws = 0
      const output = engine.emergencyOverride(game, () => {
        assert.ok(draws < values.length, `Unexpected random draw: ${key}`)
        return values[draws++]
      })
      assert.equal(c.prompts, prompts, key)
      assert.equal(c.loss, lost ? 6 : 0, key)
      assert.equal(result.stdout.includes('remaining energy'), energy === 100, key)
      assert.equal(result.stdout.includes('remaining time'),
        timeLeft < 1 && (energy !== 100 || answers[0] === 1), key)
      assert.equal(game.lost, null, key)
      assert.equal(game.warp, c.warp, key)
      assert.equal(draws, 3, key)
      assert.equal(c.draws, lost ? 2 : 3, key)
      assert.match(output, /emergency override attempts to escape/)
      assert.doesNotMatch(output, /Warning:/)
      if (lost) {
        assert.deepEqual(c.quadrant, [3, 3], key)
        assert.notDeepEqual(game.quadrant, c.quadrant, key)
        assert.equal(c.energy, energy, key)
      } else {
        assert.deepEqual(game.quadrant, c.quadrant, key)
        assert.deepEqual(game.sector, c.sector, key)
        assert.equal(game.energy, c.energy, key)
      }
    }
    t.diagnostic('Eight synthetic overrides cover absent, energy, time and combined warning decisions (M30)')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
