import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const revisions = [
  'c7f2571', '2161c0f', '17c87b4', 'c940445', '6cb1b51', 'cd99217',
  '90954c8', 'e58a15e', '28db0ce', '241ef16', '4bb4965', '901e412',
  '150f2f0', 'd784a1b', '3a1636a', '66f8f2a', 'bee0ee9', '7600750',
  'ac1c404',
]
const overdueCases = {
  7: { seed: 1, field: 'supernovaAt' },
  8: { seed: 4, field: 'tractorAt' },
  9: { seed: 1, field: 'baseAttackAt' },
  12: { seed: 1, field: 'systemDistressAt' },
}
const repository = fileURLToPath(new URL('../../../', import.meta.url))
const temporary = mkdtempSync(join(tmpdir(), 'trek-legacy-saves-'))

try {
  const fixtures = []
  for (const [index, revision] of revisions.entries()) {
    const directory = join(temporary, revision)
    mkdirSync(directory)
    for (const name of ['game.ts', 'save.ts']) {
      const source = execFileSync('git', ['show', `${revision}:trek-web/src/${name}`], { cwd: repository })
      writeFileSync(join(directory, name), source)
    }
    const { newGame, startSeededMission, command } = await import(pathToFileURL(join(directory, 'game.ts')).href)
    const save = await import(pathToFileURL(join(directory, 'save.ts')).href)
    for (const mode of index >= 17 ? ['external', 'seeded'] : ['external']) {
      let seed = 7
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 0x100000000
      }
      const game = mode === 'seeded'
        ? startSeededMission('short', 'novice', 7).game
        : newGame('short', 'novice', random)
      const output = command(game, 'rest 0.1', mode === 'seeded' ? undefined : random)
      let saved
      if (save.serializeMission) saved = save.serializeMission(game)
      else save.saveMission({ setItem(_key, value) { saved = value } }, game)
      const envelope = JSON.parse(saved)
      assert.equal(envelope.version, index + 1, revision)
      fixtures.push({ revision, mode, output, envelope })
    }
    const overdue = overdueCases[index + 1]
    if (overdue) {
      let seed = overdue.seed
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        return seed / 0x100000000
      }
      const game = newGame('short', 'novice', random)
      const actions = ['shield up', 'move 45 0.3', 'shield down', 'torpedo 180 no']
      const outputs = actions.map(action => command(game, action, random))
      while (game[overdue.field] >= game.stardate && actions.length < 8) {
        actions.push('rest 2')
        outputs.push(command(game, 'rest 2', random))
      }
      assert.equal(game.won, false, revision)
      assert.equal(game.lost, null, revision)
      assert.ok(game[overdue.field] < game.stardate, revision)
      const saved = save.serializeMission(game)
      assert.deepEqual(save.parseMission(saved), game, revision)
      fixtures.push({ revision, mode: 'overdue', ...overdue, actions, outputs, envelope: JSON.parse(saved) })
    }
  }
  writeFileSync(new URL('./legacy-saves.json.gz', import.meta.url), gzipSync(JSON.stringify(fixtures)))
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
