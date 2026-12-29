// Derived from BSD Trek's setup.c, initquad.c, srscan.c, lrscan.c, move.c,
// warp.c, impulse.c, setwarp.c, dock.c, shield.c, computer.c, phaser.c,
// compkl.c, kill.c, torped.c, capture.c, events.c, checkcond.c, lose.c, score.c,
// visual.c, rest.c, damage.c, dcrept.c, nova.c, snova.c, win.c, help.c, dumpme.c, ram.c, destruct.c, attack.c, klmove.c, and abandon.c.
// Copyright (c) 1980, 1993 The Regents of the University of California.
// See public/LICENSE.trek for the redistribution conditions and disclaimer.

export type Length = 'short' | 'medium' | 'long'
export type Skill = 'novice' | 'fair' | 'good' | 'expert' | 'commodore' | 'impossible'
export type Ship = 'enterprise' | 'fairie'
export type Sector = '.' | 'E' | 'K' | '#' | '@' | '*' | ' '

export const deviceNames = {
  shortScan: 'Short-range scanners',
  longScan: 'Long-range scanners',
  phasers: 'Phasers',
  impulse: 'Impulse engines',
  shields: 'Shield control',
  computer: 'Computer',
  radio: 'Subspace radio',
  lifeSupport: 'Life support',
  navigation: 'Navigation system',
  cloak: 'Cloaking device',
  transporter: 'Transporter',
  shuttle: 'Shuttlecraft',
} as const
export type Device = keyof typeof deviceNames

export function newDeviceRepairs(): Record<Device, number | null> {
  return {
    shortScan: null, longScan: null, phasers: null, impulse: null,
    shields: null, computer: null, radio: null, lifeSupport: null,
    navigation: null, cloak: null, transporter: null, shuttle: null,
  }
}

export interface Quadrant {
  stars: number
  holes: number
  klingons: number
  bases: number
  system: string | null
  scanned: number | null
}

export interface Klingon {
  x: number
  y: number
  power: number
}

export interface BaseAttack {
  quadrant: [number, number]
  destroyAt: number
  reported: boolean
}

export interface SystemDistress {
  quadrant: [number, number]
  system: string
  nextAt: number | null
  occupied: boolean
  reported: boolean
}

export function knownBaseAttacks(game: Game): BaseAttack[] {
  return game.baseAttacks.filter(attack => attack.reported)
}

export function knownSystemDistresses(game: Game): SystemDistress[] {
  return game.systemDistresses.filter(call => call.reported)
}

export interface Game {
  length: Length
  skill: Skill
  ship: Ship
  galaxy: Quadrant[][]
  baseLocations: [number, number][]
  sectors: Sector[][]
  enemies: Klingon[]
  quadrant: [number, number]
  sector: [number, number]
  stardate: number
  startDate: number
  timeLeft: number
  supernovaAt: number | null
  tractorAt: number | null
  baseAttackAt: number | null
  systemDistressAt: number | null
  snapshotAt: number | null
  snapshotTaken: boolean
  missionSeed: number | null
  seedOpeningAttack: boolean | null
  randomState: number | null
  systemDistresses: SystemDistress[]
  pendingSystemLosses: { quadrant: [number, number]; system: string }[]
  baseAttacks: BaseAttack[]
  pendingBaseLosses: [number, number][]
  klingons: number
  klingonsKilled: number
  basesDestroyed: number
  systemsDestroyed: number
  starsDestroyed: number
  helpCalls: number
  casualties: number
  klingonPower: number
  energy: number
  torpedoes: number
  torpedoRepairAt: number | null
  warpRepairAt: number | null
  deviceRepairs: Record<Device, number | null>
  lifeSupportReserves: number
  navigationUncalibrated: boolean
  shields: number
  shieldsUp: boolean
  cloaked: boolean
  cloakReady: boolean
  docked: boolean
  crew: number
  brigSpace: number
  captivesDelivered: number
  won: boolean
  terminated: boolean
  selfDestructed: boolean
  promotion: string | null
  lost: 'energy' | 'time' | 'nova' | 'supernova' | 'rematerialization' | 'warp' | 'star' | 'destruct' | 'lifeSupport' | 'crew' | 'barrier' | 'attack' | 'captured' | null
  warp: number
  showScanStatus: boolean
}

export function shipName(game: Game): string {
  return game.ship === 'fairie' ? 'Fairie Queene' : 'Enterprise'
}

export function shipSymbol(game: Game): 'E' | 'Q' {
  return game.ship === 'fairie' ? 'Q' : 'E'
}

const crewCapacity = 387
const brigCapacity = 400

export function shipLimits(game: Game): { energy: number; shields: number; torpedoes: number; crew: number; brig: number } {
  return game.ship === 'fairie'
    ? { energy: 3000, shields: 1250, torpedoes: 6, crew: crewCapacity, brig: brigCapacity }
    : { energy: 5000, shields: 1500, torpedoes: 10, crew: crewCapacity, brig: brigCapacity }
}

const lengths: Record<Length, number> = { short: 1, medium: 2, long: 4 }
const skills: Skill[] = ['novice', 'fair', 'good', 'expert', 'commodore', 'impossible']
export function maxStarbases(skill: Skill): number {
  return 6 - skills.indexOf(skill)
}

export function lifeSupportCapacity(skill: Skill): number {
  return (5 - skills.indexOf(skill)) * 2
}

export function initialKlingonPower(skill: Skill): number {
  const level = skills.indexOf(skill) + 1
  return 100 + 150 * level + (level >= 6 ? 150 : 0)
}

export function exchangeCaptivesRequired(game: Game): number {
  return 20 * (skills.indexOf(game.skill) + 1)
}

export function promotionForSkill(skill: Skill): string {
  const index = skills.indexOf(skill)
  return index === skills.length - 1
    ? 'Promoted to Commodore Emeritus.'
    : `Promoted from ${skills[index]} to ${skills[index + 1]}.`
}

const systemNames = [
  'Talos IV', 'Rigel III', 'Deneb VII', 'Canopus V', 'Icarus I',
  'Prometheus II', 'Omega VII', 'Elysium I', 'Scalos IV', 'Procyon IV',
  'Arachnid I', 'Argo VIII', 'Triad III', 'Echo IV', 'Nimrod III',
  'Nemisis IV', 'Centarurus I', 'Kronos III', 'Spectros V', 'Beta III',
  'Gamma Tranguli VI', 'Pyris III', 'Triachus', 'Marcus XII', 'Kaland',
  'Ardana', 'Stratos', 'Eden', 'Arrikis', 'Epsilon Eridani IV', 'Exo III',
]

export const systemCount = systemNames.length

export function isSystemName(name: string): boolean {
  return systemNames.includes(name)
}

function randomValue(random: () => number): number {
  const value = random()
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError('Random values must be in [0, 1).')
  }
  return value
}

function randomInt(random: () => number, max: number): number {
  return Math.floor(randomValue(random) * max)
}

function nextRandomState(state: number): number {
  return (Math.imul(state, 1664525) + 1013904223) >>> 0
}

function scheduleSupernova(stardate: number, length: Length, random: () => number): number {
  const sample = Math.max(randomValue(random), Number.MIN_VALUE)
  const delay = -0.5 * (6 * lengths[length] + 2) * Math.log(sample)
  return stardate + Math.max(delay, Math.abs(stardate) * Number.EPSILON)
}

function scheduleTractor(stardate: number, length: Length, klingons: number, random: () => number): number {
  const sample = Math.max(randomValue(random), Number.MIN_VALUE)
  const delay = -25 * (6 * lengths[length] + 2) * Math.log(sample) / klingons
  return stardate + Math.max(delay, Math.abs(stardate) * Number.EPSILON)
}

function scheduleBaseAttack(stardate: number, length: Length, random: () => number): number {
  const sample = Math.max(randomValue(random), Number.MIN_VALUE)
  const delay = -(6 * lengths[length] + 2) * Math.log(sample)
  return stardate + Math.max(delay, Math.abs(stardate) * Number.EPSILON)
}

function scanValue(q: Quadrant): number {
  return q.klingons * 100 + q.bases * 10 + q.stars
}

function forgetKlingon(q: Quadrant): void {
  if (q.scanned !== null && q.scanned < 1000) q.scanned = q.scanned >= 100 ? q.scanned - 100 : null
}

function sortEnemies(enemies: Klingon[], sector: [number, number]): void {
  const distance = (enemy: Klingon) => {
    const dx = sector[0] - enemy.x
    const dy = sector[1] - enemy.y
    return Math.sqrt(dx * dx + dy * dy)
  }
  enemies.sort((a, b) => distance(a) - distance(b))
}

function emptySector(sectors: Sector[][], random: () => number): [number, number] {
  let x = randomInt(random, 10)
  let y = randomInt(random, 10)
  let attempts = 0
  while (sectors[x]![y] !== '.' && attempts++ < 100) {
    x = randomInt(random, 10)
    y = randomInt(random, 10)
  }
  if (sectors[x]![y] !== '.') {
    x = sectors.findIndex(row => row.includes('.'))
    if (x < 0) throw new Error('Quadrant has no free sectors.')
    y = sectors[x]!.indexOf('.')
  }
  return [x, y]
}

function initializeSectors(current: Quadrant, sector: [number, number], klingonPower: number, random: () => number): { sectors: Sector[][]; enemies: Klingon[] } {
  const sectors: Sector[][] = Array.from({ length: 10 }, () => Array<Sector>(10).fill('.'))
  const enemies: Klingon[] = []
  sectors[sector[0]]![sector[1]] = 'E'
  function place(symbol: Sector, count: number) {
    for (let i = 0; i < count; i++) {
      const [x, y] = emptySector(sectors, random)
      sectors[x]![y] = symbol
      if (symbol === 'K') enemies.push({ x, y, power: klingonPower })
    }
  }
  place('K', current.klingons)
  place('#', current.bases)
  place('@', current.system ? 1 : 0)
  place(' ', current.holes)
  place('*', current.stars - (current.system ? 1 : 0))
  sortEnemies(enemies, sector)
  return { sectors, enemies }
}

export function newGame(length: Length, skill: Skill, random = Math.random): Game {
  const lengthValue = lengths[length]
  const skillValue = skills.indexOf(skill) + 1
  if (lengthValue === undefined || skillValue === 0) throw new RangeError('Invalid mission settings.')
  const maxBases = maxStarbases(skill)
  const baseCount = maxBases === 1 ? 1 : randomInt(random, maxBases - 1) + 2
  const generated = Math.floor(skillValue * lengthValue * 3.5 * (randomValue(random) + 0.75))
  // The original stores this intermediate value in a signed char.
  const signedCount = generated > 127 ? generated - 256 : generated
  const klingons = Math.max(signedCount, skillValue * lengthValue * 5)
  const stardate = (randomInt(random, 20) + 20) * 100
  const sector: [number, number] = [randomInt(random, 10), randomInt(random, 10)]
  const galaxy = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, (): Quadrant => {
      const stars = randomInt(random, 9) + 1
      return {
        stars, holes: Math.max(0, randomInt(random, 3) - Math.floor(stars / 5)),
        klingons: 0, bases: 0, system: null, scanned: null,
      }
    }),
  )
  function pickQuadrant(accept: (quadrant: Quadrant) => boolean): [number, number] {
    for (let attempt = 0; attempt < 100; attempt++) {
      const x = randomInt(random, 8)
      const y = randomInt(random, 8)
      if (accept(galaxy[x]![y]!)) return [x, y]
    }
    const x = galaxy.findIndex(row => row.some(accept))
    if (x < 0) throw new Error('No suitable quadrant is available.')
    return [x, galaxy[x]!.findIndex(accept)]
  }
  for (const system of systemNames) {
    const [x, y] = pickQuadrant(q => q.system === null)
    galaxy[x]![y]!.system = system
  }
  let quadrant: [number, number] = [0, 0]
  const baseLocations: [number, number][] = []
  for (let i = 0; i < baseCount; i++) {
    const [x, y] = pickQuadrant(q => q.bases === 0)
    const q = galaxy[x]![y]!
    q.bases = 1
    q.scanned = 1001
    baseLocations.push([x, y])
    if (i === 0) quadrant = [x, y]
  }
  let remaining = klingons
  while (remaining > 0) {
    const group = Math.min(randomInt(random, 4) + 1, remaining)
    const [x, y] = pickQuadrant(q => q.klingons + group <= 9)
    galaxy[x]![y]!.klingons += group
    remaining -= group
  }
  const current = galaxy[quadrant[0]]![quadrant[1]]!
  const klingonPower = initialKlingonPower(skill)
  const { sectors, enemies } = initializeSectors(current, sector, klingonPower, random)
  current.scanned = scanValue(current)
  return {
    length, skill, ship: 'enterprise', galaxy, baseLocations, sectors, enemies, quadrant, sector, stardate, startDate: stardate,
    supernovaAt: scheduleSupernova(stardate, length, random),
    tractorAt: scheduleTractor(stardate, length, klingons, random),
    baseAttackAt: scheduleBaseAttack(stardate, length, random),
    systemDistressAt: scheduleBaseAttack(stardate, length, random),
    snapshotAt: scheduleSupernova(stardate, length, random),
    snapshotTaken: false,
    missionSeed: null,
    seedOpeningAttack: null,
    randomState: null,
    systemDistresses: [],
    pendingSystemLosses: [],
    baseAttacks: [],
    pendingBaseLosses: [],
    timeLeft: 6 * lengthValue + 2, klingons, klingonsKilled: 0, basesDestroyed: 0, systemsDestroyed: 0, starsDestroyed: 0, helpCalls: 0, casualties: 0,
    klingonPower,
    energy: 5000, torpedoes: 10, torpedoRepairAt: null, warpRepairAt: null, deviceRepairs: newDeviceRepairs(), lifeSupportReserves: lifeSupportCapacity(skill), navigationUncalibrated: false, shields: 1500, shieldsUp: true, cloaked: false, cloakReady: true, docked: false,
    crew: crewCapacity, brigSpace: brigCapacity, captivesDelivered: 0, won: false, terminated: false, selfDestructed: false, promotion: null, lost: null, warp: 5, showScanStatus: true,
  }
}

export function startMission(length: Length, skill: Skill, random = Math.random, openingAttack = false): { game: Game; briefing: string; scan: string; openingReport: string[] } {
  const game = newGame(length, skill, random)
  const briefing = [
    `Mission initialized. ${game.klingons} Klingons remain.`,
    `Starbases: ${game.baseLocations.map(location => location.join(',')).join('; ')}.`,
    `Initial Klingon power: ${game.klingonPower} units.`,
  ].join('\n')
  const scan = shortScan(game)
  const openingReport = openingAttack ? klingonAttack(game, random, false, undefined, true) : []
  return { game, briefing, scan, openingReport }
}

