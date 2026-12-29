import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')
const categories = [
  ['supernova', 10], ['tractor', 1], ['baseAttack', 2], ['systemIssue', 4],
  ['snapshot', 9], ['radioRepair', 7], ['destruction', 3], ['occupation', 5],
]
const ordinaryRepairs = ['torpedoRepairAt', 'warpRepairAt', 'shortScan', 'longScan',
  'phasers', 'impulse', 'shields', 'computer', 'lifeSupport', 'navigation',
  'cloak', 'transporter', 'shuttle']

function replaceOnce(source, marker, replacement) {
  assert.equal(source.split(marker).length, 2, `Expected one occurrence of ${marker}`)
  return source.replace(marker, replacement)
}

function execute(program, args) {
  const result = spawnSync(program, args.map(String), { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result.stdout.trim()
}

function fixture(engine) {
  const game = engine.startSeededMission('short', 'novice', 7).game
  Object.assign(game, {
    stardate: 3200, startDate: 3200, timeLeft: 10, klingons: 1, docked: true,
    supernovaAt: 3300, tractorAt: 3300, baseAttackAt: 3300, systemDistressAt: 3300, snapshotAt: 3300,
    torpedoRepairAt: null, warpRepairAt: null,
    baseAttacks: [{ quadrant: [0, 0], destroyAt: 3300, reported: false }],
    systemDistresses: [{ quadrant: [0, 0], system: 'Talos IV', nextAt: 3300, occupied: false, reported: false }],
  })
  for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
  return game
}

function setRepair(game, device, offset) {
  if (device === 'torpedoRepairAt' || device === 'warpRepairAt') game[device] = 3200 + offset
  else {
    assert.ok(Object.hasOwn(game.deviceRepairs, device), `Unknown device: ${device}`)
    game.deviceRepairs[device] = 3200 + offset
  }
}

function setEvent(game, name, offset) {
  const date = 3200 + offset
  switch (name) {
    case 'supernova': game.supernovaAt = date; break
    case 'tractor': game.tractorAt = date; break
    case 'baseAttack': game.baseAttackAt = date; break
    case 'systemIssue': game.systemDistressAt = date; break
    case 'snapshot': game.snapshotAt = date; break
    case 'radioRepair': game.deviceRepairs.radio = date; break
    case 'destruction': game.baseAttacks[0].destroyAt = date; break
    case 'occupation': game.systemDistresses[0].nextAt = date; break
    default: throw new Error(`Unknown category: ${name}`)
  }
}

function selectedEvent(action) {
  try {
    action()
    return null
  } catch (error) {
    if (!error.message.startsWith('selected:')) throw error
    return error.message.slice('selected:'.length)
  }
}

test('event selection for every ordered category pair', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'trek-event-selection-'))
  try {
    const cSource = readFileSync(join(original, 'events.c'), 'utf8')
    const cMarker = '\t\t/* otherwise one did.  Find out what it is */'
    assert.equal(cSource.split(cMarker).length, 2)
    const instrumentedC = cSource.split(cMarker)[0] +
      '\t\tprintf("%d\\n", evnum); return 0;\n\t}\n\tputs("-1"); return 0;\n}\n'
    const cFile = join(directory, 'events.c')
    const executable = join(directory, 'original')
    writeFileSync(cFile, instrumentedC)
    execute('cc', ['-Dlint', '-I', original, '-o', executable,
      join(here, 'event-selection-original.c'), cFile, join(original, 'schedule.c'),
      join(original, 'externs.c'), '-lm'])

    let web = readFileSync(resolve(here, '../../src/game.ts'), 'utf8')
    web = replaceOnce(web, 'function advanceTime(game:', 'export function advanceTime(game:')
    web = replaceOnce(web, 'function rest(game:', 'export function rest(game:')
    const repairMarker = 'if (completes(date)) {'
    const repairParts = web.split(repairMarker)
    assert.equal(repairParts.length, 3, 'Expected two repair-processing loops')
    web = `${repairParts[0]}${repairMarker} throw new Error('selected:repair');${repairParts[1]}` +
      `${repairMarker} if (device !== 'radio') throw new Error('selected:repair');${repairParts[2]}`
    const attackSignature = "function klingonAttack(game: Game, random: () => number, shieldsChanging = false, departure?: [number, number], entered = false, resting = false, previousPosition?: [number, number]): string[] {"
    web = replaceOnce(web, attackSignature, `${attackSignature} throw new Error('selected:attack');`)
    for (const [name] of categories.slice(0, 6)) {
      const marker = `if (next === ${name}) {`
      web = replaceOnce(web, marker, `${marker} throw new Error('selected:${name}');`)
    }
    web = replaceOnce(web, 'if (next === destruction.destroyAt) messages.push(...finishBaseAttack(game, destruction))',
      "if (next === destruction.destroyAt) throw new Error('selected:destruction')")
    web = replaceOnce(web, 'else if (occupation) messages.push(...advanceSystemDistress(game, occupation, random))',
      "else if (occupation) throw new Error('selected:occupation')")
    web = replaceOnce(web, 'messages.push(...advanceSystemDistress(game, occupation, random))',
      "throw new Error('selected:occupation')")
    const webFile = join(directory, 'game.ts')
    writeFileSync(webFile, web)
    const engine = await import(pathToFileURL(webFile).href)

    let cases = 0, differences = 0
    for (let first = 0; first < categories.length; first++) {
      for (let second = 0; second < categories.length; second++) {
        if (first === second) continue
        for (const [firstDate, secondDate] of [[0.25, 0.25], [0.125, 0.25], [0.25, 0.125], [0.5, 0.5]]) {
          const label = `${categories[first][0]}=${firstDate}, ${categories[second][0]}=${secondDate}`
          const c = Number(execute(executable, [categories[first][1], firstDate, categories[second][1], secondDate]))
          const game = fixture(engine)
          setEvent(game, categories[first][0], firstDate)
          setEvent(game, categories[second][0], secondDate)
          const selected = selectedEvent(() =>
            engine.advanceTime(game, 0.5, () => { throw new Error('Unexpected random draw') }, false, false, true))
          const expectedC = firstDate === 0.5 && secondDate === 0.5 ? -1 : firstDate <= secondDate ? 0 : 1
          const expectedWeb = expectedC === -1 ? null :
            categories[firstDate === secondDate ? Math.min(first, second) : firstDate < secondDate ? first : second][0]
          assert.equal(c, expectedC, label)
          assert.equal(selected, expectedWeb, label)
          if (c !== -1 && categories[c === 0 ? first : second][0] !== selected) differences++
          cases++
        }
      }
    }
    assert.equal(differences, 28)
    t.diagnostic(`${cases} synthetic selections, including ${differences} equal-date ordering differences`)

    let attackCases = 0, attackDifferences = 0
    for (const [name, code] of categories) {
      for (const slot of [0, 1]) for (const offset of [0.49, 0.5, 0.51]) {
        const label = `${name}=${offset}, slot=${slot}`
        const c = Number(execute(executable, ['attack', code, slot, offset]))
        const game = fixture(engine)
        setEvent(game, name, offset)
        const selected = selectedEvent(() =>
          engine.rest(game, 0.75, true, () => { throw new Error('Unexpected random draw') }, true))
        const expectedC = offset < 0.5 || offset === 0.5 && slot === 0 ? slot : 1 - slot
        const expectedWeb = offset <= 0.5 ? name : 'attack'
        assert.equal(c, expectedC, label)
        assert.equal(selected, expectedWeb, label)
        if ((c === slot ? name : 'attack') !== selected) attackDifferences++
        attackCases++
      }
    }
    assert.equal(attackDifferences, 8)
    t.diagnostic(`${attackCases} docked rest-attack selections, including ${attackDifferences} tied-order differences`)

    let repairCases = 0, repairDifferences = 0
    for (const device of ordinaryRepairs) for (const [name, code] of categories) {
      for (const slot of [0, 1]) for (const [eventDate, repairDate] of [[0.25, 0.25], [0.125, 0.25], [0.25, 0.125]]) {
        const label = `${device},${name},event=${eventDate},repair=${repairDate},slot=${slot}`
        const event = [code, eventDate], repair = [7, repairDate]
        const c = Number(execute(executable, slot === 0 ? [...event, ...repair] : [...repair, ...event]))
        const game = fixture(engine)
        setEvent(game, name, eventDate)
        setRepair(game, device, repairDate)
        const selected = selectedEvent(() =>
          engine.advanceTime(game, 0.5, () => { throw new Error('Unexpected random draw') }, false, false, true))
        const cEventFirst = eventDate < repairDate || eventDate === repairDate && slot === 0
        assert.equal(c, cEventFirst ? slot : 1 - slot, label)
        assert.equal(selected, repairDate < eventDate ? 'repair' : name, label)
        if ((cEventFirst ? name : 'repair') !== selected) repairDifferences++
        repairCases++
      }
    }
    assert.equal(repairDifferences, 104)
    t.diagnostic(`${repairCases} event/ordinary-repair selections, including ${repairDifferences} tied-order differences`)

    let repairAttackCases = 0, repairAttackDifferences = 0
    for (const device of ordinaryRepairs) for (const slot of [0, 1]) for (const offset of [0.49, 0.5, 0.51]) {
      const label = `${device}=${offset}, slot=${slot}`
      const c = Number(execute(executable, ['attack', 7, slot, offset]))
      const game = fixture(engine)
      setRepair(game, device, offset)
      const selected = selectedEvent(() =>
        engine.rest(game, 0.75, true, () => { throw new Error('Unexpected random draw') }, true))
      const cRepairFirst = offset < 0.5 || offset === 0.5 && slot === 0
      assert.equal(c, cRepairFirst ? slot : 1 - slot, label)
      assert.equal(selected, offset <= 0.5 ? 'repair' : 'attack', label)
      if ((cRepairFirst ? 'repair' : 'attack') !== selected) repairAttackDifferences++
      repairAttackCases++
    }
    assert.equal(repairAttackDifferences, 13)
    t.diagnostic(`${repairAttackCases} repair/rest-attack selections, including ${repairAttackDifferences} tied-order differences`)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
