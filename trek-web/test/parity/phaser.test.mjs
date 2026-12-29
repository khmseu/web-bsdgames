import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')

function execute(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('phaser guards and isolated automatic and manual firing', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-phaser-'))
  const executable = join(directory, 'original')
  const instrumented = join(directory, 'game.ts')
  try {
    const sources = ['phaser.c', 'attack.c', 'kill.c', 'win.c', 'score.c', 'damaged.c', 'out.c',
      'schedule.c', 'systemname.c', 'externs.c']
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'phaser-original.c'),
      ...sources.map(source => join(original, source)), '-lm'])
    const source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    const start = source.indexOf('function klingonAttack(')
    const end = source.indexOf('\nfunction rest(', start)
    if (start < 0 || end < 0 || source.indexOf('\nfunction ', start) !== end ||
        source.indexOf('function klingonAttack(', start + 1) !== -1) {
      throw new Error('Cannot locate the attack function for phaser isolation')
    }
    const replacement = `export let auditAttackCalled = false
export function resetAuditAttack() { auditAttackCalled = false }
function klingonAttack(..._args: unknown[]): string[] { auditAttackCalled = true; return [] }
`
    writeFileSync(instrumented, source.slice(0, start) + replacement + source.slice(end))
    const engine = await import(pathToFileURL(instrumented).href)
    let cases = 0, wins = 0, shots = 0, timeDifferences = 0, maxTimeDifference = 0
    let guardDifferences = 0, manualFallbacks = 0

    function compare({ manual, local, remote, units, course, spread, sample, scanner, docked, damaged, shields, cloak, computer = 0, banks = [] }) {
      const key = JSON.stringify({ manual, local, remote, units, course, spread, sample, scanner, docked, damaged, shields, cloak, computer, banks })
      const result = execute(executable, [manual, local, remote, units, course, spread, sample, scanner, docked, damaged | computer << 1, shields, cloak, ...banks.flat()].map(String))
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const quadrant of row)
        Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      game.galaxy[3][3].klingons = local; game.galaxy[3][3].scanned = 100 * local
      game.galaxy[0][0].klingons = remote
      const positions = [[4, 5], [5, 7], [8, 5]], powers = [50, 100, 250]
      Object.assign(game, {
        quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: positions.slice(0, local).map(([x, y], i) => ({ x, y, power: powers[i] })),
        baseLocations: [], baseAttacks: [], systemDistresses: [], klingons: local + remote,
        klingonsKilled: 0, energy: 5000, crew: 387, cloaked: Boolean(cloak), docked: Boolean(docked),
        shieldsUp: Boolean(shields), stardate: 3200, startDate: 3200, timeLeft: 100, won: false, lost: null,
      })
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      if (scanner) game.deviceRepairs.shortScan = 3201
      if (damaged) game.deviceRepairs.phasers = 3201
      if (computer) game.deviceRepairs.computer = 3201
      game.sectors[5][5] = 'E'
      for (const enemy of game.enemies) game.sectors[enemy.x][enemy.y] = 'K'
      let used = 0
      engine.resetAuditAttack()
      const input = manual
        ? `phasers manual ${banks.length ? banks.flat().join(' ') : `${units} ${course} ${spread}`}`
        : `phasers automatic ${units}`
      const output = engine.command(game, input, () => { used++; return sample })
      if (!manual && computer && !docked && !damaged && !shields && !cloak) {
        assert.match(result.stdout, /Computer damaged, manual selected[\s\S]*Phaser bank 0 fires:/, key)
        assert.equal(c.energy, 4900, key)
        assert.equal(c.free, false, key)
        assert.equal(output, 'Computer is damaged; use manual phasers.', key)
        assert.equal(game.energy, 5000, key)
        assert.equal(used, 0, key)
        assert.equal(engine.auditAttackCalled, false, key)
        cases++; shots++; manualFallbacks++
        return
      }
      if (docked || damaged || shields || cloak) {
        const cReason = docked ? 'dock' : damaged ? 'damaged' : shields ? 'shields' : 'cloak'
        const webReason = docked ? 'dock' : shields ? 'shields' : cloak ? 'cloak' : 'damaged'
        const cMessages = {
          dock: /Phasers cannot fire through starbase shields/,
          damaged: /Sulu reports phasers are damaged/,
          shields: /we cannot fire through shields/,
          cloak: /phasers with the cloaking device up/,
        }
        const webMessages = {
          dock: 'Phasers cannot fire through starbase shields.',
          damaged: 'Phasers are damaged.',
          shields: 'Phasers cannot fire through raised shields.',
          cloak: 'Phasers cannot fire while cloaked.',
        }
        assert.match(result.stdout, cMessages[cReason], key)
        assert.equal(output, webMessages[webReason], key)
        if (cReason !== webReason) guardDifferences++
      }
      const web = {
        won: game.won, free: !engine.auditAttackCalled && !game.won,
        energy: game.energy, klingons: game.klingons, killed: game.klingonsKilled,
        timeLeft: game.timeLeft, chart: game.galaxy[3][3].scanned, draws: used, enemies: game.enemies,
      }
      const { timeLeft: webTime, ...webRest } = web
      const { timeLeft: originalTime, ...originalRest } = c
      assert.deepEqual(webRest, originalRest, key)
      if (webTime !== originalTime) {
        const difference = Math.abs(webTime - originalTime)
        assert.ok(difference < 1e-10, `${key}: time difference ${difference}`)
        timeDifferences++; maxTimeDifference = Math.max(maxTimeDifference, difference)
      }
      assert.equal(output.includes('Phasers fired:'), !c.free, key)
      const firingEvents = text => text.match(/Phaser bank \d+ fires:|\d+ unit hit on Klingon(?: at \d+,\d+)?/g) ?? []
      assert.deepEqual(firingEvents(output), firingEvents(result.stdout), key)
      if (game.won) wins++
      if (!c.free) shots++
      cases++
    }

    for (let manual = 0; manual <= 1; manual++) for (let flags = 0; flags < 16; flags++)
      for (const scanner of [0, 1]) for (const computer of [0, 1]) for (const local of [0, 1])
        compare({ manual, local, remote: 1, units: 100, course: 90, spread: 0.5, sample: 0.5,
          scanner, computer, docked: flags & 1, damaged: flags >> 1 & 1, shields: flags >> 2 & 1, cloak: flags >> 3 & 1 })

    let invalidGuardCases = 0
    for (let flags = 1; flags < 16; flags++) for (const [units, course, spread, expected] of [
      [0, 90, 0.5, 'Phaser bank units must be a positive integer.'],
      [100, 361, 0.5, 'Phaser course must be an integer from 0 to 360.'],
      [100, 90, 2, 'Phaser spread must be between 0 and 1.'],
    ]) {
      const key = `flags=${flags},units=${units},course=${course},spread=${spread}`
      const docked = flags & 1, damaged = flags >> 1 & 1, shields = flags >> 2 & 1, cloak = flags >> 3 & 1
      const result = execute(executable, [1, 1, 1, units, course, spread, 0.5, 0, docked, damaged, shields, cloak].map(String))
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      Object.assign(game, { energy: 5000, docked: Boolean(docked), shieldsUp: Boolean(shields), cloaked: Boolean(cloak) })
      if (damaged) game.deviceRepairs.phasers = game.stardate + 1
      engine.resetAuditAttack()
      const output = engine.command(game, `phasers manual ${units} ${course} ${spread}`,
        () => { throw new Error(`Unexpected random draw: ${key}`) })
      const originalGuard = docked ? /Phasers cannot fire through starbase shields/ :
        damaged ? /Sulu reports phasers are damaged/ :
          shields ? /we cannot fire through shields/ : /phasers with the cloaking device up/
      assert.match(result.stdout, originalGuard, key)
      assert.equal(output, expected, key)
      assert.equal(c.free, true, key)
      assert.equal(c.energy, 5000, key)
      assert.equal(c.draws, 0, key)
      assert.equal(game.energy, 5000, key)
      assert.equal(engine.auditAttackCalled, false, key)
      invalidGuardCases++
    }
    assert.equal(invalidGuardCases, 45)

    for (const [mode, input, expected] of [
      [2, 'phasers manual 30 90 0 80 90 0', 'Available energy exceeded.'],
      [3, 'phasers manual 0 90 0', 'Phaser bank units must be a positive integer.'],
      [4, 'phasers manual 30 90 0 80 90 0', 'Available energy exceeded.'],
      [5, 'phasers manual 0 90 0', 'Phaser bank units must be a positive integer.'],
    ]) {
      const result = execute(executable, [mode, 1, 1, 0, 0, 0, 0.5, 0, 0, 0, 0, 0].map(String))
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      Object.assign(game, { energy: 100, docked: false, shieldsUp: false, cloaked: false })
      game.deviceRepairs.phasers = null
      engine.resetAuditAttack()
      const output = engine.command(game, input, () => { throw new Error('Unexpected random draw') })
      assert.equal(output, expected)
      assert.equal(game.energy, 100)
      assert.equal(engine.auditAttackCalled, false)
      assert.equal(c.free, false)
      if (mode === 2 || mode === 4) {
        assert.ok(mode === 2 ? c.energy === -10 : c.energy < -10)
        assert.equal(c.draws, mode === 2 ? 1 : 4)
        assert.match(result.stdout, /available energy exceeded[\s\S]*-10 units available[\s\S]*Phaser bank 0 fires:/)
      } else {
        assert.equal(c.energy, mode === 3 ? 100 : 78)
        assert.equal(c.draws, mode === 3 ? 0 : 3)
        assert.doesNotMatch(result.stdout, /Phaser bank \d+ fires:/)
      }
      if (mode >= 4) {
        assert.match(result.stdout, /Stardate 3200\.00: Klingon attack:/)
        assert.equal(c.loss, mode === 4 ? 3 : 0)
      }
    }

    for (let manual = 0; manual <= 1; manual++) for (let local = 0; local <= 3; local++)
      for (const remote of local ? [0, 1] : [1]) for (const units of [1, 100, 500, 1500, 4999])
        for (const sample of [0, 0.5, 0.9999]) for (const scanner of [0, 1])
          for (const [course, spread] of manual ? [[0, 0], [90, 0.5], [180, 1], [270, 1]] : [[0, 0]])
            compare({ manual, local, remote, units, course, spread, sample, scanner, docked: 0, damaged: 0, shields: 0, cloak: 0 })
    for (const banks of [
      [[100, 0, 0], [400, 90, 0.5]],
      [[400, 270, 1], [200, 180, 0.5], [100, 0, 0]],
      [[20, 0, 1], [40, 60, 0.5], [80, 120, 0], [160, 180, 1], [320, 240, 0.5], [640, 300, 0]],
    ]) for (let local = 0; local <= 3; local++) for (const remote of local ? [0, 1] : [1])
      for (const sample of [0, 0.5, 0.9999]) for (const scanner of [0, 1])
        compare({ manual: 1, local, remote, units: 0, course: 0, spread: 0, sample, scanner,
          docked: 0, damaged: 0, shields: 0, cloak: 0, banks })
    assert.equal(guardDifferences, 48)
    assert.equal(manualFallbacks, 4)
    t.diagnostic(`${cases} synthetic cases: ${shots} firing actions, ${wins} wins; ` +
      `${timeDifferences} time-rounding differences, maximum ${maxTimeDifference}; ` +
      `${guardDifferences} guard-priority differences, ${manualFallbacks} computer fallback differences ` +
      `and ${invalidGuardCases} invalid-input/guard differences; four zero/retry comparisons, two with original retaliation`)
  } finally {
    for (const file of [executable, instrumented]) {
      try { unlinkSync(file) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(directory)
  }
})