export function startSeededMission(length: Length, skill: Skill, seed: number, openingAttack = false): ReturnType<typeof startMission> {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Mission seed must be an unsigned 32-bit integer.')
  let state = seed
  const mission = startMission(length, skill, () => {
    state = nextRandomState(state)
    return state / 0x100000000
  }, openingAttack)
  mission.game.missionSeed = seed
  mission.game.seedOpeningAttack = openingAttack
  mission.game.randomState = state
  mission.briefing += `\nMission seed: ${seed}.`
  return mission
}

export function condition(game: Game): 'GREEN' | 'YELLOW' | 'RED' | 'DOCKED' {
  if (game.docked) return 'DOCKED'
  if (game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.klingons > 0) return 'RED'
  return game.energy < 1000 ? 'YELLOW' : 'GREEN'
}

export function formatWarpFactor(factor: number): string {
  return Number.isInteger(factor) ? `${factor}.0` : String(factor)
}

export function status(game: Game): string {
  const limits = shipLimits(game)
  return [
    `Stardate ${game.stardate.toFixed(2)}   Condition ${condition(game)}`,
    `Ship ${shipName(game)}`,
    `Position ${game.quadrant.join(',')}/${game.sector.join(',')}   Warp ${formatWarpFactor(game.warp)}`,
    `Warp engines ${game.warpRepairAt === null ? 'operational' : 'damaged'}   Torpedo tubes ${game.torpedoRepairAt === null ? 'operational' : 'damaged'}`,
    `Navigation ${game.deviceRepairs.navigation !== null ? 'damaged' : 'operational'}${game.navigationUncalibrated ? ', requires calibration' : ''}`,
    `Energy ${game.energy}   Torpedoes ${game.torpedoes}   Shields ${game.deviceRepairs.shields !== null ? 'damaged' : game.shieldsUp ? 'up' : 'down'}, ${Math.floor(100 * game.shields / limits.shields)}% (${game.shields}/${limits.shields} units)`,
    `Cloaking device ${game.ship === 'fairie' ? 'unavailable' : `${game.cloaked ? 'up' : 'down'}${game.cloaked && !game.cloakReady ? ', engaging' : ''}${game.deviceRepairs.cloak !== null ? ', damaged' : ''}`}`,
    `Life support ${game.deviceRepairs.lifeSupport === null ? 'active' : `damaged, reserves ${formatStardates(game.lifeSupportReserves)}`}`,
    `Klingons left ${game.klingons}   Time left ${formatStardates(game.timeLeft)}`,
    `Crew ${game.crew}   Casualties ${game.casualties}   Brig space ${game.brigSpace}   Klingon power ${game.klingonPower}`,
    ...(game.ship === 'enterprise' ? [
      `Shuttlecraft ${game.deviceRepairs.shuttle === null ? 'operational' : 'damaged'}   Transporter ${game.deviceRepairs.transporter === null ? 'operational' : 'damaged'}`,
    ] : []),
    `Delivered captives ${game.captivesDelivered}${game.ship === 'enterprise' ? ` / ${exchangeCaptivesRequired(game)} required for exchange` : ''}`,
    `Length ${game.length}   Skill ${game.skill}`,
    ...(game.randomState !== null ? [
      `Mission seed ${game.missionSeed ?? 'unknown'}   Opening attack ${game.seedOpeningAttack === null ? 'unknown' : game.seedOpeningAttack ? 'enabled' : 'disabled'}`,
    ] : []),
  ].join('\n')
}

export function localSystemStatus(game: Game): string | null {
  const [x, y] = game.quadrant
  const system = game.galaxy[x]![y]!.system
  if (system === null) return null
  const distressed = game.systemDistresses.some(call => call.quadrant[0] === x && call.quadrant[1] === y)
  return `${distressed ? 'Distressed ' : ''}Starsystem ${system}`
}

export function shortScan(game: Game): string {
  if (game.deviceRepairs.shortScan !== null && !game.docked) return 'Short-range scanners are damaged.'
  const q = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
  q.scanned = q.stars < 0 ? 1000 : scanValue(q)
  const system = localSystemStatus(game)
  return [
    ...(game.docked && game.deviceRepairs.shortScan !== null ? ['Using starbase short-range scanners.'] : []),
    'Short range sensor scan',
    '  0 1 2 3 4 5 6 7 8 9',
    ...game.sectors.map((row, i) => `${i} ${row.map(cell => cell === 'E' ? shipSymbol(game) : cell).join(' ')}`),
    ...(system ? [system] : []),
    ...(game.showScanStatus ? [status(game)] : []),
  ].join('\n')
}

export function longScan(game: Game): string {
  if (game.deviceRepairs.longScan !== null && !game.docked) return 'Long-range scanners are damaged.'
  const [x, y] = game.quadrant
  const rows = [
    ...(game.docked && game.deviceRepairs.longScan !== null ? ['Using starbase long-range scanners.'] : []),
    `Long range scan for quadrant ${x},${y}`,
  ]
  for (let i = x - 1; i <= x + 1; i++) {
    const cells: string[] = []
    for (let j = y - 1; j <= y + 1; j++) {
      if (i < 0 || i >= 8 || j < 0 || j >= 8) {
        cells.push('  *')
      } else {
        const q = game.galaxy[i]![j]!
        q.scanned = q.stars < 0 ? 1000 : scanValue(q)
        cells.push(q.scanned === 1000 ? '///' : String(q.scanned).padStart(3))
      }
    }
    rows.push(cells.join(' | '))
  }
  return rows.join('\n')
}

export function chartCell(game: Game, x: number, y: number): string {
  if (game.quadrant[0] === x && game.quadrant[1] === y) return '$$$'
  const scanned = game.galaxy[x]![y]!.scanned
  if (scanned === null) return '...'
  if (scanned === 1000) return '///'
  if (scanned !== null && scanned > 1000) return '.1.'
  return String(scanned).padStart(3)
}

export function chartCellDescription(game: Game, x: number, y: number): string {
  const cell = chartCell(game, x, y)
  if (cell === '$$$') return 'Current quadrant'
  if (cell === '...') return 'Unknown'
  if (cell === '///') return 'Supernova'
  if (cell === '.1.') return 'Known starbase; other details unknown'
  const value = Number(cell)
  return `Last scan: ${Math.floor(value / 100)} Klingons, ${Math.floor(value / 10) % 10} starbases, ${value % 10} stars`
}

export function chartedStarbases(game: Game): [number, number][] {
  const locations: [number, number][] = []
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      const cell = chartCell(game, x, y)
      if (cell === '.1.' || /^\s*\d+$/.test(cell) && Math.floor(Number(cell) / 10) % 10 > 0) locations.push([x, y])
    }
  }
  const [qx, qy] = game.quadrant
  const distanceSquared = ([x, y]: [number, number]) => (x - qx) ** 2 + (y - qy) ** 2
  return locations.sort((a, b) => distanceSquared(a) - distanceSquared(b) || a[0] - b[0] || a[1] - b[1])
}

export function chart(game: Game): string {
  const header = `  ${Array.from({ length: 8 }, (_, i) => `-${i}-`).join(' ')}`
  const rows = game.galaxy.map((row, x) =>
    `${x} ${row.map((_, y) => chartCell(game, x, y)).join(' ')} ${x}`,
  )
  return ['Computer record of galaxy', header, ...rows, header].join('\n')
}

export function calculateCourse(game: Game, quadrant: [number, number], sector: [number, number]): { course: number; distance: number } {
  const dx = game.quadrant[0] + game.sector[0] / 10 - (quadrant[0] + sector[0] / 10)
  const dy = quadrant[1] + sector[1] / 10 - (game.quadrant[1] + game.sector[1] / 10)
  let angle = Math.atan2(dy, dx)
  if (angle < 0) angle += 6.283185307
  const course = Math.floor(angle * 57.29577951 + 0.5)
  return { course, distance: Math.sqrt(dx * dx + dy * dy) }
}

function courseTo(game: Game, quadrant: [number, number], sector: [number, number]): string {
  const { course, distance } = calculateCourse(game, quadrant, sector)
  return `course ${course}  dist ${distance.toFixed(3)}`
}

function trajectory(game: Game): string {
  if (game.deviceRepairs.shortScan !== null && !game.docked) return 'Short-range scanners are damaged.'
  const reports = game.enemies.map(enemy =>
    `Klingon at ${enemy.x},${enemy.y}: ${courseTo(game, game.quadrant, [enemy.x, enemy.y])}`,
  )
  if (!reports.length) reports.push('No Klingons in this quadrant.')
  if (game.docked && game.deviceRepairs.shortScan !== null) reports.unshift('Using starbase short-range scanners.')
  return reports.join('\n')
}

function computerTarget(game: Game, input: string, mode: 'course' | 'move'): { quadrant: [number, number]; sector: [number, number] } | string {
  const current = /^\/\s*(\d+)(?:\s*,\s*|\s+)(\d+)$/.exec(input)
  const full = /^(\d+)(?:\s*,\s*|\s+)(\d+)(?:\s*\/\s*|\s+)(\d+)(?:\s*,\s*|\s+)(\d+)$/.exec(input)
  if (!current && !full) return `Usage: computer ${mode} qx,qy/sx,sy | /sx,sy${mode === 'move' ? ' [yes|no] [raise]' : ''}`
  const quadrant: [number, number] = current ? game.quadrant : [Number(full![1]), Number(full![2])]
  const sector: [number, number] = current ? [Number(current[1]), Number(current[2])] : [Number(full![3]), Number(full![4])]
  if (quadrant.some(value => value >= 8) || sector.some(value => value >= 10)) {
    return 'Quadrants must be 0 to 7 and sectors must be 0 to 9.'
  }
  return { quadrant, sector }
}

function computerCourse(game: Game, input: string): string {
  const target = computerTarget(game, input, 'course')
  if (typeof target === 'string') return target
  const { quadrant, sector } = target
  return `${game.quadrant.join(',')}/${game.sector.join(',')} to ${quadrant.join(',')}/${sector.join(',')}: ${courseTo(game, quadrant, sector)}`
}

function formatEstimateInput(value: number): string {
  const formatted = value.toFixed(2)
  return Number(formatted) === value ? formatted : String(value)
}

export function formatStardates(time: number): string {
  const formatted = time.toFixed(2)
  if (Number(formatted) === 0 && time !== 0) return time > 0 ? '<0.01' : '>-0.01'
  return formatted
}

function computerEstimate(game: Game, mode: 'pheff' | 'warpcost' | 'impcost', args: string[]): string {
  const usage = mode === 'warpcost' ? 'computer warpcost distance [warp-factor]' : `computer ${mode} ${mode === 'pheff' ? 'range' : 'distance'}`
  if (args.length < 1 || args.length > (mode === 'warpcost' ? 2 : 1)) return `Usage: ${usage}`
  const distance = Number(args[0])
  if (!Number.isFinite(distance) || distance < 0) return 'Range or distance must be a non-negative number.'
  if (mode === 'pheff') {
    const effectiveness = Math.floor(98 * 0.9 ** (distance * 10) + 0.5)
    return `Phasers are ${effectiveness}% effective at that range.`
  }
  if (mode === 'impcost') {
    const cost = Math.trunc(20 + 100 * distance)
    const time = distance / 0.095
    if (!Number.isSafeInteger(cost) || !Number.isFinite(time)) return 'Distance is too large to estimate.'
    return `Impulse distance ${formatEstimateInput(distance)} costs ${formatStardates(time)} stardates and ${cost} energy units.`
  }
  const requestedWarp = args[1] === undefined ? game.warp : Number(args[1])
  if (!Number.isFinite(requestedWarp)) return 'Warp factor must be a number.'
  const warp = requestedWarp <= 0 ? game.warp : requestedWarp
  const cost = Math.trunc((distance + 0.05) * warp * warp * warp)
  const time = 10 * distance / (warp ** 2)
  if (!Number.isSafeInteger(cost) || !Number.isSafeInteger(cost * 2) || !Number.isFinite(time)) return 'Distance or warp factor is too large or small to estimate.'
  return `Warp ${formatEstimateInput(warp)} distance ${formatEstimateInput(distance)} costs ${formatStardates(time)} stardates and ${cost} energy units (${cost * 2} with shields up).`
}

function dock(game: Game): string {
  if (game.docked) return `${shipName(game)} is already docked.`
  const [x, y] = game.sector
  const adjacent = game.sectors.some((row, i) =>
    Math.abs(i - x) <= 1 && row.some((cell, j) => Math.abs(j - y) <= 1 && cell === '#'),
  )
  if (!adjacent) return `${shipName(game)} is not adjacent to a starbase.`
  const limits = shipLimits(game)
  game.energy = limits.energy
  game.torpedoes = limits.torpedoes
  game.shields = limits.shields
  game.crew = limits.crew
  game.lifeSupportReserves = lifeSupportCapacity(game.skill)
  game.navigationUncalibrated = false
  game.captivesDelivered += limits.brig - game.brigSpace
  game.brigSpace = limits.brig
  game.shieldsUp = false
  game.cloaked = false
  setDocked(game, true)
  return [`${shipName(game)} docked. Supplies replenished; shields are down.`, ...receiveDistressReports(game)].join('\n')
}

function receiveDistressReports(game: Game): string[] {
  const reports: string[] = []
  for (const loss of game.pendingSystemLosses) {
    reports.push(`Distress call for ${loss.system} in quadrant ${loss.quadrant.join(',')} is no longer active.`)
  }
  game.pendingSystemLosses = []
  for (const [x, y] of game.pendingBaseLosses) {
    reports.push(`Starfleet reports the starbase in quadrant ${x},${y} was destroyed.`)
  }
  game.pendingBaseLosses = []
  for (const attack of game.baseAttacks) {
    if (attack.reported) continue
    attack.reported = true
    reports.push(`Starbase in quadrant ${attack.quadrant.join(',')} is under Klingon attack.`)
  }
  for (const call of game.systemDistresses) {
    if (call.reported) continue
    call.reported = true
    reports.push(`Starsystem ${call.system} in quadrant ${call.quadrant.join(',')} is distressed.`)
  }
  return reports
}

function reportRemoteBaseLoss(game: Game, x: number, y: number): string[] {
  if (game.deviceRepairs.radio !== null) {
    game.pendingBaseLosses.push([x, y])
    return []
  }
  return [`Starfleet reports the starbase in quadrant ${x},${y} was destroyed.`]
}

