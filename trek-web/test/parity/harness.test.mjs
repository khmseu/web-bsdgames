import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const runner = join(dirname(fileURLToPath(import.meta.url)), 'run.mjs')

function run(...args) {
  return spawnSync(process.execPath, [runner, ...args], { encoding: 'utf8', timeout: 20000 })
}

function assertHelpTranscripts(record, quadrant, failures, klingons, key) {
  const expected = [...Array(failures).fill('fails'), ...(failures < 3 ? ['succeeds'] : [])]
  const originalLines = [`Starbase in ${quadrant} responds`,
    ...expected.map((outcome, index) => `${['first', 'second', 'third'][index]} attempt to rematerialize ${outcome}`)]
  const webLines = [`Starbase in ${quadrant} responds.`,
    ...expected.map((outcome, index) => `Rematerialization attempt ${index + 1} ${outcome}.`)]
  if (failures < 3) {
    webLines.push('Enterprise docked. Supplies replenished; shields are down.')
  } else {
    const penalty = klingons * 400
    originalLines.push('', 'You could not be rematerialized', '', '*** Your score:',
      `Penalty for ${klingons} klingons remaining\t  -${penalty}`, 'Penalty for getting killed\t\t  -500',
      '1 calls for help\t\t\t  -100', '', `***  TOTAL\t\t\t         -${penalty + 600}`)
    webLines.push('Mission failed: could not be rematerialized.', '*** Your score:',
      `Penalty for ${klingons} Klingons remaining: -${penalty}`, 'Penalty for getting killed: -500',
      '1 calls for help: -100', `TOTAL: -${penalty + 600}`)
  }
  assert.equal(record.originalTranscript, `${originalLines.join('\n')}\n`, key)
  assert.equal(record.webTranscript, webLines.join('\n'), key)
}

test('rescue, undocking and docking retain comparable state and separate transcripts', () => {
  const result = run('0.5,0.5,0.9', 'help', 'undock', 'dock', 'undock')
  assert.equal(result.status, 0, result.stderr)
  const records = result.stdout.trim().split('\n').map(line => JSON.parse(line))
  assert.equal(records.length, 4)
  assert.deepEqual(records.map(record => record.command), ['help', 'undock', 'dock', 'undock'])
  for (const record of records) assert.deepEqual(record.differingFields, [])
  assert.equal(records[0].originalState.phaserRepairAt, 3200.5)
  assert.equal(records[1].originalState.phaserRepairAt, 3201)
  assert.match(records[0].originalTranscript, /first attempt/)
  assert.match(records[0].webTranscript, /attempt 1/)
  assert.equal(records[0].originalState.draws, 3)
})

test('failed rematerialization records the known ended-map difference and stops', () => {
  const result = run('0,0,0', 'help', 'dock')
  assert.equal(result.status, 0, result.stderr)
  const records = result.stdout.trim().split('\n').map(line => JSON.parse(line))
  assert.equal(records.length, 1)
  assert.deepEqual(records[0].differingFields, ['shipCell'])
  assert.equal(records[0].originalState.lost, true)
  assert.equal(records[0].webState.lost, true)
  assert.equal(records[0].originalState.shipCell, '.')
  assert.equal(records[0].webState.shipCell, 'E')
})

test('rescue retries occupied landing sites and rematerialization attempts', t => {
  const cases = []
  for (let rejected = 0; rejected < 5; rejected++) cases.push({ failures: 0, rejected })
  for (const failures of [1, 2]) cases.push({ failures, rejected: 0 })
  cases.push({ failures: 3, rejected: 0 })
  for (const { failures, rejected } of cases) {
    const failedAttempt = [0.5, ...Array(5).fill([0.5, 0.5]).flat()]
    const draws = Array(failures).fill(failedAttempt).flat()
    if (failures < 3) draws.push(0.5, ...Array(rejected).fill([0.5, 0.5]).flat(), 0.5, 0.1)
    const result = run(draws.join(','), 'help')
    const key = `failures=${failures}, rejected=${rejected}`
    assert.equal(result.status, 0, `${key}: ${result.stderr}`)
    const record = JSON.parse(result.stdout)
    assert.deepEqual(record.differingFields, failures === 3 ? ['shipCell'] : [], key)
    assert.equal(record.originalState.draws, draws.length, key)
    assert.equal(record.webState.draws, draws.length, key)
    assert.equal(record.originalState.helpCalls, 1, key)
    assert.equal(record.originalState.lost, failures === 3, key)
    assert.equal(record.originalState.docked, failures < 3, key)
    assertHelpTranscripts(record, '3,3', failures, 1, key)
    if (failures < 3) assert.deepEqual(record.originalState.sector, [5, 3], key)
  }
  t.diagnostic(`${cases.length} synthetic same-quadrant cases cover retries and three-attempt exhaustion`)
})

