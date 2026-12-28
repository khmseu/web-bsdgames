// Derived from BSD Trek's setup.c, initquad.c, srscan.c, lrscan.c, move.c,
// warp.c, impulse.c, setwarp.c, dock.c, shield.c, and computer.c.
// Copyright (c) 1980, 1993 The Regents of the University of California.
// See public/LICENSE.trek for the redistribution conditions and disclaimer.

export type Length = 'short' | 'medium' | 'long'
export type Skill = 'novice' | 'fair' | 'good' | 'expert' | 'commodore' | 'impossible'
export type Sector = '.' | 'E' | 'K' | '#' | '@' | '*' | ' '

export interface Quadrant {
  stars: number
  holes: number
  klingons: number
  bases: number
  system: string | null
  scanned: number | null
}

export interface Game {
  length: Length
  skill: Skill
  galaxy: Quadrant[][]
  sectors: Sector[][]
  quadrant: [number, number]
  sector: [number, number]
  stardate: number
  timeLeft: number
  klingons: number
  klingonPower: number
  energy: number
  torpedoes: number
  shields: number
  shieldsUp: boolean
  docked: boolean
  crew: number
  brigSpace: number
  captivesDelivered: number
  warp: number
  showScanStatus: boolean
}

const lengths: Record<Length, number> = { short: 1, medium: 2, long: 4 }
const skills: Skill[] = ['novice', 'fair', 'good', 'expert', 'commodore', 'impossible']
const systems = [
  'Talos IV', 'Rigel III', 'Deneb VII', 'Canopus V', 'Icarus I',
  'Prometheus II', 'Omega VII', 'Elysium I', 'Scalos IV', 'Procyon IV',
  'Arachnid I', 'Argo VIII', 'Triad III', 'Echo IV', 'Nimrod III',
  'Nemisis IV', 'Centarurus I', 'Kronos III', 'Spectros V', 'Beta III',
  'Gamma Tranguli VI', 'Pyris III', 'Triachus', 'Marcus XII', 'Kaland',
  'Ardana', 'Stratos', 'Eden', 'Arrikis', 'Epsilon Eridani IV', 'Exo III',
]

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

function scanValue(q: Quadrant): number {
  return q.klingons * 100 + q.bases * 10 + q.stars
}

function initializeSectors(current: Quadrant, sector: [number, number], random: () => number): Sector[][] {
  const sectors: Sector[][] = Array.from({ length: 10 }, () => Array<Sector>(10).fill('.'))
  sectors[sector[0]]![sector[1]] = 'E'
  function place(symbol: Sector, count: number) {
    for (let i = 0; i < count; i++) {
      let x = randomInt(random, 10)
      let y = randomInt(random, 10)
      while (sectors[x]![y] !== '.') {
        x = randomInt(random, 10)
        y = randomInt(random, 10)
      }
      sectors[x]![y] = symbol
    }
  }
  place('K', current.klingons)
  place('#', current.bases)
  place('@', current.system ? 1 : 0)
  place(' ', current.holes)
  place('*', current.stars - (current.system ? 1 : 0))
  return sectors
}

export function newGame(length: Length, skill: Skill, random = Math.random): Game {
  const lengthValue = lengths[length]
  const skillValue = skills.indexOf(skill) + 1
  if (lengthValue === undefined || skillValue === 0) throw new RangeError('Invalid mission settings.')
  const baseCount = skillValue === 6 ? 1 : randomInt(random, 6 - skillValue) + 2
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
  const pickQuadrant = () => galaxy[randomInt(random, 8)]![randomInt(random, 8)]!
  for (const system of systems) {
    let q = pickQuadrant()
    while (q.system !== null) q = pickQuadrant()
    q.system = system
  }
  let quadrant: [number, number] = [0, 0]
  for (let i = 0; i < baseCount; i++) {
    let x = randomInt(random, 8)
    let y = randomInt(random, 8)
    while (galaxy[x]![y]!.bases) {
      x = randomInt(random, 8)
      y = randomInt(random, 8)
    }
    const q = galaxy[x]![y]!
    q.bases = 1
    q.scanned = 1001
    if (i === 0) quadrant = [x, y]
  }
  let remaining = klingons
  while (remaining > 0) {
    const group = Math.min(randomInt(random, 4) + 1, remaining)
    let q = pickQuadrant()
    while (q.klingons + group > 9) q = pickQuadrant()
    q.klingons += group
    remaining -= group
  }
  const current = galaxy[quadrant[0]]![quadrant[1]]!
  const sectors = initializeSectors(current, sector, random)
  current.scanned = scanValue(current)
  return {
    length, skill, galaxy, sectors, quadrant, sector, stardate,
    timeLeft: 6 * lengthValue + 2, klingons,
    klingonPower: 100 + 150 * skillValue + (skillValue >= 6 ? 150 : 0),
    energy: 5000, torpedoes: 10, shields: 1500, shieldsUp: true, docked: false,
    crew: 387, brigSpace: 400, captivesDelivered: 0, warp: 5, showScanStatus: true,
  }
}