function callForHelp(game: Game, random: () => number): string {
  if (game.docked) return `${shipName(game)} is already docked.`
  if (game.deviceRepairs.radio !== null) return 'Subspace radio is damaged.'
  let destination: [number, number] | null = null
  let distance = Infinity
  for (const [x, y] of game.baseLocations) {
    if (game.galaxy[x]?.[y]?.bases !== 1) throw new Error('Starbase list does not match the galaxy.')
    const candidate = Math.hypot(x - game.quadrant[0], y - game.quadrant[1])
    if (candidate < distance) {
      destination = [x, y]
      distance = candidate
    }
  }
  if (!destination) return 'No starbase responds to the call for help.'
  game.helpCalls++
  if (distance > 0) {
    const q = game.galaxy[destination[0]]![destination[1]]!
    const initialized = initializeSectors(q, game.sector, game.klingonPower, random)
    game.quadrant = destination
    game.sectors = initialized.sectors
    game.enemies = initialized.enemies
  }
  const baseX = game.sectors.findIndex(row => row.includes('#'))
  const baseY = baseX < 0 ? -1 : game.sectors[baseX]!.indexOf('#')
  if (baseX < 0 || baseY < 0) throw new Error('Quadrant starbase is absent from the sector map.')
  const [oldX, oldY] = game.sector
  game.sectors[oldX]![oldY] = '.'
  const messages = [`Starbase in ${destination.join(',')} responds.`]
  const threshold = Math.pow(1 - Math.pow(0.94, distance), 0.3333333)
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (randomValue(random) > threshold) {
      for (let i = 0; i < 5; i++) {
        const x = baseX + randomInt(random, 3) - 1
        if (x < 0 || x >= 10) continue
        const y = baseY + randomInt(random, 3) - 1
        if (y < 0 || y >= 10 || game.sectors[x]![y] !== '.') continue
        game.sector = [x, y]
        game.sectors[x]![y] = 'E'
        sortEnemies(game.enemies, game.sector)
        messages.push(`Rematerialization attempt ${attempt} succeeds.`, dock(game))
        return messages.join('\n')
      }
    }
    messages.push(`Rematerialization attempt ${attempt} fails.`)
  }
  game.sectors[oldX]![oldY] = 'E'
  messages.push(lose(game, 'rematerialization'))
  return messages.join('\n')
}

function abandon(game: Game, random: () => number): string {
  if (game.ship === 'fairie') return 'The Fairie Queene cannot be abandoned.'
  if (!game.docked && game.deviceRepairs.shuttle !== null) return 'Shuttlecraft is damaged.'
  const messages: string[] = []
  if (!game.docked) {
    messages.push('Officers escape in the shuttlecraft.')
    const system = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.system
    if (system === null || game.deviceRepairs.transporter !== null) {
      game.casualties += game.crew
      messages.push(`Entire crew of ${game.crew} left in space.`)
      game.crew = 0
    } else {
      messages.push(`Crew beams down to ${system}.`)
    }
  }
  if (game.baseLocations.length === 0 || game.captivesDelivered < exchangeCaptivesRequired(game)) {
    messages.push(lose(game, 'captured'))
    return messages.join('\n')
  }
  const destination = game.baseLocations[randomInt(random, game.baseLocations.length)]!
  const quadrant = game.galaxy[destination[0]]![destination[1]]!
  if (quadrant.bases !== 1) throw new Error('Starbase list does not match the galaxy.')
  let initialized: ReturnType<typeof initializeSectors>
  let landing: [number, number][]
  for (let attempt = 0; ; attempt++) {
    initialized = initializeSectors(quadrant, game.sector, game.klingonPower, random)
    initialized.sectors[game.sector[0]]![game.sector[1]] = '.'
    const baseX = initialized.sectors.findIndex(row => row.includes('#'))
    const baseY = initialized.sectors[baseX]!.indexOf('#')
    landing = []
    for (let x = Math.max(0, baseX - 1); x <= Math.min(9, baseX + 1); x++) {
      for (let y = Math.max(0, baseY - 1); y <= Math.min(9, baseY + 1); y++) {
        if (initialized.sectors[x]![y] === '.') landing.push([x, y])
      }
    }
    if (landing.length > 0) break
    if (attempt === 15) {
      const freeX = initialized.sectors.findIndex(row => row.includes('.'))
      if (freeX < 0) throw new Error('Quadrant has no free sectors for the replacement ship.')
      const freeY = initialized.sectors[freeX]!.indexOf('.')
      const x = baseX === 0 ? 1 : baseX - 1
      const y = baseY
      const occupant = initialized.sectors[x]![y]!
      initialized.sectors[freeX]![freeY] = occupant
      initialized.sectors[x]![y] = '.'
      if (occupant === 'K') {
        const enemy = initialized.enemies.find(item => item.x === x && item.y === y)
        if (!enemy) throw new Error('Klingon is absent from the enemy list.')
        enemy.x = freeX
        enemy.y = freeY
      }
      landing.push([x, y])
      break
    }
  }
  game.ship = 'fairie'
  game.quadrant = [...destination]
  game.sector = landing[randomInt(random, landing.length)]!
  game.sectors = initialized.sectors
  game.sectors[game.sector[0]]![game.sector[1]] = 'E'
  game.enemies = initialized.enemies
  sortEnemies(game.enemies, game.sector)
  game.torpedoRepairAt = null
  game.warpRepairAt = null
  game.deviceRepairs = newDeviceRepairs()
  game.warp = 5
  game.docked = false
  messages.push('Starfleet assigns you the Fairie Queene.', dock(game))
  return messages.join('\n')
}

function setDocked(game: Game, docked: boolean): void {
  if (game.docked === docked) return
  for (const device of ['torpedoRepairAt', 'warpRepairAt'] as const) {
    const date = game[device]
    if (date !== null) game[device] = game.stardate + (date - game.stardate) * (docked ? 0.5 : 2)
  }
  for (const device of Object.keys(deviceNames) as Device[]) {
    const date = game.deviceRepairs[device]
    if (date !== null) game.deviceRepairs[device] = game.stardate + (date - game.stardate) * (docked ? 0.5 : 2)
  }
  game.docked = docked
}

function delayRepairs(game: Game, delay: number): void {
  if (game.torpedoRepairAt !== null) game.torpedoRepairAt += delay
  if (game.warpRepairAt !== null) game.warpRepairAt += delay
  for (const device of Object.keys(deviceNames) as Device[]) {
    const date = game.deviceRepairs[device]
    if (date !== null) game.deviceRepairs[device] = date + delay
  }
}

const damageOrder: (Device | 'warpRepairAt' | 'torpedoRepairAt' | null)[] = [
  'warpRepairAt', 'shortScan', 'longScan', 'phasers', 'torpedoRepairAt',
  'impulse', 'shields', 'computer', 'radio', 'lifeSupport', 'navigation',
  'cloak', 'transporter', 'shuttle', null, null,
]

function damageDevice(game: Game, device: typeof damageOrder[number], duration: number): void {
  if (device === null || game.ship === 'fairie' && (device === 'cloak' || device === 'shuttle')) return
  if (device === 'warpRepairAt' || device === 'torpedoRepairAt') {
    const previous = game[device]
    game[device] = previous === null ? game.stardate + duration : game.stardate + (previous - game.stardate + duration)
  } else {
    const previous = game.deviceRepairs[device]
    game.deviceRepairs[device] = previous === null ? game.stardate + duration : game.stardate + (previous - game.stardate + duration)
  }
}

function damageAllDevices(game: Game, random: () => number): void {
  const factor = Math.log(skills.indexOf(game.skill) + 1.5)
  for (const device of damageOrder) {
    const duration = (3 * (randomValue(random) + randomValue(random)) + 1) * factor
    damageDevice(game, device, duration)
  }
  game.shieldsUp = false
}

function collisionDamage(game: Game, random: () => number): string {
  const casualties = 10 + randomInt(random, 20 * (skills.indexOf(game.skill) + 1))
  game.casualties += casualties
  game.crew = Math.max(0, game.crew - casualties)
  const factor = Math.log(skills.indexOf(game.skill) + 1.5)
  for (const device of damageOrder) {
    if (randomInt(random, 100) < 20) continue
    damageDevice(game, device, (2.5 * (randomValue(random) + randomValue(random)) + 1) * factor)
  }
  game.shieldsUp = false
  return `${shipName(game)} heavily damaged; ${casualties} casualties. Shields knocked down.`
}

export function damageReport(game: Game): string {
  const devices: [string, number | null][] = [
    ['Torpedo tubes', game.torpedoRepairAt],
    ['Warp engines', game.warpRepairAt],
    ...(Object.keys(deviceNames) as Device[]).map(device => [deviceNames[device], game.deviceRepairs[device]] as [string, number | null]),
  ]
  const reports = devices.flatMap(([name, date]) => {
    if (date === null) return []
    const remaining = Math.max(0, date - game.stardate)
    const flight = remaining * (game.docked ? 2 : 1)
    const docked = remaining * (game.docked ? 1 : 0.5)
    return [`${name}; repair time ${formatStardates(flight)} stardates in flight, ${formatStardates(docked)} docked.`]
  })
  const unavailable = game.ship === 'fairie' ? '\nCloaking device and shuttlecraft are unavailable on this ship.' : ''
  const summary = reports.length ? reports.join('\n') : game.ship === 'fairie' ? 'No tracked devices damaged.' : 'All tracked devices functional.'
  return `Damage control report: ${summary}${unavailable}`
}

function setShields(game: Game, up: boolean, random: () => number): string {
  if (game.deviceRepairs.shields !== null) return 'Shield control is damaged.'
  if (game.docked) return 'Shields are down while docked.'
  if (game.shieldsUp === up) return `Shields are already ${up ? 'up' : 'down'}.`
  if (up) game.energy -= 40
  game.shieldsUp = up
  const message = `Shields ${up ? 'raised' : 'lowered'}.`
  const messages = [message, ...klingonAttack(game, random, true)]
  if (!game.lost && game.energy <= 0) messages.push(lose(game, 'energy'))
  return messages.join('\n')
}

function setCloak(game: Game, up: boolean, random: () => number): string {
  if (game.ship === 'fairie') return 'The Fairie Queene has no cloaking device.'
  if (game.deviceRepairs.cloak !== null) return 'Cloaking device is damaged.'
  if (game.docked) return 'Cloaking device is down while docked.'
  if (game.cloaked === up) return `Cloaking device is already ${up ? 'up' : 'down'}.`
  game.cloaked = up
  if (up) game.cloakReady = false
  return [`Cloaking device ${up ? 'raised' : 'lowered'}.`, ...klingonAttack(game, random)].join('\n')
}

function lose(game: Game, reason: NonNullable<Game['lost']>): string {
  game.lost = reason
  return `Mission failed: ${lossDescription(reason)}.\n${score(game)}`
}

export function lossDescription(reason: NonNullable<Game['lost']>): string {
  if (reason === 'captured') return 'captured by Klingons'
  if (reason === 'rematerialization') return 'could not be rematerialized'
  if (reason === 'warp') return 'ship hull imploded at high warp'
  if (reason === 'star') return 'destroyed in a star collision'
  if (reason === 'destruct') return 'self-destruct sequence completed'
  if (reason === 'lifeSupport') return 'life support reserves exhausted'
  if (reason === 'barrier') return 'destroyed crossing the galactic barrier'
  if (reason === 'attack') return 'destroyed by Klingon attack'
  if (reason === 'nova' || reason === 'supernova') return `destroyed by a ${reason}`
  return `ran out of ${reason}`
}

function scoreReport(game: Game): { text: string; total: bigint } {
  const lines = ['*** Your score:']
  let total = 0n
  function add(label: string, value: bigint) {
    if (value !== 0n) lines.push(`${label}: ${value}`)
    total += value
  }
  const rate = game.klingonsKilled / Math.max(1, game.stardate - game.startDate)
  add(`${game.klingonsKilled} Klingons killed`, BigInt(Math.trunc(game.klingonPower / 4)) * BigInt(game.klingonsKilled))
  add(`Kill rate ${rate.toFixed(2)} Klingons/stardate`, BigInt(Math.trunc(400 * rate)))
  add(`Penalty for ${game.klingons} Klingons remaining`, BigInt(Math.trunc(-400 * (game.klingons / (game.klingonsKilled + 1)))))
  if (game.won) add(`Bonus for winning a ${game.skill} game`, 100n * BigInt(skills.indexOf(game.skill) + 1))
  if (game.selfDestructed || game.lost !== null && game.lost !== 'time') add('Penalty for getting killed', -500n)
  add(`${game.basesDestroyed} starbases destroyed`, -100n * BigInt(game.basesDestroyed))
  add(`${game.helpCalls} calls for help`, -100n * BigInt(game.helpCalls))
  add(`${game.starsDestroyed} stars destroyed`, -5n * BigInt(game.starsDestroyed))
  add(`${game.systemsDestroyed} inhabited starsystems destroyed`, -150n * BigInt(game.systemsDestroyed))
  if (game.ship === 'fairie') add('Penalty for abandoning ship', -200n)
  add(`${game.captivesDelivered} Klingons captured`, 3n * BigInt(game.captivesDelivered))
  add(`${game.casualties} casualties`, -BigInt(game.casualties))
  lines.push(`TOTAL: ${total}`)
  return { text: lines.join('\n'), total }
}

export function score(game: Game): string {
  return scoreReport(game).text
}

function win(game: Game): string[] {
  game.won = true
  const report = scoreReport(game)
  const messages = ['Mission accomplished: all Klingons destroyed.', report.text]
  if (game.ship === 'enterprise' && game.helpCalls === 0 && game.basesDestroyed === 0 && game.systemsDestroyed === 0 && 5 * game.starsDestroyed + game.casualties < 100 && report.total >= 1000n) {
    game.promotion = promotionForSkill(game.skill)
    messages.push(game.promotion)
  }
  return messages
}

function destroyKlingon(game: Game, index: number): string[] {
  const enemy = game.enemies[index]!
  game.sectors[enemy.x]![enemy.y] = '.'
  game.enemies.splice(index, 1)
  const q = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
  q.klingons--
  forgetKlingon(q)
  game.klingons--
  game.klingonsKilled++
  const messages = [`Klingon at ${enemy.x},${enemy.y} destroyed.`]
  if (game.klingons === 0) {
    messages.push(...win(game))
  } else {
    game.timeLeft *= (game.klingons + 1) / game.klingons
  }
  return messages
}

function selfDestruct(game: Game): string {
  game.selfDestructed = true
  game.casualties += game.crew
  game.crew = 0
  const blast = 20 * game.energy
  const messages = [`${shipName(game)} self-destruct sequence completed.`]
  for (let i = 0; i < game.enemies.length;) {
    const enemy = game.enemies[i]!
    const distance = Math.hypot(game.sector[0] - enemy.x, game.sector[1] - enemy.y)
    if (enemy.power * distance <= blast) {
      messages.push(...destroyKlingon(game, i))
      if (game.won) return messages.join('\n')
    } else {
      i++
    }
  }
  messages.push(lose(game, 'destruct'))
  return messages.join('\n')
}

function destroyBase(game: Game, x: number, y: number, penalize = true): string {
  const knownDistress = game.baseAttacks.some(attack => attack.reported &&
    attack.quadrant[0] === game.quadrant[0] && attack.quadrant[1] === game.quadrant[1])
  removeBase(game, game.quadrant[0], game.quadrant[1])
  game.sectors[x]![y] = '.'
  if (penalize) game.basesDestroyed++
  setDocked(game, false)
  const report = `Starbase at ${x},${y} destroyed.`
  return knownDistress ? `${report}\nDistress call for starbase in quadrant ${game.quadrant.join(',')} nullified.` : report
}

