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

test('isolated torpedo trajectories, impacts, guards and burst interruptions', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-torpedo-'))
  const executable = join(directory, 'original')
  const instrumented = join(directory, 'game.ts')
  try {
    const sources = ['torped.c', 'kill.c', 'win.c', 'score.c', 'damaged.c', 'damage.c',
      'check_out.c', 'out.c', 'schedule.c', 'systemname.c', 'externs.c']
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'torpedo-original.c'),
      ...sources.map(source => join(original, source)), '-lm'])
    const source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    const start = source.indexOf('function klingonAttack(')
    const end = source.indexOf('\nfunction rest(', start)
    if (start < 0 || end < 0 || source.indexOf('\nfunction ', start) !== end ||
        source.indexOf('function klingonAttack(', start + 1) !== -1) {
      throw new Error('Cannot locate the attack function for torpedo isolation')
    }
    const replacement = `export let auditAttackCalled = false
export function resetAuditAttack() { auditAttackCalled = false }
function klingonAttack(..._args: unknown[]): string[] { auditAttackCalled = true; return [] }
`
    writeFileSync(instrumented, source.slice(0, start) + replacement + source.slice(end))
    const engine = await import(pathToFileURL(instrumented).href)
    let cases = 0, shots = 0, wins = 0, damagedShots = 0, timeDifferences = 0, knownInputDifferences = 0

    function compare({ target = 'empty', remote = 1, power = 700, torpedoes = 3, burst = 0,
      course = 90, docked = 0, damaged = 0, cloak = 0, shields = 0, sample = 0.5,
      date = 3200, initialRepair = 3205, draws = null }) {
      const key = JSON.stringify({ target, remote, power, torpedoes, burst, course, docked, damaged, cloak, shields, sample, date, initialRepair, draws })
      const extra = draws ? [date, initialRepair, draws.join(',')] : []
      const result = execute(executable, [target, remote, power, torpedoes, burst, course, docked, damaged, cloak, shields, sample, ...extra].map(String))
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      for (const row of game.galaxy) for (const quadrant of row)
        Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
      const q = game.galaxy[3][3]
      q.klingons = target === 'enemy' ? 1 : 0
      q.holes = target === 'hole' ? 1 : 0
      q.bases = target === 'base' ? 1 : 0
      q.stars = target === 'system' ? 1 : 0
      q.system = target === 'system' ? 'Talos IV' : null
      q.scanned = 100 * q.klingons + 10 * q.bases + q.stars
      game.galaxy[0][0].klingons = remote
      Object.assign(game, {
        quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
        enemies: target === 'enemy' ? [{ x: 5, y: 6, power }] : [],
        baseLocations: target === 'base' ? [[3, 3]] : [], baseAttacks: [], systemDistresses: [],
        klingons: remote + q.klingons, klingonsKilled: 0, basesDestroyed: 0, systemsDestroyed: 0,
        energy: 5000, crew: 387, torpedoes, torpedoRepairAt: damaged ? initialRepair : null,
        cloaked: Boolean(cloak), docked: Boolean(docked), shieldsUp: Boolean(shields), shields: 1500,
        stardate: date, startDate: date, timeLeft: 100, won: false, lost: null,
      })
      for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
      game.sectors[5][5] = 'E'
      game.sectors[5][6] = { enemy: 'K', hole: ' ', base: '#', system: '@', empty: '.' }[target]
      let used = 0
      engine.resetAuditAttack()
      const output = engine.command(game, `torpedo ${course} ${burst || 'no'}`, () => {
        if (draws) {
          assert.ok(used < draws.length, `Web random stream exhausted: ${key}`)
          return draws[used++]
        }
        used++
        return sample
      })
      if (burst > 15 && torpedoes > 0 && torpedoes < 3 && !cloak && (!damaged || docked)) {
        assert.match(output, /burst angle must be an integer from 1 to 15/, key)
        assert.match(result.stdout, /No-burst mode selected[\s\S]*Torpedo track/, key)
        assert.equal(c.torpedoes, docked ? torpedoes : torpedoes - 1, key)
        assert.equal(game.torpedoes, torpedoes, key)
        assert.equal(used, 0, key)
        assert.equal(c.free, false, key)
        cases++; knownInputDifferences++
        return
      }
      const web = {
        won: game.won, torpedoes: game.torpedoes, repair: game.torpedoRepairAt,
        klingons: game.klingons, killed: game.klingonsKilled, timeLeft: game.timeLeft, chart: q.scanned,
        bases: q.bases, basesDestroyed: game.basesDestroyed, stars: q.stars,
        systemsDestroyed: game.systemsDestroyed, cell: game.sectors[5][6], draws: used, enemies: game.enemies,
      }
      const { free, timeLeft: originalTime, repair: originalRepair, ...originalRest } = c
      const { timeLeft: webTime, repair: webRepair, ...webRest } = web
      assert.deepEqual(webRest, originalRest, key)
      if (!game.won) assert.equal(!engine.auditAttackCalled, free, key)
      assert.equal(webRepair === null, originalRepair === null, key)
      if (webRepair !== null) assert.ok(Math.abs(webRepair - originalRepair) < 1e-10, key)
      if (webTime !== originalTime) {
        assert.ok(Math.abs(webTime - originalTime) < 1e-10, key)
        timeDifferences++
      }
      const originalTracks = [...result.stdout.matchAll(/Torpedo track(?:, torpedo number \d+)?:\n((?:\s*\d+\.\d\s+\d+\.\d\n)+)/g)]
        .map(match => [...match[1].matchAll(/(\d+\.\d)\s+(\d+\.\d)/g)].map(point => `${point[1]},${point[2]}`))
      const webTracks = [...output.matchAll(/Torpedo track: ([\d., ->]+)/g)]
        .map(match => match[1].trim().split(' -> '))
      assert.deepEqual(webTracks, originalTracks, key)
      for (const expression of [/Torpedo missed/g, /Torpedo disappears into a black hole/g,
        /Hit on Klingon at \d+,\d+: extensive damage/g, /Klingon at \d+,\d+ destroyed/g,
        /Starbase at \d+,\d+ destroyed/g, /Inhabited starsystem [^\n]+ destroyed/g, /Photon tubes misfire/g]) {
        assert.deepEqual(output.match(expression) ?? [], result.stdout.match(expression) ?? [], key)
      }
      if (originalTracks.length) shots += originalTracks.length
      if (game.won) wins++
      if (originalRepair !== null && originalRepair !== (damaged ? initialRepair : null)) damagedShots++
      cases++
      return { originalRepair, webRepair }
    }

    for (const target of ['empty', 'hole', 'enemy', 'base', 'system'])
      for (const burst of [0, 1, 15]) for (const torpedoes of [1, 2, 3, 6])
        for (const sample of [0, 0.5, 0.9])
          compare({ target, burst, torpedoes, sample })
    for (const course of [0, 45, 90, 135, 180, 270, 360])
      for (const sample of [0, 0.5, 0.9]) for (const shields of [0, 1])
        compare({ course, sample, shields, burst: 15 })
    for (let course = 0; course <= 360; course++)
      for (const [sample, shields] of [[0, 0], [0.5, 0], [0.5, 1], [0.9, 0]])
        compare({ course, sample, shields, torpedoes: 1 })
    for (const power of [400, 500, 700, 1001])
      for (const remote of [0, 1]) for (const burst of [0, 1])
        compare({ target: 'enemy', power, remote, burst })
    for (let flags = 0; flags < 16; flags++)
      for (const torpedoes of [0, 2, 3]) for (const sample of [0.5, 0.9])
        compare({ torpedoes, burst: 1, sample, docked: flags & 1, damaged: flags >> 1 & 1,
          cloak: flags >> 2 & 1, shields: flags >> 3 & 1 })
    for (const course of [-1, 361]) for (const burst of [0, 1]) compare({ course, burst })
    for (const torpedoes of [1, 2]) compare({ torpedoes, burst: 16 })
    for (const [course, burst, expected] of [
      [-1, 0, 'Torpedo course must be an integer from 0 to 360.'],
      [361, 0, 'Torpedo course must be an integer from 0 to 360.'],
      [90, 16, 'Torpedo burst angle must be an integer from 1 to 15.'],
    ]) {
      const result = execute(executable, ['empty', 1, 700, 0, burst, course, 0, 0, 0, 0, 0.5].map(String))
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', 'novice', 7).game
      game.torpedoes = 0
      game.torpedoRepairAt = null
      game.cloaked = false
      engine.resetAuditAttack()
      const output = engine.command(game, `torpedo ${course} ${burst || 'no'}`,
        () => { throw new Error('Unexpected random draw') })
      assert.match(result.stdout, /All photon torpedos expended/)
      assert.equal(output, expected)
      assert.equal(c.free, true)
      assert.equal(c.draws, 0)
      assert.equal(game.torpedoes, 0)
      assert.equal(engine.auditAttackCalled, false)
    }
    const rounding = compare({ docked: 1, damaged: 1, date: 2000, initialRepair: 2030.7518248175184,
      draws: [0.85, 0.82, 0.9, 45 / 32767, 0.5] })
    assert.equal(rounding.originalRepair, 2032.0536101503226)
    assert.equal(rounding.webRepair, 2032.0536101503228)
    t.diagnostic(`${cases} synthetic cases: ${shots} trajectories, ${wins} wins, ${damagedShots} repair changes; ` +
      `${timeDifferences} time-rounding differences, ${knownInputDifferences} known M22 input differences; ` +
      'three additional zero-ammunition/input-priority comparisons')
  } finally {
    for (const file of [executable, instrumented]) {
      try { unlinkSync(file) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(directory)
  }
})
