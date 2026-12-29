import { deviceNames, exchangeCaptivesRequired, initialKlingonPower, isSystemName, lifeSupportCapacity, maxStarbases, newDeviceRepairs, promotionForSkill, shipLimits, systemCount } from './game.ts'
import type { Game } from './game'

const key = 'trek-web:mission'
const sectors = new Set(['.', 'E', 'K', '#', '@', '*', ' '])

export class SaveError extends Error {}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function integer(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function position(value: unknown, max: number): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && value.every(n => integer(n, 0, max))
}

function isGame(value: unknown): value is Game {
  if (!object(value)) return false
  if (typeof value.length !== 'string' || !['short', 'medium', 'long'].includes(value.length) ||
      typeof value.skill !== 'string' || !['novice', 'fair', 'good', 'expert', 'commodore', 'impossible'].includes(value.skill)) return false
  if (value.ship !== 'enterprise' && value.ship !== 'fairie') return false
  if (!position(value.quadrant, 7) || !position(value.sector, 9)) return false
  if (!Array.isArray(value.galaxy) || value.galaxy.length !== 8 ||
      !value.galaxy.every(row => Array.isArray(row) && row.length === 8 && row.every(q =>
        object(q) && integer(q.stars, -1, 9) && integer(q.holes, 0, 100) &&
        integer(q.klingons, 0, 9) && integer(q.bases, 0, 1) &&
        (q.system === null || typeof q.system === 'string') &&
        (q.scanned === null || integer(q.scanned, 0, 1099)),
      ))) return false
  if (!Array.isArray(value.sectors) || value.sectors.length !== 10 ||
      !value.sectors.every(row => Array.isArray(row) && row.length === 10 && row.every(cell => typeof cell === 'string' && sectors.has(cell)))) return false
  if (!Array.isArray(value.enemies) || !value.enemies.every(enemy =>
    object(enemy) && integer(enemy.x, 0, 9) && integer(enemy.y, 0, 9) && finite(enemy.power) && enemy.power > 0,
  )) return false
  if (!Array.isArray(value.baseLocations) || !value.baseLocations.every(location => position(location, 7))) return false
  if (!Array.isArray(value.pendingBaseLosses) || !value.pendingBaseLosses.every(location => position(location, 7))) return false
  if (!Array.isArray(value.pendingSystemLosses) || !value.pendingSystemLosses.every(loss =>
    object(loss) && position(loss.quadrant, 7) && typeof loss.system === 'string' && isSystemName(loss.system),
  )) return false
  if (!Array.isArray(value.baseAttacks) || !value.baseAttacks.every(attack =>
    object(attack) && position(attack.quadrant, 7) && finite(attack.destroyAt) && typeof attack.reported === 'boolean',
  )) return false
  if (!Array.isArray(value.systemDistresses) || value.systemDistresses.length > 5 || !value.systemDistresses.every(call =>
    object(call) && position(call.quadrant, 7) && typeof call.system === 'string' &&
    (call.nextAt === null || finite(call.nextAt)) && typeof call.occupied === 'boolean' &&
    typeof call.reported === 'boolean' && (call.occupied || call.nextAt !== null),
  )) return false
  if (!['stardate', 'startDate', 'timeLeft', 'energy', 'shields', 'warp', 'lifeSupportReserves'].every(field => finite(value[field]))) return false
  if (!['klingons', 'klingonsKilled', 'basesDestroyed', 'systemsDestroyed', 'starsDestroyed', 'helpCalls', 'casualties',
    'klingonPower', 'torpedoes', 'crew', 'brigSpace', 'captivesDelivered'].every(field => integer(value[field], 0))) return false
  if (!['shieldsUp', 'cloaked', 'cloakReady', 'docked', 'won', 'terminated', 'selfDestructed', 'showScanStatus', 'navigationUncalibrated', 'snapshotTaken'].every(field => typeof value[field] === 'boolean')) return false
  if (!(value.torpedoRepairAt === null || finite(value.torpedoRepairAt)) ||
      !(value.warpRepairAt === null || finite(value.warpRepairAt)) ||
      !(value.supernovaAt === null || finite(value.supernovaAt)) ||
      !(value.tractorAt === null || finite(value.tractorAt)) ||
      !(value.baseAttackAt === null || finite(value.baseAttackAt)) ||
      !(value.systemDistressAt === null || finite(value.systemDistressAt)) ||
      !(value.snapshotAt === null || finite(value.snapshotAt)) ||
      !(value.missionSeed === null || integer(value.missionSeed, 0, 0xffffffff)) ||
      !(value.seedOpeningAttack === null || typeof value.seedOpeningAttack === 'boolean') ||
      !(value.randomState === null || integer(value.randomState, 0, 0xffffffff)) ||
      !(value.promotion === null || typeof value.promotion === 'string') ||
      !(value.lost === null || typeof value.lost === 'string' && ['energy', 'time', 'nova', 'supernova', 'rematerialization', 'warp', 'star', 'destruct', 'lifeSupport', 'crew', 'barrier', 'attack', 'captured'].includes(value.lost)) ||
      !finite(value.warp) || value.warp < 1 || value.warp > 10) return false
  if (!object(value.deviceRepairs) || !Object.keys(deviceNames).every(device =>
    value.deviceRepairs && object(value.deviceRepairs) &&
    (value.deviceRepairs[device] === null || finite(value.deviceRepairs[device])),
  )) return false
  return true
}