function removeBase(game: Game, qx: number, qy: number): void {
  const q = game.galaxy[qx]![qy]!
  if (q.bases !== 1) throw new Error('Starbase is absent from the quadrant.')
  const index = game.baseLocations.findIndex(([x, y]) => x === qx && y === qy)
  if (index < 0) throw new Error('Quadrant starbase is absent from the starbase list.')
  const last = game.baseLocations.pop()!
  if (index < game.baseLocations.length) game.baseLocations[index] = last
  q.bases = 0
  game.baseAttacks = game.baseAttacks.filter(attack => attack.quadrant[0] !== qx || attack.quadrant[1] !== qy)
  if (game.deviceRepairs.radio === null) {
    if (q.scanned !== null && q.scanned < 1000) q.scanned = q.scanned >= 10 ? q.scanned - 10 : null
    else if (q.scanned !== null && q.scanned > 1000) q.scanned = null
  }
}

function destroySystem(game: Game, x: number, y: number): string {
  const q = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
  if (q.system === null || q.stars <= 0) throw new Error('Inhabited system is absent from the quadrant.')
  game.sectors[x]![y] = '.'
  const name = q.system
  const distress = cancelSystemDistress(game, game.quadrant[0], game.quadrant[1])
  q.system = null
  q.stars--
  game.systemsDestroyed++
  const message = `Inhabited starsystem ${name} at ${x},${y} destroyed.`
  return distress ? `${message}\nDistress call for ${name} nullified.` : message
}

function cancelSystemDistress(game: Game, x: number, y: number): SystemDistress | undefined {
  const index = game.systemDistresses.findIndex(call => call.quadrant[0] === x && call.quadrant[1] === y)
  return index < 0 ? undefined : game.systemDistresses.splice(index, 1)[0]
}

function resolveNova(game: Game, x: number, y: number, random: () => number): string[] {
  if (randomInt(random, 100) < 15) return [`Star at ${x},${y} failed to nova.`]
  if (randomInt(random, 100) < 5) {
    const dx = game.sector[0] - x
    const dy = game.sector[1] - y
    if (dx * dx + dy * dy <= 2) return [`Supernova at ${x},${y}.`, lose(game, 'supernova')]
    const q = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
    const messages = [`Supernova at ${x},${y}.`]
    q.scanned = 1000
    game.starsDestroyed += q.stars
    game.klingonsKilled += q.klingons
    const previousKlingons = game.klingons
    game.klingons -= q.klingons
    if (q.bases) {
      const baseX = game.sectors.findIndex(row => row.includes('#'))
      const baseY = baseX < 0 ? -1 : game.sectors[baseX]!.indexOf('#')
      if (baseX < 0 || baseY < 0) throw new Error('Quadrant starbase is absent from the sector map.')
      messages.push(destroyBase(game, baseX, baseY, false))
    }
    const attack = game.baseAttacks.findIndex(item =>
      item.quadrant[0] === game.quadrant[0] && item.quadrant[1] === game.quadrant[1])
    if (attack >= 0) {
      game.baseAttacks.splice(attack, 1)
      messages.push(`Distress call for starbase in quadrant ${game.quadrant.join(',')} nullified.`)
    }
    const distress = cancelSystemDistress(game, game.quadrant[0], game.quadrant[1])
    if (distress) messages.push(`Distress call for ${distress.system} nullified.`)
    q.stars = -1
    q.klingons = 0
    q.holes = 0
    q.system = null
    game.enemies = []
    for (const row of game.sectors) {
      for (let i = 0; i < row.length; i++) if (row[i] !== 'E') row[i] = '.'
    }
    if (game.klingons === 0) messages.push(...win(game))
    else game.timeLeft *= previousKlingons / game.klingons
    return messages
  }
  const q = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
  const hole = randomInt(random, 4) === 0
  game.sectors[x]![y] = hole ? ' ' : '.'
  q.stars--
  if (hole) q.holes++
  game.starsDestroyed++
  const messages = [`Star at ${x},${y} went nova${hole ? ', leaving a black hole' : ''}.`]
  for (let i = Math.max(0, x - 1); i <= Math.min(9, x + 1); i++) {
    for (let j = Math.max(0, y - 1); j <= Math.min(9, y + 1); j++) {
      const cell = game.sectors[i]![j]!
      if (cell === 'E') {
        const absorbed = game.shieldsUp ? Math.min(game.shields, 2000) : 0
        game.shields -= absorbed
        game.energy -= 2000 - absorbed
        messages.push(`${shipName(game)} hit by nova: shields absorb ${absorbed}, energy hit ${2000 - absorbed}.`)
        if (game.energy <= 0) messages.push(lose(game, 'nova'))
      } else if (cell === 'K') {
        const index = game.enemies.findIndex(enemy => enemy.x === i && enemy.y === j)
        if (index < 0) throw new Error('Nova hit a Klingon absent from the enemy list.')
        messages.push(...destroyKlingon(game, index))
      } else if (cell === '#') {
        messages.push(destroyBase(game, i, j))
      } else if (cell === '@') {
        messages.push(destroySystem(game, i, j))
      } else if (cell === '*') {
        messages.push(...resolveNova(game, i, j, random))
      }
      if (game.won || game.lost || q.stars < 0) return messages
    }
  }
  return messages
}

function issueSystemDistress(game: Game, random: () => number): string[] {
  game.systemDistressAt = scheduleBaseAttack(game.stardate, game.length, random)
  if (game.systemDistresses.length >= 5) return []
  for (let i = 0; i < 100; i++) {
    const x = randomInt(random, 8)
    const y = randomInt(random, 8)
    const q = game.galaxy[x]![y]!
    if (x === game.quadrant[0] && y === game.quadrant[1] || q.stars < 0 ||
        q.system === null || q.klingons <= 0 ||
        game.systemDistresses.some(call => call.quadrant[0] === x && call.quadrant[1] === y)) continue
    const sample = Math.max(randomValue(random), Number.MIN_VALUE)
    const delay = -0.5 * (6 * lengths[game.length] + 2) * Math.log(sample)
    const nextAt = game.stardate + Math.max(delay, Math.abs(game.stardate) * Number.EPSILON)
    const reported = game.deviceRepairs.radio === null
    game.systemDistresses.push({ quadrant: [x, y], system: q.system, nextAt, occupied: false, reported })
    return reported ? [`Starsystem ${q.system} in quadrant ${x},${y} is under Klingon attack.`] : []
  }
  return []
}

function advanceSystemDistress(game: Game, call: SystemDistress, random: () => number): string[] {
  const [x, y] = call.quadrant
  const q = game.galaxy[x]![y]!
  if (q.klingons <= 0) {
    cancelSystemDistress(game, x, y)
    return []
  }
  if (!call.occupied) {
    call.occupied = true
    call.nextAt = game.stardate + Math.max(2 * randomValue(random), Math.abs(game.stardate) * Number.EPSILON)
    call.reported = game.deviceRepairs.radio === null
    return call.reported ? [`Starfleet has lost contact with starsystem ${call.system} in quadrant ${x},${y}.`] : []
  }
  const sample = Math.max(randomValue(random), Number.MIN_VALUE)
  const delay = -2 * (6 * lengths[game.length] + 2) * Math.log(sample)
  call.nextAt = game.stardate + Math.max(delay, Math.abs(game.stardate) * Number.EPSILON)
  if (game.klingons >= 127) return []
  const available = (qx: number, qy: number): boolean => {
    const target = game.galaxy[qx]![qy]!
    return target.stars >= 0 && target.klingons < 9 &&
      target.stars + target.holes + target.bases + target.klingons + 1 < 100
  }
  let destination: [number, number] | null = available(x, y) ? [x, y] : null
  if (!destination) {
    for (let i = Math.max(0, x - 1); i <= Math.min(7, x + 1) && !destination; i++) {
      for (let j = Math.max(0, y - 1); j <= Math.min(7, y + 1); j++) {
        if (available(i, j)) { destination = [i, j]; break }
      }
    }
  }
  if (!destination) return []
  const target = game.galaxy[destination[0]]![destination[1]]!
  const local = destination[0] === game.quadrant[0] && destination[1] === game.quadrant[1]
  const sector = local ? emptySector(game.sectors, random) : null
  target.klingons++
  game.timeLeft *= game.klingons / (game.klingons + 1)
  game.klingons++
  if (sector) {
    const [sx, sy] = sector
    game.sectors[sx]![sy] = 'K'
    game.enemies.push({ x: sx, y: sy, power: game.klingonPower })
    sortEnemies(game.enemies, game.sector)
  }
  return []
}

function randomSupernova(game: Game, random: () => number): string[] {
  let qx = 0
  let qy = 0
  let q = game.galaxy[qx]![qy]!
  for (let attempt = 0; attempt < 100; attempt++) {
    qx = randomInt(random, 8)
    qy = randomInt(random, 8)
    q = game.galaxy[qx]![qy]!
    if (q.stars > 0) break
  }
  if (q.stars <= 0) {
    qx = game.galaxy.findIndex(row => row.some(quadrant => quadrant.stars > 0))
    if (qx < 0) return []
    qy = game.galaxy[qx]!.findIndex(quadrant => quadrant.stars > 0)
    q = game.galaxy[qx]![qy]!
  }
  const local = qx === game.quadrant[0] && qy === game.quadrant[1]
  const messages: string[] = []
  if (local) {
    let remaining = randomInt(random, q.stars)
    let star: [number, number] | null = null
    for (let x = 0; x < 10 && !star; x++) {
      for (let y = 0; y < 10; y++) {
        if (game.sectors[x]![y] === '*' || game.sectors[x]![y] === '@') {
          if (--remaining <= 0) { star = [x, y]; break }
        }
      }
    }
    if (!star) throw new Error('Supernova quadrant has no corresponding star.')
    messages.push(`Red alert: supernova at ${star.join(',')}.`)
    if ((star[0] - game.sector[0]) ** 2 + (star[1] - game.sector[1]) ** 2 <= 2) {
      messages.push(lose(game, 'supernova'))
      return messages
    }
  } else if (game.deviceRepairs.radio === null) {
    messages.push(`Starfleet reports a supernova in quadrant ${qx},${qy}.`)
  }
  if (local || game.deviceRepairs.radio === null) q.scanned = 1000
  const previousKlingons = game.klingons
  game.klingons -= q.klingons
  if (q.bases) {
    if (local) {
      const baseX = game.sectors.findIndex(row => row.includes('#'))
      const baseY = baseX < 0 ? -1 : game.sectors[baseX]!.indexOf('#')
      if (baseX < 0 || baseY < 0) throw new Error('Supernova starbase is absent from the sector map.')
      messages.push(destroyBase(game, baseX, baseY, false))
    } else {
      removeBase(game, qx, qy)
      messages.push(...reportRemoteBaseLoss(game, qx, qy))
    }
  }
  q.stars = -1
  q.klingons = 0
  q.holes = 0
  const distress = cancelSystemDistress(game, qx, qy)
  if (distress) {
    if (game.deviceRepairs.radio === null) {
      messages.push(`Distress call for ${distress.system} in quadrant ${qx},${qy} nullified.`)
    } else {
      game.pendingSystemLosses.push({ quadrant: [qx, qy], system: distress.system })
    }
  }
  q.system = null
  if (local) {
    game.enemies = []
    for (const row of game.sectors) {
      for (let i = 0; i < row.length; i++) if (row[i] !== 'E') row[i] = '.'
    }
  }
  if (game.klingons === 0) messages.push(...win(game))
  else game.timeLeft *= previousKlingons / game.klingons
  return messages
}

function startBaseAttack(game: Game, random: () => number): string[] {
  const location = game.baseLocations.find(([x, y]) =>
    game.galaxy[x]![y]!.klingons > 0 && !game.baseAttacks.some(attack => attack.quadrant[0] === x && attack.quadrant[1] === y),
  )
  if (!location) {
    game.baseAttackAt = game.stardate + 0.5 + 3 * randomValue(random)
    return []
  }
  game.baseAttackAt = scheduleBaseAttack(game.stardate, game.length, random)
  const sample = Math.max(randomValue(random), Number.MIN_VALUE)
  const delay = -3 * (6 * lengths[game.length] + 2) * Math.log(sample)
  const destroyAt = game.stardate + Math.max(delay, Math.abs(game.stardate) * Number.EPSILON)
  const reported = game.deviceRepairs.radio === null
  game.baseAttacks.push({ quadrant: [...location], destroyAt, reported })
  return reported ? [`Starbase in quadrant ${location.join(',')} reports a Klingon attack.`] : []
}

function finishBaseAttack(game: Game, attack: BaseAttack): string[] {
  game.baseAttacks.splice(game.baseAttacks.indexOf(attack), 1)
  const [x, y] = attack.quadrant
  const q = game.galaxy[x]![y]!
  if (!q.bases || !q.klingons) return []
  if (x === game.quadrant[0] && y === game.quadrant[1]) {
    const sx = game.sectors.findIndex(row => row.includes('#'))
    const sy = sx < 0 ? -1 : game.sectors[sx]!.indexOf('#')
    if (sx < 0 || sy < 0) throw new Error('Attacked starbase is absent from the sector map.')
    return [destroyBase(game, sx, sy, false)]
  }
  removeBase(game, x, y)
  return reportRemoteBaseLoss(game, x, y)
}

function raiseEntryShields(game: Game, requested: boolean): { message: string; changing: boolean } | null {
  if (!requested || game.shieldsUp) return null
  for (const device of ['computer', 'shortScan', 'shields'] as const) {
    if (game.deviceRepairs[device] !== null) {
      return { message: `Cannot raise shields on entry: ${deviceNames[device]} damaged.`, changing: false }
    }
  }
  game.energy -= 40
  game.shieldsUp = true
  return { message: 'Shields raised on quadrant entry.', changing: true }
}

function tractorBeam(game: Game, random: () => number, raiseOnEntry: boolean): { messages: string[]; shieldsChanging: boolean } {
  let remaining = randomInt(random, game.klingons)
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      const q = game.galaxy[x]![y]!
      remaining -= q.klingons
      if (remaining >= 0) continue
      if (x === game.quadrant[0] && y === game.quadrant[1]) return { messages: [], shieldsChanging: false }
      const sector: [number, number] = [randomInt(random, 10), randomInt(random, 10)]
      const initialized = initializeSectors(q, sector, game.klingonPower, random)
      game.quadrant = [x, y]
      game.sector = sector
      game.sectors = initialized.sectors
      game.enemies = initialized.enemies
      const shieldResult = raiseEntryShields(game, raiseOnEntry)
      const messages = [`${shipName(game)} caught in a long-range tractor beam; pulled to quadrant ${x},${y}.`, 'Condition RED.']
      if (shieldResult) messages.push(shieldResult.message)
      return { messages, shieldsChanging: shieldResult?.changing ?? false }
    }
  }
  throw new Error('Klingon count does not match the galaxy.')
}

