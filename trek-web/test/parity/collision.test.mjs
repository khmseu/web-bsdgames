import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')
const skills = ['novice', 'fair', 'good', 'expert', 'commodore', 'impossible']
const devices = ['warpRepairAt', 'shortScan', 'longScan', 'phasers', 'torpedoRepairAt',
  'impulse', 'shields', 'computer', 'radio', 'lifeSupport', 'navigation',
  'cloak', 'transporter', 'shuttle', null, null]

function execute(program, args) {
  const result = spawnSync(program, args.map(String), { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('collision casualties and individual repair decisions', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-collision-'))
  const executable = join(directory, 'original')
  const instrumented = join(directory, 'game.ts')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'collision-original.c'),
      ...['ram.c', 'damage.c', 'damaged.c', 'schedule.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    const source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    const marker = 'function collisionDamage('
    assert.equal(source.split(marker).length, 2, 'Expected one collision damage function')
    writeFileSync(instrumented, source.replace(marker, `export ${marker}`))
    const engine = await import(pathToFileURL(instrumented).href)
    let cases = 0, negativeCrew = 0, unavailableRepairs = 0, roundingDifferences = 0

    function compare({ skill, ship, target, crew = 75, casualty, selected = -1, roll = 0, existing = -1 }) {
      const key = JSON.stringify({ skill, ship, target, crew, casualty, selected, roll, existing })
      const first = 0.1, second = 0.9
      const result = execute(executable, [skill + 1, ship, crew, casualty, selected, roll, first, second, existing, target])
      const c = JSON.parse(result.stderr)
      const game = engine.startSeededMission('short', skills[skill], 7).game
      Object.assign(game, { ship: ship ? 'fairie' : 'enterprise', crew, casualties: 0,
        stardate: 3200, shieldsUp: true, warpRepairAt: null, torpedoRepairAt: null })
      game.deviceRepairs = engine.newDeviceRepairs()
      if (existing >= 0) {
        const device = devices[existing]
        if (device === 'warpRepairAt' || device === 'torpedoRepairAt') game[device] = 3210.25
        else game.deviceRepairs[device] = 3210.25
      }
      const draws = [casualty]
      for (let device = 0; device < 16; device++) {
        draws.push(device === selected ? (roll + 0.5) / 100 : 0)
        if (device === selected && roll >= 20) draws.push(first, second)
      }
      let used = 0
      const message = engine.collisionDamage(game, () => {
        assert.ok(used < draws.length, `Unexpected random draw: ${key}`)
        return draws[used++]
      })
      assert.equal(c.casualties, 10 + Math.floor(casualty * 20 * (skill + 1)), key)
      assert.equal(game.casualties, c.casualties, key)
      assert.equal(game.crew, Math.max(0, c.crew), key)
      assert.equal(game.shieldsUp, c.shieldsUp, key)
      assert.equal(c.draws, draws.length, key)
      assert.equal(used, draws.length, key)
      assert.match(result.stdout, /\x07RED ALERT\x07: collision imminent/, key)
      assert.match(result.stdout, target ? /rams Klingon at 5,6/ : /ran into the starbase at 5,6/, key)
      assert.match(result.stdout, new RegExp(`we had ${c.casualties} casualties`), key)
      assert.equal(message, `${ship ? 'Fairie Queene' : 'Enterprise'} heavily damaged; ${c.casualties} casualties. Shields knocked down.`, key)
      if (c.crew < 0) negativeCrew++
      for (let i = 0; i < devices.length; i++) {
        const selectedDamage = i === selected && i < 14 && roll >= 20
        const expectedDate = selectedDamage ? (i === existing ? 3210.25 : 3200) + 3.5 * Math.log(skill + 1.5)
          : i === existing ? 3210.25 : null
        if (expectedDate === null) assert.equal(c.repairs[i], null, `${key}, device=${i}`)
        else assert.ok(Math.abs(c.repairs[i] - expectedDate) < 1e-10, `${key}, device=${i}`)
        const device = devices[i]
        const web = device === null ? null : device === 'warpRepairAt' || device === 'torpedoRepairAt'
          ? game[device] : game.deviceRepairs[device]
        if (ship && (i === 11 || i === 13) && c.repairs[i] !== null) {
          assert.equal(web, null, key)
          unavailableRepairs++
        } else if (web === null || c.repairs[i] === null) {
          assert.equal(web, c.repairs[i], `${key}, device=${i}`)
        } else {
          assert.ok(Math.abs(web - c.repairs[i]) < 1e-10, `${key}, device=${i}`)
          if (web !== c.repairs[i]) roundingDifferences++
        }
      }
      cases++
    }

    for (let skill = 0; skill < 6; skill++) for (let ship = 0; ship < 2; ship++)
      for (let target = 0; target < 2; target++) for (let roll = 0; roll < 20 * (skill + 1); roll++)
        compare({ skill, ship, target, casualty: (roll + 0.5) / (20 * (skill + 1)) })
    for (let skill = 0; skill < 6; skill++) for (let ship = 0; ship < 2; ship++)
      for (let target = 0; target < 2; target++) for (let selected = 0; selected < 16; selected++)
        for (const roll of [19, 20, 99]) for (const damaged of [false, true]) {
          if (damaged && (selected >= 14 || ship && (selected === 11 || selected === 13))) continue
          compare({ skill, ship, target, casualty: 0.5, selected, roll, existing: damaged ? selected : -1 })
        }
    t.diagnostic(`${cases} synthetic cases; ${negativeCrew} negative-C crew cases, ` +
      `${unavailableRepairs} unavailable-ship repairs, ${roundingDifferences} repair rounding differences`)
  } finally {
    for (const file of [executable, instrumented]) {
      try { unlinkSync(file) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(directory)
  }
})