test('rescue initializes a remote hostile destination before landing', t => {
  for (const failures of [0, 1, 2, 3]) {
    const draws = [0.5, 0.6, 0.6, 0.6, ...Array(failures).fill(0.1)]
    if (failures < 3) draws.push(0.9, 0.1, 0.5, 0.1, 0.1)
    const result = run(draws.join(','), '--remote-hostile', 'help')
    const key = `failures=${failures}`
    assert.equal(result.status, 0, `${key}: ${result.stderr}`)
    const record = JSON.parse(result.stdout)
    assert.deepEqual(record.differingFields, failures === 3 ? ['shipCell', 'sectors'] : [], key)
    assert.deepEqual(record.originalState.quadrant, [4, 4], key)
    assert.deepEqual(record.originalState.sector, [5, 5], key)
    assert.deepEqual(record.originalState.enemies, [{ x: 5, y: 6, power: 250 }], key)
    assert.equal(record.originalState.draws, draws.length, key)
    assert.equal(record.webState.draws, draws.length, key)
    assert.equal(record.originalState.docked, failures < 3, key)
    assert.equal(record.originalState.lost, failures === 3, key)
    assertHelpTranscripts(record, '4,4', failures, 2, key)
  }
  t.diagnostic('Four synthetic hostile-destination cases compare placement, retry outcomes and complete transcripts')
})

test('capture and replacement preserve their known state differences', () => {
  const captured = run('', 'abandon')
  assert.equal(captured.status, 0, captured.stderr)
  const loss = JSON.parse(captured.stdout)
  assert.deepEqual(loss.differingFields, ['crew'])
  assert.equal(loss.originalState.crew, 300)
  assert.equal(loss.webState.crew, 0)

  const exchange = run('0.5,0.45,0.45,0.1,0.5', 'dock', 'undock', 'abandon')
  assert.equal(exchange.status, 0, exchange.stderr)
  const records = exchange.stdout.trim().split('\n').map(line => JSON.parse(line))
  assert.equal(records.length, 3)
  assert.deepEqual(records[2].differingFields, ['sector', 'draws'])
  assert.equal(records[2].originalState.ship, 'fairie')
  assert.equal(records[2].webState.ship, 'fairie')
  assert.equal(records[2].originalState.phaserRepairAt, null)
  assert.equal(records[2].webState.phaserRepairAt, null)
})

test('scan settings persist and both scans update the chart', () => {
  const result = run('', 'status', 'srscan no', 'srscan', 'srscan yes', 'lrscan')
  assert.equal(result.status, 0, result.stderr)
  const records = result.stdout.trim().split('\n').map(line => JSON.parse(line))
  assert.equal(records.length, 5)
  for (const record of records) assert.deepEqual(record.differingFields, [])
  assert.equal(records[1].originalState.showScanStatus, false)
  assert.equal(records[2].webState.showScanStatus, false)
  assert.equal(records[3].webState.showScanStatus, true)
  assert.equal(records[1].originalState.chart.filter(value => value !== null).length, 1)
  assert.equal(records[4].webState.chart.filter(value => value !== null).length, 9)
  assert.doesNotMatch(records[2].originalTranscript, /stardate/)
  assert.match(records[3].originalTranscript, /stardate/)
})

test('random exhaustion and unsupported commands fail explicitly', () => {
  const exhausted = run('0.5', 'help')
  assert.notEqual(exhausted.status, 0)
  assert.match(exhausted.stderr, /Random stream exhausted/)
  const unsupported = run('', 'phasers')
  assert.notEqual(unsupported.status, 0)
  assert.match(unsupported.stderr, /Usage:/)
})