function applyTimeResources(game: Game, elapsed: number): void {
  if (game.cloaked) game.energy = Math.trunc(game.energy - 1000 * elapsed)
  const regenFactor = Math.max(0, (4 - skills.indexOf(game.skill)) * 0.05)
  const regenerated = 1 - Math.exp(-regenFactor * elapsed)
  const limits = shipLimits(game)
  game.shields = Math.trunc(game.shields + (limits.shields - game.shields) * regenerated)
  game.energy = Math.trunc(game.energy + (limits.energy - game.energy) * regenerated)
  if (!game.docked && game.deviceRepairs.lifeSupport !== null) game.lifeSupportReserves -= elapsed
}

function advanceTimeSegment(game: Game, elapsed: number, includeBoundary = false): { outOfTime: boolean; repaired: string[] } {
  if (elapsed > 0) game.cloakReady = true
  const outOfTime = elapsed > 0 && elapsed >= game.timeLeft
  const repaired: { date: number; message: string }[] = []
  const completes = (date: number | null): date is number => date !== null &&
    (elapsed > 0 || includeBoundary) &&
    (date < game.stardate + elapsed || includeBoundary && date === game.stardate + elapsed) &&
    date < game.stardate + game.timeLeft
  for (const [device, message] of [
    ['torpedoRepairAt', 'Scotty reports torpedo tube repairs complete.'],
    ['warpRepairAt', 'Scotty reports warp engine repairs complete.'],
  ] as const) {
    const date = game[device]
    if (completes(date)) {
      repaired.push({ date, message })
      game[device] = null
    }
  }
  for (const device of Object.keys(deviceNames) as Device[]) {
    const date = game.deviceRepairs[device]
    if (completes(date)) {
      repaired.push({ date, message: `${deviceNames[device]} repairs complete.` })
      game.deviceRepairs[device] = null
      if (device === 'radio') {
        for (const report of receiveDistressReports(game)) repaired.push({ date, message: report })
      }
      if (device === 'lifeSupport') game.lifeSupportReserves = lifeSupportCapacity(game.skill)
      if (device === 'navigation' && !game.docked) {
        game.navigationUncalibrated = true
        repaired.push({ date, message: 'Navigation requires recalibration at a starbase.' })
      }
    }
  }
  game.stardate += elapsed
  game.timeLeft -= elapsed
  return { outOfTime, repaired: repaired.sort((a, b) => a.date - b.date).map(item => item.message) }
}

function advanceTime(game: Game, elapsed: number, random: () => number, spaceWarp = false, deferResources = false, stopOnDistress = false, raiseOnEntry = false, includeBoundary = false): { outOfTime: boolean; repaired: string[]; elapsed: number; transported: boolean; interrupted: boolean; shieldsChanging: boolean } {
  if (elapsed <= 0) return { ...advanceTimeSegment(game, elapsed), elapsed, transported: false, interrupted: false, shieldsChanging: false }
  game.cloakReady = true
  const target = game.stardate + elapsed
  let remaining = elapsed
  const messages: string[] = []
  if (game.supernovaAt === null && game.galaxy.some(row => row.some(q => q.stars > 0))) {
    game.supernovaAt = scheduleSupernova(game.stardate, game.length, random)
  }
  if (game.tractorAt === null) game.tractorAt = scheduleTractor(game.stardate, game.length, game.klingons, random)
  if (game.baseAttackAt === null && game.baseLocations.length > 0) game.baseAttackAt = scheduleBaseAttack(game.stardate, game.length, random)
  if (game.systemDistressAt === null) game.systemDistressAt = scheduleBaseAttack(game.stardate, game.length, random)
  if (game.snapshotAt === null) game.snapshotAt = scheduleSupernova(game.stardate, game.length, random)
  for (const call of game.systemDistresses) {
    if (call.occupied && call.nextAt === null) {
      call.nextAt = game.stardate + Math.max(2 * randomValue(random), Math.abs(game.stardate) * Number.EPSILON)
    }
  }
  while (true) {
    const supernova = game.supernovaAt ?? Infinity
    const tractor = game.tractorAt
    const baseAttack = game.baseAttackAt ?? Infinity
    const systemIssue = game.systemDistressAt
    const snapshot = game.snapshotAt
    const occupation = game.systemDistresses.reduce<SystemDistress | undefined>((earliest, call) =>
      call.nextAt !== null && (!earliest || call.nextAt < earliest.nextAt!) ? call : earliest, undefined)
    const destruction = game.baseAttacks.reduce<BaseAttack | undefined>((earliest, attack) =>
      !earliest || attack.destroyAt < earliest.destroyAt ? attack : earliest, undefined)
    const radioRepair = stopOnDistress && (game.baseAttacks.some(attack => !attack.reported) ||
      game.systemDistresses.some(call => !call.reported))
      ? game.deviceRepairs.radio ?? Infinity : Infinity
    const next = Math.min(supernova, tractor, baseAttack, systemIssue, snapshot, radioRepair, destruction?.destroyAt ?? Infinity, occupation?.nextAt ?? Infinity)
    const deadline = game.stardate + game.timeLeft
    const repairs = [game.torpedoRepairAt, game.warpRepairAt, ...Object.values(game.deviceRepairs)]
    const fatalEvent = repairs.reduce<number>((earliest, date) =>
      date !== null && date >= deadline ? Math.min(earliest, date) : earliest, next)
    if ((fatalEvent < target || includeBoundary && fatalEvent === target) && fatalEvent >= deadline) {
      const step = fatalEvent - game.stardate
      const segment = advanceTimeSegment(game, step)
      messages.push(...segment.repaired)
      return { outOfTime: true, repaired: messages, elapsed: elapsed - remaining + step, transported: false, interrupted: false, shieldsChanging: false }
    }
    if (next > target || next === target && !includeBoundary) break
    const step = next - game.stardate
    remaining -= step
    const segment = advanceTimeSegment(game, step)
    messages.push(...segment.repaired)
    if (next === supernova) {
      messages.push(...randomSupernova(game, random))
      if (game.won || game.lost) return { outOfTime: false, repaired: messages, elapsed: elapsed - remaining, transported: false, interrupted: false, shieldsChanging: false }
      game.supernovaAt = game.galaxy.some(row => row.some(q => q.stars > 0))
        ? scheduleSupernova(game.stardate, game.length, random) : null
    } else if (next === tractor) {
      game.tractorAt = scheduleTractor(game.stardate, game.length, game.klingons, random)
      const report = game.docked ? { messages: [], shieldsChanging: false } : tractorBeam(game, random, raiseOnEntry)
      messages.push(...report.messages)
      if (report.messages.length > 0) {
        const actual = elapsed - remaining
        if (!spaceWarp && !deferResources) applyTimeResources(game, actual)
        return { outOfTime: false, repaired: messages, elapsed: actual, transported: true, interrupted: false, shieldsChanging: report.shieldsChanging }
      }
    } else if (next === baseAttack) {
      if (game.baseLocations.length) {
        const reports = startBaseAttack(game, random)
        messages.push(...reports)
        if (stopOnDistress && reports.length) {
          const actual = elapsed - remaining
          if (!spaceWarp && !deferResources) applyTimeResources(game, actual)
          return { outOfTime: false, repaired: messages, elapsed: actual, transported: false, interrupted: true, shieldsChanging: false }
        }
      } else game.baseAttackAt = null
    } else if (next === systemIssue) {
      const reports = issueSystemDistress(game, random)
      messages.push(...reports)
      if (stopOnDistress && reports.length) {
        const actual = elapsed - remaining
        if (!spaceWarp && !deferResources) applyTimeResources(game, actual)
        return { outOfTime: false, repaired: messages, elapsed: actual, transported: false, interrupted: true, shieldsChanging: false }
      }
    } else if (next === snapshot) {
      game.snapshotTaken = true
      game.snapshotAt = scheduleSupernova(game.stardate, game.length, random)
    } else if (next === radioRepair) {
      game.deviceRepairs.radio = null
      messages.push(`${deviceNames.radio} repairs complete.`, ...receiveDistressReports(game))
      const actual = elapsed - remaining
      if (!spaceWarp && !deferResources) applyTimeResources(game, actual)
      return { outOfTime: false, repaired: messages, elapsed: actual, transported: false, interrupted: true, shieldsChanging: false }
    } else if (destruction) {
      if (next === destruction.destroyAt) messages.push(...finishBaseAttack(game, destruction))
      else if (occupation) messages.push(...advanceSystemDistress(game, occupation, random))
    } else if (occupation) {
      messages.push(...advanceSystemDistress(game, occupation, random))
    }
  }
  const result = advanceTimeSegment(game, remaining, includeBoundary)
  messages.push(...result.repaired)
  if (!result.outOfTime && !spaceWarp && !deferResources) applyTimeResources(game, elapsed)
  return { outOfTime: result.outOfTime, repaired: messages, elapsed, transported: false, interrupted: false, shieldsChanging: false }
}

function finishTimedAction(game: Game, message: string | ((elapsed: number) => string), elapsed: number, random: () => number, stopOnDistress = false, raiseOnEntry = false): string {
  const { outOfTime, repaired, elapsed: actual, transported, shieldsChanging } = advanceTime(game, elapsed, random, false, false, stopOnDistress, raiseOnEntry)
  const messages = [typeof message === 'string' ? message : message(actual)]
  messages.push(...repaired)
  if (game.won || game.lost) return messages.join('\n')
  if (outOfTime) messages.push(lose(game, 'time'))
  else {
    messages.push(...klingonAttack(game, random, shieldsChanging, undefined, transported))
    if (!game.lost && game.lifeSupportReserves < 0) messages.push(lose(game, 'lifeSupport'))
    else if (!game.lost && game.energy <= 0) messages.push(lose(game, 'energy'))
    else if (!game.lost && game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.stars < 0) messages.push(emergencyOverride(game, random, raiseOnEntry))
  }
  return messages.join('\n')
}

function moveKlingons(game: Game, random: () => number, phase: 'before' | 'after', mode: 'old' | 'entry' | 'departure', ship: [number, number], distances: Map<Klingon, number>): string[] {
  const messages: string[] = []
  const previous = new Map(game.enemies.map(enemy => [enemy, Math.hypot(ship[0] - enemy.x, ship[1] - enemy.y)]))
  const skill = skills.indexOf(game.skill) + 1
  const probability = mode === 'old' ? (phase === 'before' ? 45 : 40)
    : mode === 'entry' ? (phase === 'before' ? 40 : 25 + 5 * skill)
      : (phase === 'before' ? 0 : 10 + 10 * skill)
  const factor = mode === 'old' ? (phase === 'before' ? 0.09 : -0.05)
    : mode === 'entry' ? (phase === 'before' ? 0.075 : -0.06 * skill)
      : (phase === 'before' ? 0 : 0.25)
  for (let i = 0; i < game.enemies.length; i++) {
    const enemy = game.enemies[i]!
    const limit = phase === 'before' ? 100 : Math.trunc(100 * enemy.power / game.klingonPower)
    if ((limit > 0 ? randomInt(random, limit) : 0) >= probability) continue
    let motion = Math.trunc((randomInt(random, 75) - 25) * (distances.get(enemy) ?? 0) * factor)
    let dx = ship[0] - enemy.x + randomInt(random, 3) - 1
    let dy = ship[1] - enemy.y + randomInt(random, 3) - 1
    const bigger = Math.max(dx, dy) || 1
    dx = dx / bigger + 0.5
    dy = dy / bigger + 0.5
    if (motion < 0) {
      motion = -motion
      dx = -dx
      dy = -dy
    }
    let nextX = enemy.x
    let nextY = enemy.y
    let fudgeX = 1
    let fudgeY = 1
    let escaped = false
    while (motion-- > 0) {
      let lookX = Math.trunc(nextX + dx)
      let lookY = Math.trunc(nextY + dy)
      if (lookX < 0 || lookX >= 10 || lookY < 0 || lookY >= 10) {
        const qx = game.quadrant[0] + (lookX < 0 ? -1 : lookX >= 10 ? 1 : 0)
        const qy = game.quadrant[1] + (lookY < 0 ? -1 : lookY >= 10 ? 1 : 0)
        const target = game.galaxy[qx]?.[qy]
        if (!target || target.stars < 0 || target.klingons >= 9 ||
            target.klingons + target.bases + target.holes + target.stars + 2 > 100) break
        const current = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
        if (game.deviceRepairs.shortScan === null) {
          messages.push(`Klingon at ${enemy.x},${enemy.y} escapes to quadrant ${qx},${qy}.`)
          if (target.scanned !== null && target.scanned < 1000) target.scanned += 100
          forgetKlingon(current)
        }
        game.sectors[enemy.x]![enemy.y] = '.'
        target.klingons++
        current.klingons--
        game.enemies[i] = game.enemies.at(-1)!
        game.enemies.pop()
        escaped = true
        break
      }
      if (game.sectors[lookX]![lookY] !== '.') {
        lookX = nextX + fudgeX
        if (lookX < 0 || lookX >= 10) lookX = Math.trunc(nextX + dx)
        if (game.sectors[lookX]![lookY] !== '.') {
          fudgeX = -fudgeX
          lookY = nextY + fudgeY
          if (lookY < 0 || lookY >= 10 || game.sectors[lookX]![lookY] !== '.') {
            fudgeY = -fudgeY
            break
          }
        }
      }
      nextX = lookX
      nextY = lookY
    }
    if (!escaped && (nextX !== enemy.x || nextY !== enemy.y)) {
      if (game.deviceRepairs.shortScan === null) messages.push(`Klingon at ${enemy.x},${enemy.y} moves to ${nextX},${nextY}.`)
      game.sectors[enemy.x]![enemy.y] = '.'
      enemy.x = nextX
      enemy.y = nextY
      game.sectors[nextX]![nextY] = 'K'
    }
  }
  for (const enemy of game.enemies) {
    const distance = Math.hypot(ship[0] - enemy.x, ship[1] - enemy.y)
    distances.set(enemy, ((previous.get(enemy) ?? distance) + distance) / 2)
  }
  sortEnemies(game.enemies, ship)
  return messages
}

