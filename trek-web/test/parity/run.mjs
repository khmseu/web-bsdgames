import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { command, startSeededMission } from '../../src/game.ts'

const here = dirname(fileURLToPath(import.meta.url))
const original = resolve(here, '../../../debian-source/bsdgames-2.17/trek')
const supported = new Set(['dock', 'undock', 'help', 'abandon', 'status', 'lrscan',
  'srscan', 'srscan yes', 'srscan no'])

function execute(program, args) {
  const result = spawnSync(program, args, { encoding: 'utf8', timeout: 10000 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${program} failed (${result.status}): ${result.stderr.trim()}`)
  return result.stdout
}

function fixture(remoteHostile) {
  const game = startSeededMission('short', 'novice', 7).game
  for (const row of game.galaxy) for (const quadrant of row) {
    Object.assign(quadrant, { stars: 0, holes: 0, klingons: 0, bases: 0, system: null, scanned: null })
  }
  game.galaxy[3][3].bases = 1
  game.galaxy[0][0].klingons = 1
  Object.assign(game, {
    quadrant: [3, 3], sector: [5, 5], sectors: Array.from({ length: 10 }, () => Array(10).fill('.')),
    enemies: [], baseLocations: [[3, 3]], klingons: 1, energy: 3200, torpedoes: 4,
    shields: 1000, shieldsUp: true, docked: false, crew: 300, brigSpace: 350,
    captivesDelivered: 0, helpCalls: 0, casualties: 0, stardate: 3200, startDate: 3200,
    timeLeft: 10, lifeSupportReserves: 5, warp: 5, warpRepairAt: null, torpedoRepairAt: null,
    won: false, lost: null,
  })
  for (const device of Object.keys(game.deviceRepairs)) game.deviceRepairs[device] = null
  game.deviceRepairs.phasers = 3201
  game.sectors[5][5] = 'E'
  game.sectors[5][4] = '#'
  if (remoteHostile) {
    game.galaxy[3][3].bases = 0
    Object.assign(game.galaxy[4][4], { bases: 1, klingons: 1 })
    game.baseLocations = [[4, 4]]
    game.klingons = 2
    game.sectors[5][4] = '.'
  }
  return game
}

function state(game, draws, remoteHostile) {
  const [x, y] = game.sector
  return {
    quadrant: game.quadrant, sector: game.sector, ship: game.ship, warp: game.warp,
    energy: game.energy, torpedoes: game.torpedoes,
    shields: game.shields, shieldsUp: game.shieldsUp, docked: game.docked, crew: game.crew,
    brigSpace: game.brigSpace, captivesDelivered: game.captivesDelivered, helpCalls: game.helpCalls,
    casualties: game.casualties, stardate: game.stardate, timeLeft: game.timeLeft,
    phaserRepairAt: game.deviceRepairs.phasers, shipCell: game.sectors[x][y],
    lost: game.lost !== null, draws, showScanStatus: game.showScanStatus,
    chart: game.galaxy.flatMap(row => row.map(quadrant => quadrant.scanned)),
    ...(remoteHostile ? {
      sectors: game.sectors.map(row => row.join('')),
      enemies: game.enemies.map(({ x, y, power }) => ({ x, y, power })),
    } : {}),
  }
}

function main() {
  const [drawString, ...args] = process.argv.slice(2)
  const remoteHostile = args[0] === '--remote-hostile'
  const commands = remoteHostile ? args.slice(1) : args
  if (drawString === undefined || commands.length === 0 || commands.some(item => !supported.has(item))) {
    throw new Error('Usage: node test/parity/run.mjs <comma-separated-draws-or-empty-string> [--remote-hostile] <command>...')
  }
  const draws = drawString === '' ? [] : drawString.split(',').map(value => {
    if (value.trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) >= 1) {
      throw new Error(`Invalid random draw: ${value}`)
    }
    return Number(value)
  })
  const directory = mkdtempSync(join(tmpdir(), 'trek-parity-'))
  const executable = join(directory, 'original')
  let output
  try {
    const sources = ['dock.c', 'help.c', 'abandon.c', 'srscan.c', 'lrscan.c', 'check_out.c',
      'initquad.c', 'compkl.c', 'damaged.c', 'dumpssradio.c',
      'systemname.c', 'schedule.c', 'out.c', 'lose.c', 'score.c', 'externs.c']
    execute('cc', ['-Dlint', '-I', original, '-o', executable, join(here, 'original.c'),
      ...sources.map(source => join(original, source)), '-lm'])
    output = execute(executable, [draws.join(','), ...(remoteHostile ? ['--remote-hostile'] : []), ...commands])
  } finally {
    try { unlinkSync(executable) } catch (error) { if (error.code !== 'ENOENT') throw error }
    rmdirSync(directory)
  }

  const blocks = [...output.matchAll(/@@BEGIN (\d+)\n([\s\S]*?)@@STATE ([^\n]+)\n@@END\n/g)]
  let end = 0
  if (!blocks.length || blocks.some((block, index) => {
    const invalid = Number(block[1]) !== index || block.index !== end
    end = block.index + block[0].length
    return invalid
  }) || end !== output.length) {
    throw new Error('Original harness returned malformed output')
  }
  const game = fixture(remoteHostile)
  let used = 0
  for (let index = 0; index < blocks.length; index++) {
    const originalState = JSON.parse(blocks[index][3])
    const webTranscript = command(game, commands[index], () => {
      if (used >= draws.length) throw new Error(`Web random stream exhausted after ${used} draws`)
      return draws[used++]
    })
    const webState = state(game, used, remoteHostile)
    const differences = Object.keys(webState).filter(key =>
      JSON.stringify(originalState[key]) !== JSON.stringify(webState[key]))
    console.log(JSON.stringify({
      command: commands[index], originalTranscript: blocks[index][2], webTranscript,
      originalState, webState, differingFields: differences,
    }))
    if (game.lost || game.won) {
      if (index + 1 !== blocks.length) throw new Error('Implementations stopped after different commands')
      break
    }
  }
  if (blocks.length !== commands.length && !game.lost && !game.won) {
    throw new Error('Original harness ended before all commands ran')
  }
}

try {
  main()
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
