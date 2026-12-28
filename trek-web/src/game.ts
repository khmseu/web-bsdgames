// Derived from BSD Trek's setup.c, initquad.c, srscan.c, and lrscan.c.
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
  crew: number
  brigSpace: number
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
  current.scanned = scanValue(current)
  return {
    length, skill, galaxy, sectors, quadrant, sector, stardate,
    timeLeft: 6 * lengthValue + 2, klingons,
    klingonPower: 100 + 150 * skillValue + (skillValue >= 6 ? 150 : 0),
    energy: 5000, torpedoes: 10, shields: 1500, shieldsUp: true,
    crew: 387, brigSpace: 400, warp: 5, showScanStatus: true,
  }
}

export function condition(game: Game): 'GREEN' | 'YELLOW' | 'RED' {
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

export function command(game: Game, input: string): string {
  const [word = '', ...args] = input.trim().toLowerCase().split(/\s+/)
  if (word === '?') return 'Implemented commands: srscan [yes|no], lrscan, status. All other Trek commands are not yet implemented.'
  const matches = (minimum: string, full: string) => word.length >= minimum.length && word.startsWith(minimum) && full.startsWith(word)
  if (matches('st', 'status')) return args.length ? 'Usage: status' : status(game)
  if (matches('s', 'srscan')) {
    if (args.length > 1 || (args[0] && !['y', 'ye', 'yes', 'n', 'no'].includes(args[0]))) return 'Usage: srscan [yes|no]'
    if (args[0]) game.showScanStatus = args[0].startsWith('y')
    return shortScan(game)
  }
  if (matches('l', 'lrscan')) return args.length ? 'Usage: lrscan' : longScan(game)
  return word ? `Command "${word}" is not implemented. Enter ? for available commands.` : 'Enter a command, or ? for available commands.'
}