export function condition(game: Game): 'GREEN' | 'YELLOW' | 'RED' | 'DOCKED' {
  if (game.docked) return 'DOCKED'
  if (game.galaxy[game.quadrant[0]]![game.quadrant[1]]!.klingons > 0) return 'RED'
  return game.energy < 1000 ? 'YELLOW' : 'GREEN'
}

export function status(game: Game): string {
  return [
    `Stardate ${game.stardate.toFixed(2)}   Condition ${condition(game)}`,
    `Position ${game.quadrant.join(',')}/${game.sector.join(',')}   Warp ${game.warp.toFixed(1)}`,
    `Energy ${game.energy}   Torpedoes ${game.torpedoes}   Shields ${game.shieldsUp ? 'up' : 'down'}, ${Math.floor(game.shields / 15)}%`,
    `Klingons left ${game.klingons}   Time left ${game.timeLeft.toFixed(2)}`,
    `Crew ${game.crew}   Brig space ${game.brigSpace}   Klingon power ${game.klingonPower}`,
    `Length ${game.length}   Skill ${game.skill}`,
  ].join('\n')
}

export function shortScan(game: Game): string {
  const q = game.galaxy[game.quadrant[0]]![game.quadrant[1]]!
  q.scanned = scanValue(q)
  return [
    'Short range sensor scan',
    '  0 1 2 3 4 5 6 7 8 9',
    ...game.sectors.map((row, i) => `${i} ${row.join(' ')}`),
    ...(q.system ? [`Starsystem ${q.system}`] : []),
    ...(game.showScanStatus ? [status(game)] : []),
  ].join('\n')
}

export function longScan(game: Game): string {
  const [x, y] = game.quadrant
  const rows = [`Long range scan for quadrant ${x},${y}`]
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
  if (scanned === 1001) return '.1.'
  return String(scanned).padStart(3)
}

export function chart(game: Game): string {
  const header = `  ${Array.from({ length: 8 }, (_, i) => `-${i}-`).join(' ')}`
  const rows = game.galaxy.map((row, x) =>
    `${x} ${row.map((_, y) => chartCell(game, x, y)).join(' ')} ${x}`,
  )
  return ['Computer record of galaxy', header, ...rows, header].join('\n')
}

function dock(game: Game): string {
  if (game.docked) return 'Enterprise is already docked.'
  const [x, y] = game.sector
  const adjacent = game.sectors.some((row, i) =>
    Math.abs(i - x) <= 1 && row.some((cell, j) => Math.abs(j - y) <= 1 && cell === '#'),
  )
  if (!adjacent) return 'Enterprise is not adjacent to a starbase.'
  game.energy = 5000
  game.torpedoes = 10
  game.shields = 1500
  game.crew = 387
  game.captivesDelivered += 400 - game.brigSpace
  game.brigSpace = 400
  game.shieldsUp = false
  game.docked = true
  return 'Enterprise docked. Supplies replenished; shields are down.'
}

function setShields(game: Game, up: boolean): string {
  if (game.docked) return 'Shields are down while docked.'
  if (game.shieldsUp === up) return `Shields are already ${up ? 'up' : 'down'}.`
  if (up && game.energy <= 40) return 'Mission-ending energy depletion is not yet implemented; shields remain down.'
  if (up) game.energy -= 40
  game.shieldsUp = up
  return `Shields ${up ? 'raised' : 'lowered'}.`
}

