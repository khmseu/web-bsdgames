import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { startSeededMission } from '../../src/game.ts'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')

function execute(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result
}

test('quadrant entry placement and shield conditions', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-entry-'))
  const executable = join(directory, 'original')
  const instrumented = join(directory, 'game.ts')
  try {
    execute('cc', ['-Dlint', '-I', original, '-o', executable,
      join(here, 'entry-original.c'),
      ...['initquad.c', 'compkl.c', 'shield.c', 'damaged.c', 'externs.c'].map(file => join(original, file)), '-lm'])
    let source = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    for (const marker of ['function initializeSectors(', 'function raiseEntryShields(']) {
      assert.equal(source.split(marker).length, 2)
      source = source.replace(marker, `export ${marker}`)
    }
    writeFileSync(instrumented, source)
    const engine = await import(pathToFileURL(instrumented).href)
    let cases = 0, prompts = 0, notices = 0
    for (const enemies of [0, 1]) for (const suppress of [0, 1]) for (const up of [0, 1])
      for (const requested of [0, 1]) for (let damage = 0; damage < 8; damage++) {
        const context = `enemies=${enemies}, suppress=${suppress}, up=${up}, requested=${requested}, damage=${damage}`
        const result = execute(executable, [enemies, suppress, up, requested, damage].map(String))
        const c = JSON.parse(result.stderr)
        const game = startSeededMission('short', 'novice', 7).game
        game.energy = 5000
        game.shieldsUp = !!up
        game.deviceRepairs.computer = damage & 1 ? 3300 : null
        game.deviceRepairs.shortScan = damage & 2 ? 3300 : null
        game.deviceRepairs.shields = damage & 4 ? 3300 : null
        let state = 7, draws = 0
        const random = () => {
          state = (Math.imul(state, 1664525) + 1013904223) >>> 0
          draws++
          return state / 0x100000000
        }
        const quadrant = { stars: 3, holes: 1, bases: 1, klingons: enemies, system: 'Talos IV', scanned: null }
        const placed = engine.initializeSectors(quadrant, [5, 5], 250, random)
        const red = enemies > 0 && suppress === 0
        const entry = red ? engine.raiseEntryShields(game, !!requested) : null
        const prompt = red && !up && damage === 0
        const changed = prompt && !!requested
        assert.deepEqual(placed.sectors.map(row => row.join('')), c.sectors, context)
        assert.deepEqual(placed.enemies, c.enemies, context)
        assert.equal(draws, c.draws, context)
        assert.equal(c.energy, game.energy, context)
        assert.equal(c.shieldsUp, game.shieldsUp, context)
        assert.equal(c.changing, changed, context)
        assert.equal(entry?.changing ?? false, changed, context)
        assert.equal(c.free, !changed, context)
        assert.equal(c.prompts, Number(prompt), context)
        assert.equal(result.stdout, `${red ? 'Condition RED\n' : ''}${prompt ? 'PROMPT Shields are down.  Do you want them up\n' : ''}`, context)
        const expectedNotice = red && !up && requested && damage
          ? `Cannot raise shields on entry: ${damage & 1 ? 'Computer' : damage & 2 ? 'Short-range scanners' : 'Shield control'} damaged.`
          : changed ? 'Shields raised on quadrant entry.' : null
        assert.equal(entry?.message ?? null, expectedNotice, context)
        if (prompt) prompts++
        if (expectedNotice && !changed) notices++
        cases++
      }
    t.diagnostic(`${cases} synthetic entries; ${prompts} original prompts and ${notices} web-only damage notices`)
  } finally {
    for (const file of [executable, instrumented]) {
      try { unlinkSync(file) } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    rmdirSync(directory)
  }
})