function consistent(game: Game): boolean {
  const [qx, qy] = game.quadrant
  const [sx, sy] = game.sector
  const quadrant = game.galaxy[qx]![qy]!
  const limits = shipLimits(game)
  const cells = game.sectors.flat()
  const systems = game.galaxy.flat().flatMap(q => q.system === null ? [] : [q.system])
  if (new Set(systems).size !== systems.length || systems.some(system => !isSystemName(system)) ||
      systems.length + game.systemsDestroyed > systemCount) return false
  const stars = game.galaxy.flat().reduce((total, q) => total + Math.max(0, q.stars), 0)
  if (stars + game.starsDestroyed + game.systemsDestroyed > 8 * 8 * 9) return false
  if (game.missionSeed !== null && game.randomState === null) return false
  if (game.seedOpeningAttack !== null && game.missionSeed === null) return false
  if (game.klingonPower !== initialKlingonPower(game.skill) ||
      game.enemies.some(enemy => enemy.power > game.klingonPower)) return false
  if (cells.filter(cell => cell === 'E').length !== 1 || game.sectors[sx]![sy] !== 'E') return false
  if (game.won && game.lost !== null || game.won !== (game.klingons === 0) ||
      game.promotion !== null && (!game.won || game.promotion !== promotionForSkill(game.skill))) return false
  if (game.terminated && (game.won || game.lost !== null || game.selfDestructed)) return false
  if (game.ship === 'fairie' && (game.promotion !== null || game.lost === 'captured' ||
      game.captivesDelivered < exchangeCaptivesRequired(game))) return false
  if (game.selfDestructed && !game.won && game.lost !== 'destruct' || game.lost === 'destruct' && !game.selfDestructed) return false
  if (!game.won && game.lost === null && (game.energy <= 0 || game.timeLeft <= 0 || game.crew === 0 || game.lifeSupportReserves < 0 || quadrant.stars < 0)) return false
  if (!game.won && game.lost === null && !game.terminated) {
    const dates = [game.supernovaAt, game.tractorAt, game.baseAttackAt, game.systemDistressAt, game.snapshotAt,
      game.torpedoRepairAt, game.warpRepairAt, ...Object.values(game.deviceRepairs),
      ...game.baseAttacks.map(attack => attack.destroyAt), ...game.systemDistresses.map(call => call.nextAt)]
    if (dates.some(date => date !== null && date < game.stardate)) return false
  }
  if (!integer(game.startDate, 2000, 3900) || game.startDate % 100 !== 0 ||
      !Number.isSafeInteger(game.energy) || game.energy > limits.energy || game.lifeSupportReserves > lifeSupportCapacity(game.skill) ||
      !integer(game.shields, 0, limits.shields) ||
      game.stardate < game.startDate || game.klingons > 127 ||
      game.torpedoes > limits.torpedoes || game.brigSpace > limits.brig || game.crew > limits.crew ||
      game.ship === 'fairie' && (game.cloaked || game.deviceRepairs.cloak !== null || game.deviceRepairs.shuttle !== null)) return false
  if (game.galaxy.flat().some(q =>
    q.stars < 0
      ? q.klingons !== 0 || q.bases !== 0 || q.holes !== 0 || q.system !== null
      : q.klingons + q.bases + q.holes + q.stars + 1 > 100 || q.system !== null && q.stars === 0,
  )) return false
  if (game.docked && (game.shieldsUp || game.cloaked)) return false
  if (game.shieldsUp && game.deviceRepairs.shields !== null) return false
  if (game.docked && !game.sectors.some((row, x) =>
    Math.abs(x - sx) <= 1 && row.some((cell, y) => Math.abs(y - sy) <= 1 && cell === '#'),
  )) return false
  if (game.galaxy.flat().reduce((sum, q) => sum + q.klingons, 0) !== game.klingons) return false
  if (game.baseLocations.length !== game.galaxy.flat().reduce((sum, q) => sum + q.bases, 0) ||
      game.baseLocations.length + game.basesDestroyed > maxStarbases(game.skill)) return false
  if (new Set(game.baseLocations.map(location => location.join(','))).size !== game.baseLocations.length ||
      !game.baseLocations.every(([x, y]) => game.galaxy[x]![y]!.bases === 1)) return false
  if (new Set(game.baseAttacks.map(attack => attack.quadrant.join(','))).size !== game.baseAttacks.length ||
      game.baseAttacks.some(attack => game.galaxy[attack.quadrant[0]]![attack.quadrant[1]]!.bases !== 1)) return false
  if (new Set(game.systemDistresses.map(call => call.quadrant.join(','))).size !== game.systemDistresses.length ||
      game.systemDistresses.some(call => game.galaxy[call.quadrant[0]]![call.quadrant[1]]!.system !== call.system)) return false
  if (new Set(game.pendingSystemLosses.map(loss => loss.quadrant.join(','))).size !== game.pendingSystemLosses.length ||
      new Set(game.pendingSystemLosses.map(loss => loss.system)).size !== game.pendingSystemLosses.length ||
      game.pendingSystemLosses.some(loss => systems.includes(loss.system) ||
        game.galaxy[loss.quadrant[0]]![loss.quadrant[1]]!.system !== null ||
        game.galaxy[loss.quadrant[0]]![loss.quadrant[1]]!.stars !== -1)) return false
  if (new Set(game.pendingBaseLosses.map(location => location.join(','))).size !== game.pendingBaseLosses.length ||
      game.pendingBaseLosses.some(([x, y]) => game.galaxy[x]![y]!.bases !== 0)) return false
  if (quadrant.klingons !== game.enemies.length || cells.filter(cell => cell === 'K').length !== game.enemies.length ||
      new Set(game.enemies.map(enemy => `${enemy.x},${enemy.y}`)).size !== game.enemies.length ||
      !game.enemies.every(enemy => game.sectors[enemy.x]![enemy.y] === 'K')) return false
  if (cells.filter(cell => cell === '#').length !== quadrant.bases) return false
  if (quadrant.stars >= 0 && (
    cells.filter(cell => cell === '*' || cell === '@').length !== quadrant.stars ||
    cells.filter(cell => cell === '@').length !== (quadrant.system === null ? 0 : 1) ||
    cells.filter(cell => cell === ' ').length !== quadrant.holes
  )) return false
  if (quadrant.stars < 0 && cells.some(cell => cell !== '.' && cell !== 'E')) return false
  return true
}