function navigate(game: Game, engine: 'warp' | 'impulse', course: number, distance: number, random: () => number): string {
  if (game.docked) return 'Enterprise is docked. Undock before moving.'
  if (!Number.isInteger(course) || course < 0 || course > 360 || !Number.isFinite(distance) || distance <= 0 || distance > 15) {
    return 'Course must be an integer from 0 to 360; distance must be greater than 0 and at most 15 quadrants.'
  }
  if (engine === 'warp' && game.warp > 6) return 'Warp travel above factor 6 is not yet implemented.'
  const speed = engine === 'warp' ? game.warp ** 2 / 10 : 0.095
  const estimatedPower = engine === 'warp' ? (distance + 0.05) * game.warp ** 3 : Math.trunc(20 + 100 * distance)
  if (Math.floor(100 * estimatedPower / game.energy + 0.5) >= 85 ||
      Math.floor(100 * distance / speed / game.timeLeft + 0.5) >= 85) {
    return 'This course requires an energy or time warning confirmation, which is not yet implemented.'
  }

  const angle = course * 0.0174532925
  let dx = -Math.cos(angle)
  let dy = Math.sin(angle)
  const bigger = Math.max(Math.abs(dx), Math.abs(dy))
  dx /= bigger
  dy /= bigger
  const steps = Math.floor(10 * distance * bigger + 0.5)
  const [startX, startY] = game.sector
  let x = startX + 0.5
  let y = startY + 0.5
  let sector: [number, number] = [startX, startY]
  let quadrant: [number, number] = game.quadrant
  let crossed = false
  let stopped = false
  for (let i = 0; i < steps; i++) {
    x += dx
    y += dy
    if (x < 0 || y < 0 || x >= 10 || y >= 10) {
      const targetX = game.quadrant[0] * 10 + startX + dx * 10 * distance * bigger
      const targetY = game.quadrant[1] * 10 + startY + dy * 10 * distance * bigger
      const absoluteX = targetX < 0 ? -1 : Math.floor(targetX + 0.5)
      const absoluteY = targetY < 0 ? -1 : Math.floor(targetY + 0.5)
      if (absoluteX < 0 || absoluteX >= 80 || absoluteY < 0 || absoluteY >= 80) {
        return 'Crossing the galactic barrier is not yet implemented.'
      }
      quadrant = [Math.floor(absoluteX / 10), Math.floor(absoluteY / 10)]
      sector = [absoluteX % 10, absoluteY % 10]
      crossed = true
      break
    }
    const ix = Math.trunc(x)
    const iy = Math.trunc(y)
    if (game.sectors[ix]![iy] !== '.' && (ix !== startX || iy !== startY)) {
      sector = [Math.trunc(x - dx), Math.trunc(y - dy)]
      stopped = true
      break
    }
    sector = [ix, iy]
  }

  const traveled = crossed || steps === 0 ? distance : Math.hypot(sector[0] - startX, sector[1] - startY) / 10
  const elapsed = traveled / speed
  let energy = stopped ? Math.trunc(game.energy - 50 * speed) : game.energy
  energy = engine === 'warp'
    ? Math.trunc(energy - traveled * game.warp ** 3 * (game.shieldsUp ? 2 : 1))
    : Math.trunc(energy - (20 + 100 * traveled))
  if (energy <= 0 || elapsed >= game.timeLeft) {
    return 'Mission-ending energy or time depletion is not yet implemented; course cancelled.'
  }

  if (crossed) {
    const destination = game.galaxy[quadrant[0]]![quadrant[1]]!
    if (destination.stars < 0) return 'Entering a supernova quadrant is not yet implemented.'
    const sectors = initializeSectors(destination, sector, random)
    game.quadrant = quadrant
    game.sectors = sectors
  } else {
    game.sectors[startX]![startY] = '.'
    game.sectors[sector[0]]![sector[1]] = 'E'
  }
  game.sector = sector
  game.energy = energy
  game.stardate += elapsed
  game.timeLeft -= elapsed
  const prefix = stopped ? 'Computer reports navigation error; Enterprise stopped' : 'Enterprise arrived'
  return `${prefix} at ${quadrant.join(',')}/${sector.join(',')}. Stardate ${game.stardate.toFixed(2)}.`
}

export function command(game: Game, input: string, random = Math.random): string {
  const [word = '', ...args] = input.trim().toLowerCase().split(/\s+/)
  if (word === '?') return 'Implemented commands: srscan [yes|no], lrscan, status, computer chart, shield up|down, dock, undock, warp factor, move course distance, impulse course distance. See the notice for limitations.'
  const matches = (minimum: string, full: string) => word.length >= minimum.length && word.startsWith(minimum) && full.startsWith(word)
  if (matches('do', 'dock')) return args.length ? 'Usage: dock' : dock(game)
  if (matches('u', 'undock')) {
    if (args.length) return 'Usage: undock'
    if (!game.docked) return 'Enterprise is not docked.'
    game.docked = false
    return 'Enterprise undocked.'
  }
  if (matches('sh', 'shields')) {
    if (args.length !== 1 || !args[0] || !['u', 'up', 'd', 'do', 'dow', 'down'].includes(args[0])) return 'Usage: shield up|down'
    return setShields(game, args[0].startsWith('u'))
  }
  if (matches('c', 'computer')) {
    if (args.length === 1 && args[0] && args[0].length >= 2 && 'chart'.startsWith(args[0])) return chart(game)
    return 'Only computer chart is implemented.'
  }
  if (matches('w', 'warp')) {
    if (args.length !== 1 || !args[0] || !Number.isFinite(Number(args[0]))) return 'Usage: warp factor (1 to 10)'
    const factor = Number(args[0])
    if (factor < 1 || factor > 10) return 'Warp factor must be between 1 and 10.'
    game.warp = factor
    return `Warp factor set to ${factor.toFixed(1)}.${factor > 6 ? ' Travel above warp 6 is not yet implemented.' : ''}`
  }
  if (matches('m', 'move') || matches('i', 'impulse')) {
    if (args.length !== 2 || args.some(arg => arg === '' || !Number.isFinite(Number(arg)))) return `Usage: ${word} course distance`
    return navigate(game, word.startsWith('m') ? 'warp' : 'impulse', Number(args[0]), Number(args[1]), random)
  }
  if (matches('st', 'status')) return args.length ? 'Usage: status' : status(game)
  if (matches('s', 'srscan')) {
    if (args.length > 1 || (args[0] && !['y', 'ye', 'yes', 'n', 'no'].includes(args[0]))) return 'Usage: srscan [yes|no]'
    if (args[0]) game.showScanStatus = args[0].startsWith('y')
    return shortScan(game)
  }
  if (matches('l', 'lrscan')) return args.length ? 'Usage: lrscan' : longScan(game)
  return word ? `Command "${word}" is not implemented. Enter ? for available commands.` : 'Enter a command, or ? for available commands.'
}