function klingonAttack(game: Game, random: () => number, shieldsChanging = false, departure?: [number, number], entered = false, resting = false, previousPosition?: [number, number]): string[] {
  if (game.enemies.length === 0 || game.cloaked && game.cloakReady || game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.stars < 0) return []
  const ship = departure ?? game.sector
  const mode = departure ? 'departure' : entered ? 'entry' : 'old'
  const distances = new Map(game.enemies.map(enemy => {
    const current = Math.hypot(ship[0] - enemy.x, ship[1] - enemy.y)
    const previous = previousPosition ?? (departure ? game.sector : ship)
    const previousDistance = Math.hypot(previous[0] - enemy.x, previous[1] - enemy.y)
    return [enemy, (current + previousDistance) / 2]
  }))
  const messages = moveKlingons(game, random, 'before', mode, ship, distances)
  if (game.docked) return resting ? messages : [...messages, `Starbase shields protect the ${shipName(game)}.`]
  const shieldFactor = shieldsChanging ? 0.25 + 0.5 * randomValue(random) : 1
  let total = 0
  let maximum = 0
  let announced = false
  for (const enemy of game.enemies) {
    if (enemy.power < 20) continue
    const distance = distances.get(enemy)!
    const hit = Math.trunc(enemy.power * (0.9 + 0.01 * randomValue(random)) ** distance * 0.5)
    enemy.power = Math.trunc(enemy.power * 0.8 * (0.9 + 0.2 * randomValue(random)))
    const absorbed = game.shieldsUp || shieldsChanging ? Math.min(game.shields, Math.trunc(game.shields / shipLimits(game).shields * shieldFactor * hit)) : 0
    game.shields -= absorbed
    const effective = hit - absorbed
    if (!announced) {
      messages.push(`Stardate ${game.stardate.toFixed(2)}: Klingon attack.`)
      announced = true
    }
    const location = game.deviceRepairs.shortScan === null ? ` from ${enemy.x},${enemy.y}` : ''
    messages.push(`Hit: ${hit} units${location}; shields absorb ${absorbed}, effective hit ${effective}.`)
    total += effective
    maximum = Math.max(maximum, effective)
    game.energy -= effective
    if (effective >= (15 - (skills.indexOf(game.skill) + 1)) * (25 - randomInt(random, 12))) {
      const weights = game.ship === 'fairie'
        ? [75, 115, 114, 129, 129, 79, 154, 24, 39, 34, 24, 0, 84]
        : [70, 110, 110, 125, 125, 75, 150, 20, 35, 30, 20, 50, 80]
      let selection = randomInt(random, 1000)
      let index = 0
      while (selection >= weights[index]!) selection -= weights[index++]!
      const device = damageOrder[index]!
      damageDevice(game, device, effective * Math.log(skills.indexOf(game.skill) + 1.5) / (75 + randomInt(random, 25)) + 0.5)
      const name = device === 'warpRepairAt' ? 'Warp engines' : device === 'torpedoRepairAt' ? 'Torpedo tubes' : deviceNames[device]
      messages.push(`Critical hit: ${name} damaged.`)
      if (game.deviceRepairs.shields !== null) {
        game.shieldsUp = false
        shieldsChanging = false
      }
    }
    if (game.energy <= 0) {
      messages.push(lose(game, 'attack'))
      return messages
    }
  }
  if (maximum >= 200 || total >= 500) {
    const casualties = Math.trunc(total * 0.015 * randomValue(random))
    if (casualties >= 2) {
      game.casualties += casualties
      game.crew = Math.max(0, game.crew - casualties)
      messages.push(`${casualties} casualties in the attack.`)
    }
  }
  messages.push(...moveKlingons(game, random, 'after', mode, ship, distances))
  if (!resting && game.crew <= 0 && game.lifeSupportReserves >= 0 && game.energy > 0) messages.push(lose(game, 'crew'))
  return messages
}

function rest(game: Game, duration: number, confirmed: boolean, random: () => number, stopOnDistress = false, raiseOnEntry = false): string {
  if (!Number.isFinite(duration) || duration <= 0) return 'Rest duration must be a positive number.'
  if (game.stardate + duration === game.stardate) return 'Rest duration is too small to advance the stardate.'
  const percent = Math.floor(100 * duration / game.timeLeft + 0.5)
  if (!Number.isFinite(percent) || !Number.isFinite(game.stardate + duration)) return 'Rest duration is too large.'
  if (!confirmed && percent >= 70) return `Warning: resting would take ${percent}% of remaining time. Add yes to confirm or no to cancel.`
  if (!game.docked) {
    if (game.tractorAt === null) {
      if (game.supernovaAt === null && game.galaxy.some(row => row.some(q => q.stars > 0))) {
        game.supernovaAt = scheduleSupernova(game.stardate, game.length, random)
      }
      game.tractorAt = scheduleTractor(game.stardate, game.length, game.klingons, random)
    }
    const untilTractor = game.tractorAt - game.stardate
    if (duration > untilTractor) duration = untilTractor + 0.0001
  }
  if (duration <= 0.5) {
    return finishTimedAction(game, elapsed => `Rested for ${formatStardates(elapsed)} stardates.`, duration, random, stopOnDistress, raiseOnEntry)
  }
  const messages: string[] = []
  let elapsed = 0
  let transported = false
  let interrupted = false
  let shieldsChanging = false
  while (duration - elapsed > 0.5) {
    const outcome = advanceTime(game, 0.5, random, false, true, stopOnDistress, raiseOnEntry, true)
    elapsed += outcome.elapsed
    messages.push(...outcome.repaired)
    if (game.won || game.lost) return messages.join('\n')
    if (outcome.outOfTime) {
      messages.push(lose(game, 'time'))
      return messages.join('\n')
    }
    if (outcome.transported || outcome.interrupted) {
      transported = outcome.transported
      interrupted = outcome.interrupted
      shieldsChanging = outcome.shieldsChanging
      break
    }
    messages.push(...klingonAttack(game, random, false, undefined, false, true))
    if (game.lost) return messages.join('\n')
  }
  const outcome = transported || interrupted
    ? { repaired: [], outOfTime: false, elapsed: 0, interrupted: false }
    : advanceTime(game, duration - elapsed, random, false, true, stopOnDistress, raiseOnEntry)
  elapsed += outcome.elapsed
  messages.push(...outcome.repaired)
  if (game.won || game.lost) return messages.join('\n')
  if (outcome.outOfTime) messages.push(lose(game, 'time'))
  else {
    applyTimeResources(game, elapsed)
    messages.unshift(`Rested for ${formatStardates(elapsed)} stardates.`)
    messages.push(...klingonAttack(game, random, shieldsChanging || ('shieldsChanging' in outcome && outcome.shieldsChanging), undefined, transported || ('transported' in outcome && outcome.transported)))
    if (!game.lost && game.lifeSupportReserves < 0) messages.push(lose(game, 'lifeSupport'))
    else if (!game.lost && game.energy <= 0) messages.push(lose(game, 'energy'))
    else if (!game.lost && game.crew <= 0) messages.push(lose(game, 'crew'))
    else if (!game.lost && game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.stars < 0) messages.push(emergencyOverride(game, random, raiseOnEntry))
  }
  return messages.join('\n')
}

function visualScan(game: Game, direction: number, random: () => number, raiseOnEntry = false): string {
  if (!Number.isInteger(direction) || direction < 0 || direction > 360) return 'Visual scan direction must be an integer from 0 to 360.'
  const offsets = [
    [-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1],
    [1, 0], [1, -1], [0, -1],
  ] as const
  const start = Math.floor((direction + 22) / 45)
  const cells = Array.from({ length: 3 }, (_, i) => {
    const offset = offsets[(start + i) % offsets.length]!
    const x = game.sector[0] + offset[0]
    const y = game.sector[1] + offset[1]
    const cell = game.sectors[x]?.[y] ?? '?'
    return `${x},${y}: ${cell === ' ' ? 'black hole' : cell}`
  })
  const message = `Visual scan: ${cells.join(' | ')}`
  return finishTimedAction(game, message, 0.05, random, false, raiseOnEntry)
}

function capture(game: Game, random: () => number, raiseOnEntry = false): string {
  if (game.cloaked) return 'Ship-to-ship communications are unavailable while cloaked.'
  if (game.deviceRepairs.radio !== null) return 'Subspace radio is damaged.'
  const count = game.enemies.length
  if (count === 0) return 'Uhura: Getting no response, sir.'
  const index = count === 1 ? 0 : randomInt(random, count)
  const enemy = game.enemies[index]!
  const chance = Math.trunc(game.klingonPower * game.energy / (enemy.power * count) * 0.0035)
  const messages: string[] = []
  if (chance > randomInt(random, 100)) {
    const available = randomInt(random, 200)
    const captives = Math.min(available, game.brigSpace)
    game.brigSpace -= captives
    messages.push(`Klingon at ${enemy.x},${enemy.y} surrenders.`, `${available} enemy crew available; ${captives} captives taken.`)
    messages.push(...destroyKlingon(game, index))
    if (game.won) return messages.join('\n')
  } else {
    messages.push('Klingon refuses to surrender.')
  }
  return finishTimedAction(game, messages.join('\n'), 0.05, random, false, raiseOnEntry)
}

interface PhaserBank {
  units: number
  angle: number
  spread: number
}

function phaserGuard(game: Game): string | null {
  if (game.docked) return 'Phasers cannot fire through starbase shields.'
  if (game.deviceRepairs.phasers !== null) return 'Phasers are damaged.'
  if (game.shieldsUp) return 'Phasers cannot fire through raised shields.'
  if (game.cloaked) return 'Phasers cannot fire while cloaked.'
  return null
}

function firePhasers(game: Game, mode: 'automatic' | 'manual', units: number, banks: PhaserBank[], random: () => number): string {
  const guard = phaserGuard(game)
  if (guard !== null) return guard
  if (mode === 'automatic' && game.deviceRepairs.computer !== null) return 'Computer is damaged; use manual phasers.'
  if (mode === 'automatic' && game.enemies.length === 0) return 'There are no Klingons in this quadrant.'
  if (!Number.isSafeInteger(units) || units <= 0) return 'Phaser units must be a positive integer.'
  if (units > game.energy) return 'Available energy exceeded.'

  const distance = (enemy: Klingon) => Math.hypot(game.sector[0] - enemy.x, game.sector[1] - enemy.y)
  sortEnemies(game.enemies, game.sector)
  let extra = 0
  if (mode === 'automatic') {
    const count = Math.min(game.enemies.length, 6)
    const total = count * (count + 1) / 2
    const required: number[] = []
    extra = units
    for (let i = 0; i < count; i++) {
      const enemy = game.enemies[i]!
      const factor = 3 * 3 * 10.596 / (distance(enemy) ** 2 + 150) * 0.3
      const needed = Math.floor(enemy.power / factor + 0.5)
      required.push(needed)
      let allocated = Math.trunc((count - i) / total * extra)
      extra -= allocated
      if (allocated > needed) {
        extra += allocated - needed
        allocated = needed
      }
      banks.push({ units: allocated, angle: 0, spread: 0 })
    }
    for (let i = 0; i < count && extra > 0; i++) {
      const bank = banks[i]!
      const additional = Math.min(required[i]! - bank.units, extra)
      bank.units += additional
      extra -= additional
    }
  }
  game.energy -= units
  const messages = [`Phasers fired: ${units} units.`]
  for (let i = 0; i < banks.length; i++) {
    const bank = banks[i]!
    let remaining = bank.units
    if (remaining <= 0) continue
    messages.push(`Phaser bank ${i} fires:`)
    for (let j = 0; j < game.enemies.length && remaining > 0;) {
      const enemy = game.enemies[j]!
      const factor = (3 + randomValue(random)) * (3 + bank.spread) * 10.596 /
        (distance(enemy) ** 2 + 150) * remaining
      const angle = Math.atan2(enemy.y - game.sector[1], game.sector[0] - enemy.x) - bank.angle
      const angleFactor = Math.cos(angle * bank.spread + 0.3)
      if (angleFactor < 0) {
        j++
        continue
      }
      const hit = Math.floor(angleFactor * factor + 0.5)
      enemy.power -= hit
      remaining -= hit
      const location = game.deviceRepairs.shortScan === null ? ` at ${enemy.x},${enemy.y}` : ''
      messages.push(`${hit} unit hit on Klingon${location}.`)
      if (enemy.power <= 0) {
        messages.push(...destroyKlingon(game, j))
        if (game.won) return messages.join('\n')
      } else {
        j++
      }
    }
    extra += remaining
  }
  if (extra > 0) messages.push(`${extra} units expended on empty space.`)
  messages.push(...klingonAttack(game, random))
  if (!game.lost && game.energy <= 0) messages.push(lose(game, 'energy'))
  return messages.join('\n')
}

function fireManualPhasers(game: Game, args: string[], random: () => number): string {
  const guard = phaserGuard(game)
  if (guard !== null) return guard
  if (args.length === 0 || args.length % 3 !== 0 || args.length > 18) {
    return 'Usage: phasers manual units course spread [units course spread ...] (up to 6 banks)'
  }
  const banks: PhaserBank[] = []
  for (let i = 0; i < args.length; i += 3) {
    const units = Number(args[i])
    const course = Number(args[i + 1])
    const spread = Number(args[i + 2])
    if (!Number.isSafeInteger(units) || units <= 0) return 'Phaser bank units must be a positive integer.'
    if (!Number.isInteger(course) || course < 0 || course > 360) return 'Phaser course must be an integer from 0 to 360.'
    if (!Number.isFinite(spread) || spread < 0 || spread > 1) return 'Phaser spread must be between 0 and 1.'
    banks.push({ units, angle: course * 0.0174532925, spread })
  }
  return firePhasers(game, 'manual', banks.reduce((total, bank) => total + bank.units, 0), banks, random)
}

function fireTorpedo(game: Game, course: number, random: () => number): string {
  let deviation = Math.trunc((randomValue(random) + randomValue(random) - 1) * 20)
  const misfire = Math.abs(deviation) > 12
  let repairDuration = 0
  if (misfire) {
    if (randomInt(random, 2)) repairDuration = 0.2 * Math.abs(deviation) * (randomValue(random) + 1) * (game.docked ? 0.5 : 1)
    deviation = Math.trunc(deviation * (1 + 2 * randomValue(random)))
  }
  if (game.shieldsUp || game.docked) {
    deviation = Math.trunc(deviation * (game.docked ? 2 : 1 + game.shields / shipLimits(game).shields))
  }
  const angle = (course + deviation) * 0.0174532925
  let dx = -Math.cos(angle)
  let dy = Math.sin(angle)
  const bigger = Math.max(Math.abs(dx), Math.abs(dy))
  dx /= bigger
  dy /= bigger
  let x = game.sector[0] + 0.5
  let y = game.sector[1] + 0.5
  const track = [`${x.toFixed(1)},${y.toFixed(1)}`]
  let hit: Sector | null = null
  let hitX = 0
  let hitY = 0
  while (true) {
    x += dx
    y += dy
    if (x < 0 || x >= 10 || y < 0 || y >= 10) break
    track.push(`${x.toFixed(1)},${y.toFixed(1)}`)
    hitX = Math.trunc(x)
    hitY = Math.trunc(y)
    const cell = game.sectors[hitX]![hitY]!
    if (cell !== '.') {
      hit = cell
      break
    }
  }
  const q = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
  if (hit === '#' && q.bases !== 1) throw new Error('Torpedo hit a starbase absent from the quadrant.')
  if (hit === '@' && (q.system === null || q.stars <= 0)) throw new Error('Torpedo hit an inhabited system absent from the quadrant.')
  const enemyIndex = hit === 'K' ? game.enemies.findIndex(enemy => enemy.x === hitX && enemy.y === hitY) : -1
  if (hit === 'K' && enemyIndex < 0) throw new Error('Torpedo hit a Klingon absent from the enemy list.')
  if (hit !== null && hit !== 'K' && hit !== ' ' && hit !== '#' && hit !== '@' && hit !== '*') {
    throw new Error(`Unexpected torpedo collision with ${hit} at ${hitX},${hitY}.`)
  }
  const damage = enemyIndex >= 0 ? 500 + randomInt(random, 501) : 0
  if (repairDuration > 0) damageDevice(game, 'torpedoRepairAt', repairDuration)
  if (!game.docked) game.torpedoes--
  const messages = [...(misfire ? ['Photon tubes misfire.'] : []), `Torpedo track: ${track.join(' -> ')}`]
  if (repairDuration > 0) messages.splice(1, 0, 'Torpedo tubes damaged.')
  if (hit === null) {
    messages.push('Torpedo missed.')
  } else if (hit === '*') {
    messages.push(...resolveNova(game, hitX, hitY, random))
  } else if (hit === ' ') {
    messages.push('Torpedo disappears into a black hole.')
  } else if (hit === '#') {
    messages.push(destroyBase(game, hitX, hitY))
  } else if (hit === '@') {
    messages.push(destroySystem(game, hitX, hitY))
  } else {
    const enemy = game.enemies[enemyIndex]!
    enemy.power -= damage
    if (enemy.power > 0) messages.push(`Hit on Klingon at ${hitX},${hitY}: extensive damage.`)
    else messages.push(...destroyKlingon(game, enemyIndex))
  }
  return messages.join('\n')
}

