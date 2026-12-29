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

test('ram impact destroys its target or ends the mission', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-ram-target-'))
  try {
    const executable = join(directory, 'original')
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'ram-target-original.c'),
      ...['ram.c', 'kill.c', 'damage.c', 'damaged.c', 'schedule.c', 'systemname.c', 'externs.c']
        .map(file => join(original, file)), '-lm'])
    const source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    const start = source.indexOf('function klingonAttack(')
    const end = source.indexOf('\nfunction rest(', start)
    assert.ok(start >= 0 && end > start && source.indexOf('\nfunction ', start) === end)
    const instrumented = join(directory, 'game.ts')
    writeFileSync(instrumented, source.slice(0, start) +
      'function klingonAttack(..._args: unknown[]): string[] { return [] }\n' + source.slice(end))
    const engine = await import(pathToFileURL(instrumented).href)
    let cases = 0
    for (const target of ['K', '#', '*', '@']) for (const navDamaged of [false, true]) {
      for (const remaining of target === 'K' ? [false, true] : [true]) {
        const key = `${target}, navDamaged=${navDamaged}, remaining=${remaining}`
        const originalResult = execute(executable, [target, remaining ? 1 : 0, navDamaged ? 1 : 0])
        const c = JSON.parse(originalResult.stderr)
        const game = engine.startSeededMission('short', 'novice', 7).game
        for (const row of game.galaxy) for (const quadrant of row)
          Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
        const local = game.galaxy[3][3]
        Object.assign(local, { klingons: target === 'K' ? 1 : 0, bases: target === '#' ? 1 : 0,
          stars: target === '*' || target === '@' ? 1 : 0, system: target === '@' ? 'Talos IV' : null,
          scanned: target === 'K' ? 100 : target === '#' ? 10 : 1 })
        const count = target === 'K' ? 1 + Number(remaining) : 1
        if (count > Number(target === 'K')) game.galaxy[7][7].klingons = 1
        Object.assign(game, {
          quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
          enemies: target === 'K' ? [{ x: 5, y: 6, power: 250 }] : [],
          baseLocations: target === '#' ? [[3, 3]] : [], baseAttacks: [], systemDistresses: [],
          klingons: count, klingonsKilled: 0, basesDestroyed: 0, casualties: 0,
          energy: 5000, shields: 1500, shieldsUp: true, cloaked: false, docked: false, crew: 387,
          stardate: 3200, startDate: 3200, timeLeft: 10, lifeSupportReserves: 10,
          torpedoRepairAt: null, warpRepairAt: null, supernovaAt: 3300, tractorAt: 3300,
          baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300, warp: 5,
          won: false, lost: null,
        })
        game.sectors[5][5] = 'E'
        game.sectors[5][6] = target
        game.deviceRepairs = engine.newDeviceRepairs()
        if (navDamaged) game.deviceRepairs.navigation = 3201
        let draws = 0
        const web = engine.command(game, 'ram 90 0.1 yes', () => {
          draws++
          return navDamaged && draws === 1 ? 0.5 : 0
        })
        const fatal = target === '*' || target === '@'
        const victory = target === 'K' && !remaining
        assert.equal(game.lost === 'star', fatal, key)
        assert.equal(game.won, victory, key)
        assert.equal(c.result, fatal ? -10 : victory ? 1 : 0, key)
        assert.equal(game.klingons, c.klingons, key)
        assert.equal(game.klingonsKilled, c.killed, key)
        assert.equal(local.klingons, c.quadrantKlingons, key)
        assert.equal(game.enemies.length, c.localEnemies, key)
        assert.equal(game.baseLocations.length, c.bases, key)
        assert.equal(local.bases, c.quadrantBases, key)
        assert.equal(game.basesDestroyed, c.basePenalty, key)
        assert.equal(game.casualties, c.casualties, key)
        assert.equal(game.crew, c.crew, key)
        assert.equal(game.shieldsUp, c.shieldsUp, key)
        assert.equal(c.target, fatal ? target : '.', key)
        assert.equal(game.sectors[5][6], fatal ? target : victory ? '.' : 'E', key)
        assert.equal(c.draws, fatal || victory ? 0 : 17, key)
        assert.equal(draws, c.draws + Number(navDamaged), key)
        if (target === 'K') {
          assert.match(originalResult.stdout, /rams Klingon at 5,6/)
          assert.match(web, /rams Klingon at 5,6/)
        } else if (target === '#') {
          assert.match(originalResult.stdout, /starbase at 5,6/)
          assert.match(web, /Starbase at 5,6 destroyed/)
        } else {
          assert.match(originalResult.stdout, /Hull temperature approaching/)
          assert.match(web, /destroyed in a star collision/)
        }
        cases++
      }
    }
    t.diagnostic(`${cases} synthetic impacts: both navigation states, each solid target and final-enemy win`)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