export function serializeMission(game: Game): string {
  if (!isGame(game) || !consistent(game)) throw new SaveError('Current mission state is invalid and was not saved.')
  return JSON.stringify({ version: 20, game })
}

export function saveMission(storage: Storage, game: Game): void {
  storage.setItem(key, serializeMission(game))
}

export function hasSavedMission(storage: Storage): boolean {
  return storage.getItem(key) !== null
}

export function deleteSavedMission(storage: Storage): void {
  if (!hasSavedMission(storage)) throw new SaveError('No saved mission was found.')
  storage.removeItem(key)
}

export function loadMission(storage: Storage): Game {
  const saved = storage.getItem(key)
  if (saved === null) throw new SaveError('No saved mission was found.')
  return parseMission(saved)
}

export function parseMission(saved: string): Game {
  let value: unknown
  try {
    value = JSON.parse(saved)
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    throw new SaveError('Saved mission is not valid JSON.')
  }
  if (!object(value) || value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4 && value.version !== 5 && value.version !== 6 && value.version !== 7 && value.version !== 8 && value.version !== 9 && value.version !== 10 && value.version !== 11 && value.version !== 12 && value.version !== 13 && value.version !== 14 && value.version !== 15 && value.version !== 16 && value.version !== 17 && value.version !== 18 && value.version !== 19 && value.version !== 20) {
    throw new SaveError('Saved mission is invalid or uses an unsupported version.')
  }
  let game = value.game
  if (value.version < 20 && object(game)) {
    const skill = ['novice', 'fair', 'good', 'expert', 'commodore', 'impossible'].indexOf(String(game.skill))
    if (skill < 0) throw new SaveError('Saved mission is invalid or uses an unsupported version.')
    game = {
      ...game,
      ...(value.version === 1 ? { casualties: 0, selfDestructed: false } : {}),
      ...(value.version === 1 || value.version === 2 ? { deviceRepairs: newDeviceRepairs() } : {}),
      ...(value.version < 4 ? { lifeSupportReserves: (5 - skill) * 2 } : {}),
      ...(value.version < 5 ? { navigationUncalibrated: false } : {}),
      ...(value.version < 6 ? { cloakReady: true } : {}),
      ...(value.version < 7 ? { supernovaAt: null } : {}),
      ...(value.version < 8 ? { tractorAt: null } : {}),
      ...(value.version < 9 ? { baseAttackAt: null } : {}),
      ...(value.version < 10 ? { baseAttacks: [] } : {}),
      ...(value.version < 11 ? { pendingBaseLosses: [] } : {}),
      ...(value.version < 12 ? { systemDistressAt: null } : {}),
      ...(value.version < 13 ? { systemDistresses: [] } : {}),
      ...(value.version < 14 ? { pendingSystemLosses: [] } : {}),
      ...(value.version < 15 ? { ship: 'enterprise' } : {}),
      ...(value.version < 16 ? { terminated: false } : {}),
      ...(value.version < 17 ? { snapshotAt: null, snapshotTaken: false } : {}),
      ...(value.version < 18 ? { randomState: null } : {}),
      ...(value.version < 19 ? { missionSeed: null } : {}),
      seedOpeningAttack: null,
    }
  }
  if (!isGame(game) || !consistent(game)) throw new SaveError('Saved mission is invalid or uses an unsupported version.')
  return game
}