function fireTorpedoes(game: Game, course: number, spread: number | null, random: () => number, raiseOnEntry = false): string {
  if (game.cloaked) return 'Federation regulations do not permit attack while cloaked.'
  if (game.torpedoRepairAt !== null && !game.docked) return 'Torpedo tubes are damaged.'
  if (game.torpedoes <= 0) return 'All photon torpedoes expended.'
  if (!Number.isInteger(course) || course < 0 || course > 360) return 'Torpedo course must be an integer from 0 to 360.'
  if (spread !== null && (!Number.isInteger(spread) || spread < 1 || spread > 15)) {
    return 'Torpedo burst angle must be an integer from 1 to 15.'
  }
  const usingStarbase = game.docked && game.torpedoRepairAt !== null
  function finish(messages: string[]): string {
    if (usingStarbase) messages.unshift('Using starbase torpedo tubes.')
    if (!game.won && !game.lost && game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.stars < 0) {
      messages.push(emergencyOverride(game, random, raiseOnEntry))
    } else if (!game.won && !game.lost) {
      messages.push(...klingonAttack(game, random))
    }
    return messages.join('\n')
  }
  if (spread === null || game.torpedoes < 3) {
    const shot = fireTorpedo(game, course, random)
    const prefix = spread === null ? [] : ['No-burst mode selected: fewer than three torpedoes available.']
    return finish([...prefix, shot])
  }

  const messages: string[] = []
  for (let i = 0; i < 3; i++) {
    const shot = fireTorpedo(game, course + (i - 1) * spread, random)
    messages.push(`Torpedo ${i + 1}:\n${shot}`)
    if (game.won || game.lost) break
    if (game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.stars < 0) {
      messages.push('Burst stopped: supernova in this quadrant.')
      break
    }
    if (game.torpedoRepairAt !== null) {
      messages.push('Burst stopped: torpedo tubes damaged.')
      break
    }
  }
  return finish(messages)
}

function navigate(game: Game, engine: 'warp' | 'impulse', course: number, distance: number, confirmed: boolean, random: () => number, ram = false, raiseOnEntry = false): string {
  return navigateResolved(game, engine, course, distance, confirmed, random, ram, false, raiseOnEntry)
}

function navigateResolved(game: Game, engine: 'warp' | 'impulse', course: number, distance: number, confirmed: boolean, random: () => number, ram: boolean, emergency = false, raiseOnEntry = false, alreadyChangingShields = false): string {
  if (game.docked) return `${shipName(game)} is docked. Undock before moving.`
  if (!Number.isInteger(course) || course < 0 || course > 360 || !Number.isFinite(distance) || distance <= 0 || distance > 15) {
    return 'Course must be an integer from 0 to 360; distance must be greater than 0 and at most 15 quadrants.'
  }
  if (engine === 'warp' && game.warpRepairAt !== null) return 'Warp engines are damaged.'
  if (engine === 'impulse' && game.deviceRepairs.impulse !== null) return 'Impulse engines are damaged.'
  const warpSquared = game.warp * game.warp
  const warpCubed = warpSquared * game.warp
  const speed = engine === 'warp' ? warpSquared / 10 : 0.095
  if (!emergency && game.stardate + distance / speed === game.stardate) return 'Travel distance is too small to advance the stardate.'
  const estimatedPower = engine === 'warp' ? (distance + 0.05) * warpCubed : Math.trunc(20 + 100 * distance)
  const energyPercent = Math.floor(100 * estimatedPower / game.energy + 0.5)
  const timePercent = Math.floor(100 * distance / speed / game.timeLeft + 0.5)
  if (!confirmed && (energyPercent >= 85 || timePercent >= 85)) {
    const warnings = [
      ...(energyPercent >= 85 ? [`${energyPercent}% of remaining energy`] : []),
      ...(timePercent >= 85 ? [`${timePercent}% of remaining time`] : []),
    ]
    return `Warning: this course would use ${warnings.join(' and ')}. Add yes to confirm or no to cancel.`
  }

  let travelTime = distance / speed
  let warpDamage = 0
  if (engine === 'warp' && game.warp > 6 && randomInt(random, 100) < 20 + 15 * (game.warp - 6)) {
    const fraction = randomValue(random)
    travelTime *= fraction
    warpDamage = (fraction + 1) * game.warp * (randomValue(random) + 0.25) * 0.2
  }
  if (warpDamage > 0) game.warpRepairAt = game.stardate + warpDamage
  const messages = warpDamage > 0 ? ['Warp engines damaged; travel shortened.'] : []
  if (!emergency && game.tractorAt === null) game.tractorAt = scheduleTractor(game.stardate, game.length, game.klingons, random)
  let tractorTravelTime: number | null = null
  if (game.tractorAt !== null && game.enemies.length < 3 && travelTime > game.tractorAt - game.stardate) {
    tractorTravelTime = Math.max(0, game.tractorAt - game.stardate) + 0.005
    travelTime = tractorTravelTime
  }
  let angle = course * 0.0174532925
  if (game.deviceRepairs.navigation !== null) angle += 0.75 * (randomValue(random) - 0.5)
  else if (game.navigationUncalibrated) angle += 1.5 * (randomValue(random) - 0.5)
  let dx = -Math.cos(angle)
  let dy = Math.sin(angle)
  const bigger = Math.max(Math.abs(dx), Math.abs(dy))
  dx /= bigger
  dy /= bigger
  const movementDistance = travelTime * speed
  const displacement = 10 * movementDistance * bigger
  const steps = Math.floor(displacement + 0.5)
  const [startX, startY] = game.sector
  let x = startX + 0.5
  let y = startY + 0.5
  let sector: [number, number] = [startX, startY]
  let quadrant: [number, number] = game.quadrant
  let crossed = false
  let stopped = false
  let spaceWarpDelay: number | null = null
  let throughHole = false
  let shieldsChanging = alreadyChangingShields
  function restoreDepartingShip() {
    let sx = startX
    let sy = startY
    if (game.sectors[sx]![sy] !== '.') {
      sx = game.sectors.findIndex(row => row.includes('.'))
      if (sx < 0) throw new Error('No free sector remains for the destroyed ship.')
      sy = game.sectors[sx]!.indexOf('.')
    }
    game.sector = [sx, sy]
    game.sectors[sx]![sy] = 'E'
  }
  for (let i = 0; i < steps; i++) {
    x += dx
    y += dy
    if (x < 0 || y < 0 || x >= 10 || y >= 10) {
      game.sectors[startX]![startY] = '.'
      messages.push(...klingonAttack(game, random, false, [Math.trunc(x), Math.trunc(y)]))
      if (game.lost) {
        restoreDepartingShip()
        return messages.join('\n')
      }
      messages.push(...clearLocalDistress(game))
      const targetX = game.quadrant[0] * 10 + startX + dx * displacement
      const targetY = game.quadrant[1] * 10 + startY + dy * displacement
      const absoluteX = targetX < 0 ? -1 : Math.floor(targetX + 0.5)
      const absoluteY = targetY < 0 ? -1 : Math.floor(targetY + 0.5)
      if (absoluteX < 0 || absoluteX >= 80 || absoluteY < 0 || absoluteY >= 80) {
        if (game.deviceRepairs.computer !== null) {
          restoreDepartingShip()
          return [...messages, lose(game, 'barrier')].join('\n')
        }
        quadrant = [randomInt(random, 8), randomInt(random, 8)]
        sector = [randomInt(random, 10), randomInt(random, 10)]
        spaceWarpDelay = 1.5 * randomValue(random)
      } else {
        quadrant = [Math.floor(absoluteX / 10), Math.floor(absoluteY / 10)]
        sector = [absoluteX % 10, absoluteY % 10]
      }
      crossed = true
      break
    }
    const ix = Math.trunc(x)
    const iy = Math.trunc(y)
    const cell = game.sectors[ix]![iy]
    if (cell !== '.' && (ix !== startX || iy !== startY)) {
      const colliding = ram || game.deviceRepairs.computer !== null
      if (colliding && (cell === '*' || cell === '@')) return [...messages, lose(game, 'star')].join('\n')
      if (colliding && cell === 'K') {
        const index = game.enemies.findIndex(enemy => enemy.x === ix && enemy.y === iy)
        if (index < 0) throw new Error('Rammed Klingon is absent from the enemy list.')
        messages.push(`${shipName(game)} rams Klingon at ${ix},${iy}.`, ...destroyKlingon(game, index))
        if (game.won) return messages.join('\n')
      }
      if (colliding && cell === '#') {
        messages.push(destroyBase(game, ix, iy, game.deviceRepairs.navigation === null))
      }
      if (colliding && cell === ' ') {
        quadrant = [randomInt(random, 8), randomInt(random, 8)]
        sector = [randomInt(random, 10), randomInt(random, 10)]
        spaceWarpDelay = 1.5 * randomValue(random)
        throughHole = true
        crossed = true
        break
      }
      if (colliding) {
        messages.push(collisionDamage(game, random))
        sector = [ix, iy]
        break
      }
      sector = [Math.trunc(x - dx), Math.trunc(y - dy)]
      stopped = true
      break
    }
    sector = [ix, iy]
  }

  const deltaX = sector[0] - startX
  const deltaY = sector[1] - startY
  let elapsed = crossed || steps === 0 ? travelTime : Math.sqrt(deltaX * deltaX + deltaY * deltaY) / 10 / speed
  if (!crossed && tractorTravelTime !== null) elapsed = Math.max(elapsed, tractorTravelTime)
  const traveled = elapsed * speed
  if (crossed) {
    const destination = game.galaxy[quadrant[0]]![quadrant[1]]!
    const { sectors, enemies } = destination.stars < 0
      ? { sectors: Array.from({ length: 10 }, () => Array<Sector>(10).fill('.')), enemies: [] }
      : initializeSectors(destination, sector, game.klingonPower, random)
    sectors[sector[0]]![sector[1]] = 'E'
    game.quadrant = quadrant
    game.sectors = sectors
    game.enemies = enemies
    if (enemies.length > 0) {
      messages.push('Condition RED.')
      const shieldResult = raiseEntryShields(game, raiseOnEntry)
      if (shieldResult) {
        shieldsChanging ||= shieldResult.changing
        messages.push(shieldResult.message)
      }
    }
  } else {
    game.sectors[startX]![startY] = '.'
    game.sectors[sector[0]]![sector[1]] = 'E'
  }
  game.sector = sector
  sortEnemies(game.enemies, sector)
  let energyBeforeTravel = stopped ? Math.trunc(game.energy - 50 * speed) : game.energy
  const travelEnergy = () => engine === 'warp'
    ? Math.trunc(energyBeforeTravel - traveled * warpCubed * (game.shieldsUp ? 2 : 1))
    : Math.trunc(energyBeforeTravel - (20 + 100 * traveled))
  let energy = travelEnergy()
  if (spaceWarpDelay !== null) {
    messages.push(throughHole ? `${shipName(game)} falls into a black hole; space warp entered.` : 'Galactic barrier avoided; space warp entered.')
    delayRepairs(game, spaceWarpDelay)
    const outcome = advanceTime(game, spaceWarpDelay, random, true, false, false, raiseOnEntry)
    messages.push(...outcome.repaired)
    if (outcome.shieldsChanging) {
      energyBeforeTravel -= 40
      energy = travelEnergy()
      shieldsChanging = true
    }
    if (game.won || game.lost) return messages.join('\n')
    if (outcome.outOfTime) {
      messages.push(lose(game, 'time'))
      return messages.join('\n')
    }
    if (outcome.transported) {
      quadrant = game.quadrant
      sector = game.sector
    }
  }
  game.energy = energy
  const prefix = stopped ? `Computer reports navigation error; ${shipName(game)} stopped` : `${shipName(game)} arrived`
  if (engine === 'warp' && game.warp > 9) {
    if (randomInt(random, 100) >= 100 * traveled) {
      messages.push('High-warp equilibrium restored.')
    } else {
      const event = randomInt(random, 100)
      if (event < 35 || event < 70 && !game.snapshotTaken) {
        const jump = (game.warp - 8) * traveled * (randomValue(random) + 1)
        game.stardate += jump
        delayRepairs(game, jump)
        if (game.tractorAt !== null) game.tractorAt += jump
        messages.push(`Positive time portal entered; stardate ${game.stardate.toFixed(2)}.`)
      } else if (event < 70) {
        messages.push(`Negative time portal entered; stardate ${game.stardate.toFixed(2)}.`)
      } else if (event < 80) {
        messages.push(lose(game, 'warp'))
        return messages.join('\n')
      } else {
        damageAllDevices(game, random)
        messages.push('Extreme warp damaged ship systems; shields knocked down.')
      }
    }
  }
  if (emergency) {
    messages.push(`${prefix} at ${quadrant.join(',')}/${sector.join(',')}. Stardate ${game.stardate.toFixed(2)}.`)
    messages.push(...klingonAttack(game, random, shieldsChanging, undefined, crossed))
    if (!game.lost && game.energy <= 0) messages.push(lose(game, 'energy'))
    return messages.join('\n')
  }
  const { outOfTime, repaired, transported, shieldsChanging: tractorShieldsChanging } = advanceTime(game, elapsed, random, false, false, false, raiseOnEntry)
  shieldsChanging ||= tractorShieldsChanging
  messages.push(`${prefix} at ${quadrant.join(',')}/${sector.join(',')}. Stardate ${game.stardate.toFixed(2)}.`, ...repaired)
  if (game.won || game.lost) return messages.join('\n')
  if (outOfTime) messages.push(lose(game, 'time'))
  else {
    messages.push(...klingonAttack(game, random, shieldsChanging, undefined, crossed || transported, false, crossed || transported ? undefined : [startX, startY]))
    if (!game.lost && game.lifeSupportReserves < 0) messages.push(lose(game, 'lifeSupport'))
    else if (!game.lost && game.energy <= 0) messages.push(lose(game, 'energy'))
    else if (!game.lost && game.crew <= 0) messages.push(lose(game, 'crew'))
    else if (!game.lost && game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.stars < 0) messages.push(emergencyOverride(game, random, raiseOnEntry, shieldsChanging))
  }
  return messages.join('\n')
}

function emergencyOverride(game: Game, random: () => number, raiseOnEntry = false, shieldsChanging = false): string {
  const messages = ['Red alert: emergency override attempts to escape the supernova quadrant.']
  game.warp = 6 + 2 * randomValue(random)
  const distance = Math.min(1.4142, 0.75 * game.energy / (game.warp ** 3 * (game.shieldsUp ? 2 : 1)))
  const course = randomInt(random, 360)
  if (game.warpRepairAt !== null) {
    messages.push('Warp engines are damaged.')
  } else if (distance > 0) {
    messages.push(navigateResolved(game, 'warp', course, distance, true, random, false, true, raiseOnEntry, shieldsChanging))
  }
  if (!game.won && !game.lost && game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.stars < 0) {
    messages.push(lose(game, 'supernova'))
  }
  return messages.join('\n')
}

function computerMove(game: Game, args: string[], random: () => number): string {
  const raiseOnEntry = args.at(-1) === 'raise'
  const options = raiseOnEntry ? args.slice(0, -1) : args
  const confirmation = options.at(-1)
  const hasConfirmation = confirmation !== undefined && ['y', 'yes', 'n', 'no'].includes(confirmation)
  const target = computerTarget(game, (hasConfirmation ? options.slice(0, -1) : options).join(' '), 'move')
  if (typeof target === 'string') return target
  if (confirmation === 'n' || confirmation === 'no') return 'Course cancelled.'
  const { course, distance } = calculateCourse(game, target.quadrant, target.sector)
  if (distance === 0) return `${shipName(game)} is already at the target sector.`
  return `Computer course ${course}  dist ${distance.toFixed(3)}.\n${navigate(game, 'warp', course, distance, confirmation === 'y' || confirmation === 'yes', random, false, raiseOnEntry)}`
}

function clearLocalDistress(game: Game): string[] {
  const [x, y] = game.quadrant
  if (game.galaxy[x]![y]!.klingons !== 0) return []
  const messages: string[] = []
  const attack = game.baseAttacks.find(item => item.reported && item.quadrant[0] === x && item.quadrant[1] === y)
  if (attack) {
    game.baseAttacks.splice(game.baseAttacks.indexOf(attack), 1)
    messages.push(`Distress call for starbase in quadrant ${x},${y} nullified.`)
  }
  const call = game.systemDistresses.find(item => item.reported && item.quadrant[0] === x && item.quadrant[1] === y)
  if (call) {
    cancelSystemDistress(game, x, y)
    messages.push(`Distress call for ${call.system} in quadrant ${x},${y} nullified.`)
  }
  return messages
}

export function command(game: Game, input: string, random?: () => number): string {
  const generator = random ?? (game.randomState === null ? Math.random : () => {
    if (game.randomState === null) throw new Error('Seeded mission random state is unavailable.')
    game.randomState = nextRandomState(game.randomState)
    return game.randomState / 0x100000000
  })
  let randomDrawn = false
  const source = () => {
    randomDrawn = true
    return generator()
  }
  const [x, y] = game.quadrant
  const [sx, sy] = game.sector
  const klingons = game.galaxy[x]![y]!.klingons
  const stardate = game.stardate
  const docked = game.docked
  const { energy, torpedoes, shieldsUp, cloaked, warp } = game
  const words = input.trim().toLowerCase().split(/\s+/)
  const computerRequest = !input.includes(';') && !!words[0] && 'computer'.startsWith(words[0])
  const usingStarbaseComputer = computerRequest && game.docked && game.deviceRepairs.computer !== null &&
    !(game.won || game.lost || game.terminated)
  const result = executeCommand(game, input, source)
  const output = usingStarbaseComputer ? `Using starbase computer.\n${result}` : result
  if (game.won || game.lost || game.terminated) return output
  // A docked torpedo shot can consume randomness without changing supplies.
  if (!randomDrawn && game.quadrant[0] === x && game.quadrant[1] === y &&
      game.sector[0] === sx && game.sector[1] === sy &&
      game.galaxy[x]![y]!.klingons === klingons && game.stardate === stardate && game.docked === docked &&
      game.energy === energy && game.torpedoes === torpedoes && game.shieldsUp === shieldsUp && game.cloaked === cloaked && game.warp === warp) return output
  return [output, ...clearLocalDistress(game)].join('\n')
}

function executeCommand(game: Game, input: string, random: () => number): string {
  const parts = input.trim().toLowerCase().split(';')
  if (parts.length > 1) {
    const first = parts[0]!.trim().match(/^(\S+)\s+(.+)$/)
    if (!first || !'computer'.startsWith(first[1]!) || parts.slice(1).some(part => !part.trim())) return 'Usage: computer request [; request ...]'
    const requests = [first[2]!, ...parts.slice(1).map(part => part.trim())]
    const messages: string[] = []
    for (const request of requests) {
      messages.push(command(game, `computer ${request}`, random))
      if (game.won || game.lost || game.terminated) break
    }
    return messages.join('\n')
  }
  const [word = '', ...args] = input.trim().toLowerCase().split(/\s+/)
  if (word === '?') return 'Implemented commands: srscan [yes|no], lrscan, visual direction [raise], status, damages, computer chart|trajectory|course|move|score|pheff|warpcost|impcost|distresslist, capture [raise], help, abandon, dump, terminate yes|no, destruct yes|no, shield up|down, cloak up|down, dock, undock, rest duration [yes|no] [stop] [raise], warp factor, move|ram|impulse course distance [yes|no] [raise], phasers automatic units, phasers manual units course spread [...], torpedo course [no|burst-angle] [raise]. See the notice for limitations.'
  const matches = (minimum: string, full: string) => word.length >= minimum.length && word.startsWith(minimum) && full.startsWith(word)
  if (word === 'dump') return args.length ? 'Usage: dump' : 'Use Export mission to download a browser-compatible mission file.'
  if (matches('st', 'status')) return args.length ? 'Usage: status' : status(game)
  if (matches('da', 'damages')) return args.length ? 'Usage: damages' : damageReport(game)
  if (matches('c', 'computer') && args.length === 1 && args[0] && 'score'.startsWith(args[0]) &&
      (game.won || game.lost !== null || game.terminated)) return score(game)
  if (game.won) return 'Mission complete. Start a new mission to continue.'
  if (game.lost) return 'Mission failed. Start a new mission to continue.'
  if (game.terminated) return 'Mission terminated. Start a new mission to continue.'
  if (matches('c', 'computer') && game.deviceRepairs.computer !== null && !game.docked) return 'Computer is damaged.'
  if (matches('c', 'computer') && args.length === 1 && args[0] && 'score'.startsWith(args[0])) return score(game)
  if (word === 'terminate') {
    if (args.length !== 1 || !['yes', 'y', 'no', 'n'].includes(args[0]!)) return 'Usage: terminate yes|no (confirmation required)'
    if (args[0]!.startsWith('n')) return 'Mission termination cancelled.'
    game.terminated = true
    return 'Mission terminated. Start a new mission to continue.'
  }
  if (word === 'destruct') {
    if (args.length !== 1 || !['yes', 'y', 'no', 'n'].includes(args[0]!)) return 'Usage: destruct yes|no (confirmation required)'
    if (game.deviceRepairs.computer !== null) return 'Computer is damaged.'
    return args[0]!.startsWith('y') ? selfDestruct(game) : 'Self-destruct cancelled.'
  }
  if (word === 'help') return args.length ? 'Usage: help' : callForHelp(game, random)
  if (matches('a', 'abandon')) return args.length ? 'Usage: abandon' : abandon(game, random)
  if (matches('ca', 'capture')) {
    if (args.length > 1 || args.length === 1 && args[0] !== 'raise') return 'Usage: capture [raise]'
    return capture(game, random, args[0] === 'raise')
  }
  if (matches('p', 'phasers')) {
    if (args[0] && 'manual'.startsWith(args[0])) return fireManualPhasers(game, args.slice(1), random)
    if (args.length !== 2 || !args[0] || !'automatic'.startsWith(args[0]) || !args[1]) return 'Usage: phasers automatic units | phasers manual units course spread [...]'
    return firePhasers(game, 'automatic', Number(args[1]), [], random)
  }
  if (matches('t', 'torpedo')) {
    const raiseOnEntry = args.at(-1) === 'raise'
    const options = raiseOnEntry ? args.slice(0, -1) : args
    const usage = 'Usage: torpedo course [no | [yes] burst-angle] [raise]'
    if (options.length < 1 || options.length > 3 || !options[0]) return usage
    const mode = options[1]
    if (!mode || mode === 'n' || mode === 'no') {
      if (options.length > 2) return usage
      return fireTorpedoes(game, Number(options[0]), null, random, raiseOnEntry)
    }
    const spread = mode === 'y' || mode === 'yes' ? options[2] : mode
    if (!spread || (mode !== 'y' && mode !== 'yes' && options.length > 2)) return usage
    return fireTorpedoes(game, Number(options[0]), Number(spread), random, raiseOnEntry)
  }
  if (matches('do', 'dock')) return args.length ? 'Usage: dock' : dock(game)
  if (matches('u', 'undock')) {
    if (args.length) return 'Usage: undock'
    if (!game.docked) return `${shipName(game)} is not docked.`
    setDocked(game, false)
    return [`${shipName(game)} undocked.`, ...klingonAttack(game, random)].join('\n')
  }
  if (matches('sh', 'shields') || matches('cl', 'cloak')) {
    const cloak = word.startsWith('cl')
    if (args.length !== 1 || !args[0] || !['u', 'up', 'd', 'do', 'dow', 'down'].includes(args[0])) return `Usage: ${cloak ? 'cloak' : 'shield'} up|down`
    return cloak ? setCloak(game, args[0].startsWith('u'), random) : setShields(game, args[0].startsWith('u'), random)
  }
  if (matches('r', 'rest')) {
    const raiseOnEntry = args.at(-1) === 'raise'
    const withoutRaise = raiseOnEntry ? args.slice(0, -1) : args
    const stopOnDistress = withoutRaise.at(-1) === 'stop'
    const options = stopOnDistress ? withoutRaise.slice(0, -1) : withoutRaise
    if (options.length < 1 || options.length > 2 || !options[0] || (options[1] !== undefined && !['y', 'yes', 'n', 'no'].includes(options[1]))) {
      return 'Usage: rest duration [yes|no] [stop] [raise]'
    }
    if (!Number.isFinite(Number(options[0])) || Number(options[0]) <= 0) return 'Rest duration must be a positive number.'
    if (options[1] === 'n' || options[1] === 'no') return 'Rest cancelled.'
    return rest(game, Number(options[0]), options[1] === 'y' || options[1] === 'yes', random, stopOnDistress, raiseOnEntry)
  }
  if (matches('c', 'computer')) {
    if (args.length === 1 && args[0] && args[0].length >= 2 && 'chart'.startsWith(args[0])) return chart(game)
    if (args.length === 1 && args[0] && 'trajectory'.startsWith(args[0])) return trajectory(game)
    if (args[0] && 'course'.startsWith(args[0])) return computerCourse(game, args.slice(1).join(' '))
    if (args[0] && 'move'.startsWith(args[0])) return computerMove(game, args.slice(1), random)
    if (args[0] && 'pheff'.startsWith(args[0])) return computerEstimate(game, 'pheff', args.slice(1))
    if (args[0] && 'warpcost'.startsWith(args[0])) return computerEstimate(game, 'warpcost', args.slice(1))
    if (args[0] && 'impcost'.startsWith(args[0])) return computerEstimate(game, 'impcost', args.slice(1))
    if (args.length === 1 && args[0] && 'distresslist'.startsWith(args[0])) {
      const reports = knownBaseAttacks(game)
        .map(attack => `Klingons are attacking the starbase in quadrant ${attack.quadrant.join(',')}.`)
      reports.push(...knownSystemDistresses(game)
        .map(call => `Starsystem ${call.system} in quadrant ${call.quadrant.join(',')} is distressed.`))
      return reports.length ? reports.join('\n') : 'No known distress calls are active.'
    }
    return 'Usage: computer chart | trajectory | score | course qx,qy/sx,sy | course /sx,sy | move qx,qy/sx,sy [yes|no] [raise] | move /sx,sy [yes|no] [raise] | pheff range | warpcost distance [warp-factor] | impcost distance | distresslist'
  }
  if (matches('w', 'warp')) {
    if (args.length !== 1 || !args[0] || !Number.isFinite(Number(args[0]))) return 'Usage: warp factor (1 to 10)'
    const factor = Number(args[0])
    if (factor < 1 || factor > 10) return 'Warp factor must be between 1 and 10.'
    game.warp = factor
    return `Warp factor set to ${formatWarpFactor(factor)}.${factor > 6 ? '\nWarning: warp engine damage may occur above warp 6.' : ''}`
  }
  if (matches('m', 'move') || matches('i', 'impulse') || word === 'ram') {
    const raiseOnEntry = args.at(-1) === 'raise'
    const options = raiseOnEntry ? args.slice(0, -1) : args
    if (options.length < 2 || options.length > 3 || options.slice(0, 2).some(arg => arg === '' || !Number.isFinite(Number(arg))) ||
        (options[2] !== undefined && !['y', 'yes', 'n', 'no'].includes(options[2]))) {
      return `Usage: ${word} course distance [yes|no] [raise]`
    }
    if (options[2] === 'n' || options[2] === 'no') return 'Course cancelled.'
    return navigate(game, word.startsWith('i') ? 'impulse' : 'warp', Number(options[0]), Number(options[1]), options[2] === 'y' || options[2] === 'yes', random, word === 'ram', raiseOnEntry)
  }
  if (matches('v', 'visual')) {
    if (args.length < 1 || args.length > 2 || args.length === 2 && args[1] !== 'raise') return 'Usage: visual direction [raise]'
    return visualScan(game, Number(args[0]), random, args[1] === 'raise')
  }
  if (matches('s', 'srscan')) {
    if (args.length > 1 || (args[0] && !['y', 'ye', 'yes', 'n', 'no'].includes(args[0]))) return 'Usage: srscan [yes|no]'
    if (game.deviceRepairs.shortScan !== null && !game.docked) return 'Short-range scanners are damaged.'
    if (args[0]) game.showScanStatus = args[0].startsWith('y')
    return shortScan(game)
  }
  if (matches('l', 'lrscan')) return args.length ? 'Usage: lrscan' : longScan(game)
  return word ? `Command "${word}" is not implemented. Enter ? for available commands.` : 'Enter a command, or ? for available commands.'
}
