<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { calculateCourse, chartCell, chartCellDescription, chartedStarbases, command, condition, damageReport, exchangeCaptivesRequired, formatStardates, formatWarpFactor, knownBaseAttacks, knownSystemDistresses, localSystemStatus, lossDescription, score, shipLimits, shipName, shipSymbol, startMission, startSeededMission, status } from './game'
import type { Game, Length, Sector, Skill } from './game'
import { nextGridPosition } from './gridNavigation'
import { deleteSavedMission, hasSavedMission, loadMission, parseMission, saveMission, SaveError, serializeMission } from './save'

const length = ref<Length>('short')
const skill = ref<Skill>('novice')
const openingAttack = ref(false)
const missionSeed = ref('')
const setupNotice = ref('')
const seedNotice = ref('')
const game = ref<Game | null>(null)
const distressCalls = computed(() => game.value ? knownBaseAttacks(game.value) : [])
const systemCalls = computed(() => game.value ? knownSystemDistresses(game.value) : [])
const chartBases = computed(() => game.value ? chartedStarbases(game.value) : [])
const targetableKlingons = computed(() => {
  const mission = game.value
  if (!mission || (mission.deviceRepairs.computer !== null || mission.deviceRepairs.shortScan !== null) && !mission.docked) return []
  return mission.enemies.map(enemy => ({
    x: enemy.x,
    y: enemy.y,
    ...calculateCourse(mission, mission.quadrant, [enemy.x, enemy.y]),
  }))
})
const localSystem = computed(() => game.value ? localSystemStatus(game.value) : null)
const missionEnded = computed(() => !!game.value && (game.value.won || game.value.lost !== null || game.value.terminated))
const scoreText = computed(() => game.value && (missionEnded.value || game.value.deviceRepairs.computer === null || game.value.docked) ? score(game.value) : null)
const damageText = computed(() => game.value ? damageReport(game.value) : '')
const starbaseEquipment = computed(() => {
  const mission = game.value
  if (!mission?.docked) return []
  return [
    mission.deviceRepairs.computer !== null ? 'computer' : null,
    mission.deviceRepairs.shortScan !== null ? 'short-range scanners' : null,
    mission.deviceRepairs.longScan !== null ? 'long-range scanners' : null,
    mission.torpedoRepairAt !== null ? 'torpedo tubes' : null,
  ].filter((device): device is string => device !== null)
})
const input = ref('')
const composingCommand = ref(false)
const commandHistory = ref<string[]>([])
const historyIndex = ref<number | null>(null)
const historyDraft = ref('')
const course = ref(90)
const visualDirection = ref(0)
const raiseOnVisual = ref(false)
const raiseOnCapture = ref(false)
const distance = ref(0.1)
const distanceElement = ref<HTMLInputElement | null>(null)
const helmNotice = ref('')
const warpFactor = ref(5)
const confirmRisk = ref(false)
const raiseOnEntry = ref(false)
const restDuration = ref(0.5)
const confirmRest = ref(false)
const stopOnDistress = ref(false)
const raiseOnRest = ref(false)
const targetQuadrantX = ref(0)
const targetQuadrantY = ref(0)
const targetSectorX = ref(0)
const targetSectorY = ref(0)
const targetNotice = ref('')
const chartFocus = ref(0)
const chartElement = ref<HTMLElement | null>(null)
const sectorFocus = ref(0)
const sectorElement = ref<HTMLElement | null>(null)
const phaserUnits = ref(250)
const phaserRange = ref(0.5)
const manualBanks = ref([{ units: 250, course: 90, spread: 0 }])
const manualPhaserForm = ref<HTMLFormElement | null>(null)
const phaserAimNotice = ref('')
const torpedoCourse = ref(90)
const torpedoSpread = ref(5)
const raiseOnTorpedo = ref(false)
const torpedoAimNotice = ref('')
const log = ref<string[]>([])
const logNotice = ref('')
const storageNotice = ref('')
let importSequence = 0
let importPending = false
const logElement = ref<HTMLElement | null>(null)
const commandElement = ref<HTMLInputElement | null>(null)
const followLog = ref(true)
const labels: Record<Sector, string> = {
  '.': 'Empty sector', E: 'Enterprise', K: 'Klingon', '#': 'Starbase',
  '@': 'Inhabited system', '*': 'Star', ' ': 'Black hole',
}
watch([log, () => log.value.length], () => {
  if (logElement.value && followLog.value) logElement.value.scrollTop = logElement.value.scrollHeight
}, { flush: 'post' })

function updateLogFollow() {
  const element = logElement.value
  if (element) followLog.value = element.scrollTop + element.clientHeight >= element.scrollHeight - 16
}

function showLatestLog() {
  if (!logElement.value) return
  followLog.value = true
  logElement.value.scrollTop = logElement.value.scrollHeight
  logElement.value.focus()
}

function resetControls(mission: Game) {
  warpFactor.value = mission.warp
  confirmRisk.value = false
  raiseOnEntry.value = false
  confirmRest.value = false
  stopOnDistress.value = false
  raiseOnRest.value = false
  raiseOnVisual.value = false
  raiseOnCapture.value = false
  raiseOnTorpedo.value = false
  torpedoAimNotice.value = ''
  helmNotice.value = ''
  phaserAimNotice.value = ''
  targetQuadrantX.value = mission.quadrant[0]
  targetQuadrantY.value = mission.quadrant[1]
  targetSectorX.value = mission.sector[0]
  targetSectorY.value = mission.sector[1]
  targetNotice.value = ''
  chartFocus.value = mission.quadrant[0] * 8 + mission.quadrant[1]
  sectorFocus.value = mission.sector[0] * 10 + mission.sector[1]
  input.value = ''
  composingCommand.value = false
  commandHistory.value = []
  historyIndex.value = null
  historyDraft.value = ''
}

function start() {
  const seed = missionSeed.value.trim()
  if (seed && (!/^\d+$/.test(seed) || Number(seed) > 0xffffffff)) {
    setupNotice.value = 'Mission seed must be a whole number from 0 to 4294967295.'
    return
  }
  if (game.value && !window.confirm('Start a new mission and discard the current one?')) return
  const mission = seed
    ? startSeededMission(length.value, skill.value, Number(seed), openingAttack.value)
    : startMission(length.value, skill.value, Math.random, openingAttack.value)
  installMission(mission)
}

function generateSeed() {
  missionSeed.value = String(Math.floor(Math.random() * 0x100000000))
  setupNotice.value = ''
  seedNotice.value = `Generated mission seed ${missionSeed.value}.`
}

function cancelPendingImport(): boolean {
  if (!importPending) return false
  importSequence++
  importPending = false
  return true
}

function installMission(mission: ReturnType<typeof startMission>) {
  const cancelledImport = cancelPendingImport()
  game.value = mission.game
  resetControls(game.value)
  followLog.value = true
  log.value = [mission.briefing, mission.scan, ...mission.openingReport]
  logNotice.value = ''
  setupNotice.value = ''
  seedNotice.value = ''
  storageNotice.value = cancelledImport ? 'Pending import cancelled; the new mission was started.' : ''
}

function replayMission() {
  const current = game.value
  if (!current || current.missionSeed === null || current.seedOpeningAttack === null) return
  if (!window.confirm('Restart this seeded mission and discard the current progress?')) return
  length.value = current.length
  skill.value = current.skill
  missionSeed.value = String(current.missionSeed)
  openingAttack.value = current.seedOpeningAttack
  installMission(startSeededMission(current.length, current.skill, current.missionSeed, current.seedOpeningAttack))
}

function save() {
  if (!game.value) return
  try {
    if (hasSavedMission(window.localStorage) && !window.confirm('Replace the saved mission?')) {
      storageNotice.value = 'Save cancelled; the existing save was kept.'
      return
    }
    saveMission(window.localStorage, game.value)
    storageNotice.value = 'Mission saved in this browser.'
  } catch (error) {
    if (!(error instanceof SaveError) && !(error instanceof DOMException)) throw error
    storageNotice.value = `Unable to save mission: ${error.message}`
  }
}

function victoryNotice(mission: Game): string {
  return `Mission complete.${mission.selfDestructed ? ` The ${shipName(mission)} was destroyed.` : ''}${mission.promotion ? ` ${mission.promotion}` : ''}`
}

function restore(mission: Game, source: 'saved' | 'imported'): void {
  const cancelledImport = source === 'saved' && cancelPendingImport()
  game.value = mission
  length.value = mission.length
  skill.value = mission.skill
  missionSeed.value = mission.missionSeed === null ? '' : String(mission.missionSeed)
  seedNotice.value = ''
  setupNotice.value = ''
  openingAttack.value = mission.seedOpeningAttack ?? false
  resetControls(mission)
  followLog.value = true
  const notice = source === 'saved' ? 'Saved mission loaded.' : 'Imported mission loaded.'
  const outcome = mission.won ? victoryNotice(mission) :
    mission.lost ? `Mission failed: ${lossDescription(mission.lost)}.` :
      mission.terminated ? 'Mission terminated.' : null
  log.value = [notice, ...(outcome ? [outcome] : []), status(mission), ...(outcome ? [score(mission)] : [])]
  logNotice.value = ''
  storageNotice.value = cancelledImport ? `${notice} Pending import cancelled.` : notice
}

function load() {
  try {
    const mission = loadMission(window.localStorage)
    if (game.value && !window.confirm('Replace the current mission with the saved mission?')) {
      storageNotice.value = 'Load cancelled; the current mission was kept.'
      return
    }
    restore(mission, 'saved')
  } catch (error) {
    if (!(error instanceof SaveError) && !(error instanceof DOMException)) throw error
    storageNotice.value = `Unable to load mission: ${error.message}`
  }
}

function deleteSave() {
  try {
    if (!hasSavedMission(window.localStorage)) throw new SaveError('No saved mission was found.')
    if (!window.confirm('Delete the saved mission from this browser?')) {
      storageNotice.value = 'Deletion cancelled; the saved mission was kept.'
      return
    }
    deleteSavedMission(window.localStorage)
    storageNotice.value = 'Saved mission deleted.'
  } catch (error) {
    if (!(error instanceof SaveError) && !(error instanceof DOMException)) throw error
    storageNotice.value = `Unable to delete saved mission: ${error.message}`
  }
}

function download(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
}

function exportMission() {
  if (!game.value) return 'No mission to export.'
  try {
    download(serializeMission(game.value), 'application/json', 'trek-mission.json')
    storageNotice.value = 'Mission export started.'
  } catch (error) {
    if (!(error instanceof SaveError) && !(error instanceof DOMException)) throw error
    storageNotice.value = `Unable to export mission: ${error.message}`
  }
  return storageNotice.value
}

function exportLog() {
  try {
    download(`${log.value.join('\n\n')}\n`, 'text/plain;charset=utf-8', 'trek-command-log.txt')
    logNotice.value = 'Command log export started.'
  } catch (error) {
    if (!(error instanceof DOMException)) throw error
    logNotice.value = `Unable to export command log: ${error.message}`
  }
}

function clearLog() {
  if (!window.confirm('Clear the displayed command log? Command history will be kept.')) return
  followLog.value = true
  log.value = []
  logNotice.value = 'Command log cleared; command history is unchanged.'
  logElement.value?.focus()
}

async function importMission(event: Event) {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) throw new Error('Mission import input is unavailable.')
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  const sequence = ++importSequence
  importPending = true
  try {
    if (file.size > 1000000) throw new SaveError('Mission file exceeds 1 MB.')
    const content = await file.text()
    if (sequence !== importSequence) return
    const mission = parseMission(content)
    if (game.value && !window.confirm('Replace the current mission with the imported mission?')) {
      storageNotice.value = 'Import cancelled; the current mission was kept.'
      return
    }
    restore(mission, 'imported')
  } catch (error) {
    if (!(error instanceof SaveError) && !(error instanceof DOMException)) throw error
    if (sequence !== importSequence) return
    storageNotice.value = `Unable to import mission: ${error.message}`
  } finally {
    if (sequence === importSequence) importPending = false
  }
}

function run(value: string) {
  if (!game.value) return
  torpedoAimNotice.value = ''
  helmNotice.value = ''
  phaserAimNotice.value = ''
  const previousWarp = game.value.warp
  const result = value.trim().toLowerCase() === 'dump' ? exportMission() : command(game.value, value)
  log.value.push(`> ${value}`, result)
  if (game.value.warp !== previousWarp) warpFactor.value = game.value.warp
}

function submitCommand() {
  if (composingCommand.value) return
  const value = input.value.trim()
  if (!value) return
  commandHistory.value.push(value)
  run(value)
  input.value = ''
  historyIndex.value = null
  historyDraft.value = ''
}

function browseHistory(direction: -1 | 1) {
  if (!commandHistory.value.length) return
  if (historyIndex.value === null) {
    if (direction === 1) return
    historyDraft.value = input.value
    historyIndex.value = commandHistory.value.length - 1
  } else {
    historyIndex.value += direction
    if (historyIndex.value >= commandHistory.value.length) {
      historyIndex.value = null
      input.value = historyDraft.value
      return
    }
    historyIndex.value = Math.max(0, historyIndex.value)
  }
  input.value = commandHistory.value[historyIndex.value]!
}

function handleCommandKey(event: KeyboardEvent) {
  if (composingCommand.value || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
  if (!commandHistory.value.length || event.key === 'ArrowDown' && historyIndex.value === null) return
  event.preventDefault()
  browseHistory(event.key === 'ArrowUp' ? -1 : 1)
}

function clearHistory() {
  if (!window.confirm('Clear command history? The current input and log will be kept.')) return
  commandHistory.value = []
  historyIndex.value = null
  historyDraft.value = ''
  commandElement.value?.focus()
}

function validatePositiveInput(event: Event) {
  const element = event.target
  if (!(element instanceof HTMLInputElement)) throw new Error('Numeric input is unavailable.')
  element.setCustomValidity(element.value !== '' && element.valueAsNumber === 0 ? 'Enter a value greater than zero.' : '')
}

function travel(engine: 'move' | 'impulse' | 'ram') {
  if (engine === 'ram' && !window.confirm('Ramming can destroy the ship. Proceed?')) return
  run(`${engine} ${course.value} ${distance.value}${confirmRisk.value ? ' yes' : ''}${raiseOnEntry.value ? ' raise' : ''}`)
  confirmRisk.value = false
  raiseOnEntry.value = false
}

function submitTravel(event: SubmitEvent) {
  const action = event.submitter?.getAttribute('value') ?? 'move'
  if (action !== 'move' && action !== 'impulse' && action !== 'ram') throw new Error('Unknown travel action.')
  travel(action)
}

function abandonShip() {
  if (!window.confirm('Abandoning ship may cost the crew and end the mission. Proceed?')) return
  run('abandon')
}

function terminateMission() {
  if (window.confirm('End this mission without destroying the ship?')) run('terminate yes')
}

function computerTravel() {
  run(`computer move ${targetQuadrantX.value},${targetQuadrantY.value}/${targetSectorX.value},${targetSectorY.value}${confirmRisk.value ? ' yes' : ''}${raiseOnEntry.value ? ' raise' : ''}`)
  confirmRisk.value = false
  raiseOnEntry.value = false
}

function targetCurrentPosition(mission: Game) {
  targetQuadrant(...mission.quadrant)
  targetSectorX.value = mission.sector[0]
  targetSectorY.value = mission.sector[1]
  sectorFocus.value = mission.sector[0] * 10 + mission.sector[1]
  targetNotice.value = `Navigation target set to current position: quadrant ${mission.quadrant.join(',')}, sector ${mission.sector.join(',')}.`
}

function targetQuadrant(x: number, y: number) {
  targetQuadrantX.value = x
  targetQuadrantY.value = y
  chartFocus.value = x * 8 + y
  helmNotice.value = ''
  targetNotice.value = `Target quadrant set to ${x},${y}; target sector unchanged.`
}

function targetLocalSector(mission: Game, x: number, y: number) {
  targetQuadrant(...mission.quadrant)
  targetSectorX.value = x
  targetSectorY.value = y
  sectorFocus.value = x * 10 + y
  targetNotice.value = `Navigation target set to quadrant ${mission.quadrant.join(',')}, sector ${x},${y}.`
}

function syncTargetFocus() {
  const qx = targetQuadrantX.value
  const qy = targetQuadrantY.value
  const sx = targetSectorX.value
  const sy = targetSectorY.value
  if (Number.isInteger(qx) && qx >= 0 && qx < 8 && Number.isInteger(qy) && qy >= 0 && qy < 8) {
    chartFocus.value = qx * 8 + qy
    if (game.value?.quadrant[0] === qx && game.value.quadrant[1] === qy &&
        Number.isInteger(sx) && sx >= 0 && sx < 10 && Number.isInteger(sy) && sy >= 0 && sy < 10) {
      sectorFocus.value = sx * 10 + sy
    }
  }
}

async function moveGridFocus(event: KeyboardEvent, x: number, y: number, grid: 'chart' | 'sector') {
  const size = grid === 'chart' ? 8 : 10
  const next = nextGridPosition(event, x, y, size)
  if (!next) return
  const focus = grid === 'chart' ? chartFocus : sectorFocus
  const element = grid === 'chart' ? chartElement : sectorElement
  event.preventDefault()
  focus.value = next[0] * size + next[1]
  await nextTick()
  element.value?.querySelectorAll<HTMLButtonElement>('button')[focus.value]?.focus()
}

function submitComputerCourse(event: SubmitEvent) {
  const action = event.submitter?.getAttribute('value') ?? 'course'
  if (action === 'move') computerTravel()
  else if (action === 'course') run(`computer course ${targetQuadrantX.value},${targetQuadrantY.value}/${targetSectorX.value},${targetSectorY.value}`)
  else if (action === 'helm') {
    const mission = game.value
    if (!mission) throw new Error('No mission is active.')
    if (mission.deviceRepairs.computer !== null && !mission.docked) {
      helmNotice.value = 'Computer is damaged; manual helm settings were not changed.'
      return
    }
    const result = calculateCourse(mission, [targetQuadrantX.value, targetQuadrantY.value], [targetSectorX.value, targetSectorY.value])
    if (result.distance === 0) {
      helmNotice.value = 'The target is the current position; manual helm settings were not changed.'
      return
    }
    course.value = result.course
    distance.value = result.distance
    distanceElement.value?.setCustomValidity('')
    helmNotice.value = `Manual helm set to course ${result.course}, distance ${result.distance.toFixed(3)} quadrants. The ship has not moved.`
  }
  else throw new Error('Unknown computer navigation action.')
}

function rest() {
  run(`rest ${restDuration.value}${confirmRest.value ? ' yes' : ''}${stopOnDistress.value ? ' stop' : ''}${raiseOnRest.value ? ' raise' : ''}`)
  confirmRest.value = false
  raiseOnRest.value = false
}

function visual() {
  run(`visual ${visualDirection.value}${raiseOnVisual.value ? ' raise' : ''}`)
  raiseOnVisual.value = false
}

function capture() {
  run(`capture${raiseOnCapture.value ? ' raise' : ''}`)
  raiseOnCapture.value = false
}

function torpedo(burst: boolean) {
  run(`torpedo ${torpedoCourse.value} ${burst ? torpedoSpread.value : 'no'}${raiseOnTorpedo.value ? ' raise' : ''}`)
  raiseOnTorpedo.value = false
}

function aimTorpedo(mission: Game, x: number, y: number) {
  torpedoCourse.value = calculateCourse(mission, mission.quadrant, [x, y]).course
  torpedoAimNotice.value = `Torpedo course set to ${torpedoCourse.value} degrees for Klingon at ${x},${y}.`
}

function aimPhaserBank(mission: Game, index: number, x: number, y: number) {
  const bank = manualBanks.value[index]
  if (!bank) throw new Error('Phaser bank is unavailable.')
  bank.course = calculateCourse(mission, mission.quadrant, [x, y]).course
  phaserAimNotice.value = `Bank ${index} course set to ${bank.course} degrees for Klingon at ${x},${y}.`
}

async function addManualBank() {
  manualBanks.value.push({ units: 250, course: 90, spread: 0 })
  await nextTick()
  manualPhaserForm.value?.querySelectorAll('fieldset')[manualBanks.value.length - 1]?.querySelector('input')?.focus()
}

async function removeManualBank(index: number) {
  manualBanks.value.splice(index, 1)
  phaserAimNotice.value = ''
  await nextTick()
  manualPhaserForm.value?.querySelectorAll('fieldset')[Math.min(index, manualBanks.value.length - 1)]?.querySelector('input')?.focus()
}

function destruct() {
  if (window.confirm('Start the self-destruct sequence? This ends the mission.')) run('destruct yes')
}
</script>

<template>
  <main>
    <header>
      <div>
        <p class="eyebrow">BSD TREK / WEB PORT</p>
        <h1>Starship command</h1>
        <p class="subhead">A browser interface for the classic space strategy game.</p>
      </div>
      <span class="badge">PORT IN PROGRESS</span>
    </header>

    <p class="notice">
      Port in progress: browser saves and seeded missions differ from the original,
      and some event and communication details remain incomplete.
    </p>

    <section class="setup panel" aria-labelledby="setup-title">
      <h2 id="setup-title">Mission setup</h2>
      <label>Length
        <select v-model="length">
          <option value="short">Short</option><option value="medium">Medium</option><option value="long">Long</option>
        </select>
      </label>
      <label>Skill
        <select v-model="skill">
          <option value="novice">Novice</option><option value="fair">Fair</option>
          <option value="good">Good</option><option value="expert">Expert</option>
          <option value="commodore">Commodore</option><option value="impossible">Impossible</option>
        </select>
      </label>
      <label>Mission seed (optional)
        <input v-model="missionSeed" type="text" inputmode="numeric" aria-describedby="seed-hint" @input="seedNotice = ''; setupNotice = ''" />
      </label>
      <button type="button" @click="generateSeed">Generate seed</button>
      <label class="risk-confirm"><input v-model="openingAttack" type="checkbox" /> Allow an opening Klingon attack</label>
      <button @click="start">{{ game ? 'New mission' : 'Start mission' }}</button>
      <button v-if="game && game.missionSeed !== null && game.seedOpeningAttack !== null" @click="replayMission">Replay this mission</button>
      <button v-if="game" @click="save">Save mission</button>
      <button @click="load">Load saved mission</button>
      <button @click="deleteSave">Delete saved mission</button>
      <button v-if="game" @click="exportMission">Export mission</button>
      <label>Import mission
        <input type="file" accept=".json,application/json" @change="importMission" />
      </label>
      <p v-if="storageNotice" role="status">{{ storageNotice }}</p>
      <p id="seed-hint" class="hint">Use the same seed, settings, and commands to replay a mission. Leave blank for a random mission.</p>
      <p v-if="seedNotice" role="status">{{ seedNotice }}</p>
      <p v-if="setupNotice" role="alert">{{ setupNotice }}</p>
    </section>

    <template v-if="game">
      <p v-if="game.won" class="notice" role="status">{{ `${victoryNotice(game)} Start a new mission to play again.` }}</p>
      <p v-if="game.lost" class="notice" role="status">Mission failed: {{ lossDescription(game.lost) }}. Start a new mission to play again.</p>
      <p v-if="game.terminated" class="notice" role="status">Mission terminated. Start a new mission to play again.</p>
      <p v-if="starbaseEquipment.length" class="notice" role="status">
        Starbase equipment available: {{ starbaseEquipment.join(', ') }}. Ship devices remain damaged.
      </p>
      <div class="dashboard">
        <section class="panel" aria-labelledby="scan-title">
          <div class="section-heading">
            <div><p class="eyebrow">QUADRANT {{ game.quadrant.join(',') }}</p><h2 id="scan-title">Short-range scan</h2></div>
            <span :class="['condition', condition(game).toLowerCase()]">{{ condition(game) }}</span>
          </div>
          <div v-if="game.deviceRepairs.shortScan === null || game.docked" class="map-scroll" role="region"
            aria-label="Sector map scroll area" :tabindex="missionEnded ? 0 : -1">
            <div ref="sectorElement" class="sector-grid" role="grid" aria-label="Sector map" aria-describedby="sector-target-hint">
              <div role="row" class="sector-row">
                <span role="columnheader" class="chart-heading" aria-label="Sector row"></span>
                <span v-for="(_, y) in game.sectors[0]" :key="y" role="columnheader" class="chart-heading">{{ y }}</span>
              </div>
              <div v-for="(row, x) in game.sectors" :key="x" role="row" class="sector-row">
                <span role="rowheader" class="chart-heading">{{ x }}</span>
                <span v-for="(cell, y) in row" :key="y" role="gridcell"
                  :aria-selected="targetQuadrantX === game.quadrant[0] && targetQuadrantY === game.quadrant[1] && targetSectorX === x && targetSectorY === y">
                  <button type="button" :class="['sector', { ship: cell === 'E', enemy: cell === 'K' }]"
                    :disabled="missionEnded" :tabindex="sectorFocus === x * 10 + y ? 0 : -1"
                    :aria-label="`Select sector ${x},${y}: ${cell === 'E' ? shipName(game) : labels[cell]}`"
                    :title="`${x},${y}: ${cell === 'E' ? shipName(game) : labels[cell]}`"
                    @focus="sectorFocus = x * 10 + y" @keydown="moveGridFocus($event, x, y, 'sector')"
                    @click="targetLocalSector(game, x, y)">{{ cell === 'E' ? shipSymbol(game) : cell === ' ' ? '○' : cell }}</button>
                </span>
              </div>
            </div>
          </div>
          <p v-else class="notice">Short-range scanners are damaged. Use a visual scan to inspect adjacent sectors.</p>
          <p v-if="(game.deviceRepairs.shortScan === null || game.docked) && localSystem">{{ localSystem }}</p>
          <p class="legend">{{ shipSymbol(game) }} {{ shipName(game) }} &nbsp; K Klingon &nbsp; # Starbase &nbsp; @ System &nbsp; * Star &nbsp; ○ Black hole &nbsp; . Empty sector</p>
          <p id="sector-target-hint" class="hint">
            {{ missionEnded ? 'Sector targeting is unavailable after the mission ends.' : 'Select a sector to target it in this quadrant. Use arrow keys, Home/End or Ctrl+Home/End to navigate; press Enter or Space to select.' }}
          </p>
          <fieldset class="mission-controls" :disabled="missionEnded">
            <form class="navigation-form" @submit.prevent="visual">
              <label>Visual scan direction
                <input v-model.number="visualDirection" type="number" min="0" max="360" step="1" required />
              </label>
              <label class="risk-confirm"><input v-model="raiseOnVisual" type="checkbox" /> Raise shields if the scan is interrupted</label>
              <button type="submit">Visual scan</button>
            </form>
          </fieldset>
          <p class="hint">Visual scans take 0.05 stardates and report three adjacent sectors.</p>
        </section>
        <section class="panel" aria-labelledby="status-title">
          <p class="eyebrow">{{ shipName(game) }}</p><h2 id="status-title">Ship status</h2>
          <dl>
            <div><dt>Stardate</dt><dd>{{ game.stardate.toFixed(2) }}</dd></div>
            <div><dt>Position</dt><dd>{{ game.quadrant.join(',') }} / {{ game.sector.join(',') }}</dd></div>
            <div><dt>Energy</dt><dd>{{ game.energy }} / {{ shipLimits(game).energy }}</dd></div>
            <div><dt>Shields</dt><dd>{{ game.deviceRepairs.shields !== null ? 'Damaged' : game.shieldsUp ? 'Up' : 'Down' }}, {{ game.shields }} / {{ shipLimits(game).shields }}</dd></div>
            <div><dt>Cloak</dt><dd>{{ game.ship === 'fairie' ? 'Unavailable' : `${game.cloaked ? 'Up' : 'Down'}${game.cloaked && !game.cloakReady ? ' (engaging)' : ''}${game.deviceRepairs.cloak !== null ? ' (damaged)' : ''}` }}</dd></div>
            <div><dt>Life support</dt><dd>{{ game.deviceRepairs.lifeSupport === null ? 'Active' : `Damaged / ${formatStardates(game.lifeSupportReserves)} stardates` }}</dd></div>
            <div><dt>Torpedoes</dt><dd>{{ game.torpedoes }} / {{ shipLimits(game).torpedoes }}</dd></div>
            <div><dt>Torpedo tubes</dt><dd>{{ game.torpedoRepairAt === null ? 'Operational' : 'Damaged' }}</dd></div>
            <div><dt>Warp engines</dt><dd>{{ game.warpRepairAt === null ? 'Operational' : 'Damaged' }}</dd></div>
            <div><dt>Navigation</dt><dd>{{ game.deviceRepairs.navigation !== null ? `Damaged${game.navigationUncalibrated ? ' / needs calibration' : ''}` : game.navigationUncalibrated ? 'Needs calibration' : 'Operational' }}</dd></div>
            <div><dt>Warp factor</dt><dd>{{ formatWarpFactor(game.warp) }}</dd></div>
            <div><dt>Klingons left</dt><dd>{{ game.klingons }}</dd></div>
            <div><dt>Initial Klingon power</dt><dd>{{ game.klingonPower }}</dd></div>
            <div><dt>Crew</dt><dd>{{ game.crew }} / {{ shipLimits(game).crew }}</dd></div>
            <div><dt>Casualties</dt><dd>{{ game.casualties }}</dd></div>
            <div><dt>Brig space</dt><dd>{{ game.brigSpace }} / {{ shipLimits(game).brig }}</dd></div>
            <div><dt>Captives delivered</dt><dd>{{ game.captivesDelivered }}</dd></div>
            <template v-if="game.ship === 'enterprise'">
              <div><dt>Exchange requires</dt><dd>{{ exchangeCaptivesRequired(game) }} delivered captives</dd></div>
              <div><dt>Shuttlecraft</dt><dd>{{ game.deviceRepairs.shuttle === null ? 'Operational' : 'Damaged' }}</dd></div>
              <div><dt>Transporter</dt><dd>{{ game.deviceRepairs.transporter === null ? 'Operational' : 'Damaged' }}</dd></div>
            </template>
            <div><dt>Time left</dt><dd>{{ formatStardates(game.timeLeft) }}</dd></div>
            <div><dt>Mission length</dt><dd>{{ game.length }}</dd></div>
            <div><dt>Mission skill</dt><dd>{{ game.skill }}</dd></div>
            <template v-if="game.randomState !== null">
              <div><dt>Mission seed</dt><dd>{{ game.missionSeed ?? 'Unavailable in this older save' }}</dd></div>
              <div><dt>Opening attack</dt><dd>{{ game.seedOpeningAttack === null ? 'Unknown in this older save' : game.seedOpeningAttack ? 'Enabled' : 'Disabled' }}</dd></div>
            </template>
          </dl>
          <div class="actions">
            <button :disabled="missionEnded" @click="run('srscan')">Short scan</button>
            <button :disabled="missionEnded" @click="run('lrscan')">Long scan</button>
            <button @click="run('status')">Status</button>
            <button @click="run('damages')">Damage report</button>
            <button :disabled="!missionEnded && game.deviceRepairs.computer !== null && !game.docked" @click="run('computer score')">Score</button>
            <button :disabled="missionEnded" @click="run('help')">Call starbase for help</button>
            <button :disabled="game.ship === 'fairie' || game.won || game.lost !== null || game.terminated" @click="abandonShip">Abandon ship</button>
            <button :disabled="game.won || game.lost !== null || game.terminated" @click="terminateMission">End mission</button>
            <button :disabled="missionEnded" @click="run(`shield ${game.shieldsUp ? 'down' : 'up'}`)">
              {{ game.shieldsUp ? 'Lower shields' : 'Raise shields' }}
            </button>
            <button :disabled="missionEnded || game.ship === 'fairie'" @click="run(`cloak ${game.cloaked ? 'down' : 'up'}`)">
              {{ game.cloaked ? 'Lower cloak' : 'Raise cloak' }}
            </button>
            <button :disabled="missionEnded" @click="run(game.docked ? 'undock' : 'dock')">
              {{ game.docked ? 'Undock' : 'Dock' }}
            </button>
          </div>
          <fieldset class="mission-controls" :disabled="missionEnded">
            <form class="navigation-form" @submit.prevent="rest">
              <label>Rest duration (stardates)
                <input v-model.number="restDuration" type="number" min="0" step="any" required @input="validatePositiveInput" />
              </label>
              <label class="risk-confirm"><input v-model="confirmRest" type="checkbox" /> Confirm time warning</label>
              <label class="risk-confirm"><input v-model="stopOnDistress" type="checkbox" /> Stop for new or newly received distress calls</label>
              <label class="risk-confirm"><input v-model="raiseOnRest" type="checkbox" /> Raise shields if pulled into battle</label>
              <button type="submit">Rest</button>
            </form>
          </fieldset>
          <p class="hint">Cloaking consumes energy over time and protects against attacks after time has passed. Energy and shields regenerate at lower skill levels.</p>
        </section>
      </div>

      <section class="panel chart" aria-labelledby="chart-title">
        <p class="eyebrow">ONBOARD COMPUTER</p>
        <h2 id="chart-title">Galaxy chart</h2>
        <p class="hint">Scans show Klingons, bases, and stars. ... unknown; .1. known base; /// supernova; $$$ current quadrant. Select a quadrant to set the navigation target.</p>
        <div v-if="game.deviceRepairs.computer === null || game.docked" class="map-scroll" role="region"
          aria-label="Galaxy chart scroll area" :tabindex="missionEnded ? 0 : -1">
          <div ref="chartElement" class="chart-grid" role="grid" aria-label="Galaxy chart" aria-describedby="chart-target-hint">
            <div role="row" class="sector-row">
              <span role="columnheader" class="chart-heading" aria-label="Quadrant row"></span>
              <span v-for="(_, y) in game.galaxy" :key="y" role="columnheader" class="chart-heading">{{ y }}</span>
            </div>
            <div v-for="(_, x) in game.galaxy" :key="x" role="row" class="sector-row">
              <span role="rowheader" class="chart-heading">{{ x }}</span>
              <span v-for="(_, y) in game.galaxy[x]" :key="y" role="gridcell"
                :aria-selected="targetQuadrantX === x && targetQuadrantY === y">
                <button type="button" class="chart-cell" :disabled="missionEnded" :tabindex="chartFocus === x * 8 + y ? 0 : -1"
                  :aria-label="`Select quadrant ${x},${y}: ${chartCellDescription(game, x, y)}`"
                  @focus="chartFocus = x * 8 + y" @keydown="moveGridFocus($event, x, y, 'chart')"
                  @click="targetQuadrant(x, y)">{{ chartCell(game, x, y) }}</button>
              </span>
            </div>
          </div>
        </div>
        <p v-else class="notice">Computer is damaged; the galaxy chart is unavailable.</p>
        <p id="chart-target-hint" class="hint">
          {{ missionEnded ? 'Quadrant targeting is unavailable after the mission ends.' : 'Use arrow keys, Home/End or Ctrl+Home/End to navigate; press Enter or Space to select a quadrant.' }}
        </p>
        <template v-if="game.deviceRepairs.computer === null || game.docked">
          <h3>Charted starbases in other quadrants</h3>
          <p class="hint">Nearest quadrants first, based on the chart; old reports can be out of date.</p>
          <ul v-if="chartBases.length">
            <li v-for="base in chartBases" :key="base.join(',')">
              Quadrant {{ base.join(',') }}
              <button type="button" :disabled="missionEnded" :aria-label="`Target charted starbase quadrant ${base.join(',')}`"
                @click="targetQuadrant(...base)">Set target</button>
            </li>
          </ul>
          <p v-else>No starbases are shown in other quadrants.</p>
        </template>
        <button :disabled="missionEnded" @click="run('computer chart')">Log chart</button>
      </section>

      <section class="panel" aria-labelledby="distress-title">
        <p class="eyebrow">ONBOARD COMPUTER</p>
        <h2 id="distress-title">Distress calls</h2>
        <p v-if="game.deviceRepairs.computer !== null && !game.docked" class="notice">Computer is damaged; distress calls are unavailable.</p>
        <template v-else>
          <ul v-if="distressCalls.length || systemCalls.length">
            <li v-for="attack in distressCalls" :key="attack.quadrant.join(',')">
              Starbase under attack in quadrant {{ attack.quadrant.join(',') }}
              <button type="button" :disabled="missionEnded"
                :aria-label="`Target starbase distress quadrant ${attack.quadrant.join(',')}`"
                @click="targetQuadrant(...attack.quadrant)">Set target</button>
            </li>
            <li v-for="call in systemCalls" :key="`system-${call.quadrant.join(',')}`">
              Starsystem {{ call.system }} in quadrant {{ call.quadrant.join(',') }} is distressed
              <button type="button" :disabled="missionEnded"
                :aria-label="`Target ${call.system} distress quadrant ${call.quadrant.join(',')}`"
                @click="targetQuadrant(...call.quadrant)">Set target</button>
            </li>
          </ul>
          <p v-else>No known distress calls are active.</p>
          <button :disabled="missionEnded" @click="run('computer distresslist')">Log distress calls</button>
        </template>
      </section>

      <section class="panel chart" aria-labelledby="score-title">
        <p class="eyebrow">ONBOARD COMPUTER</p>
        <h2 id="score-title">Mission score</h2>
        <pre v-if="scoreText">{{ scoreText }}</pre>
        <p v-else class="notice">Computer is damaged; the score report is unavailable.</p>
      </section>

      <section class="panel chart" aria-labelledby="damage-title">
        <p class="eyebrow">ENGINEERING</p>
        <h2 id="damage-title">Damage control</h2>
        <pre>{{ damageText }}</pre>
      </section>

      <section class="panel navigation" aria-labelledby="navigation-title">
        <p class="eyebrow">HELM CONTROL</p>
        <h2 id="navigation-title">Navigation</h2>
        <fieldset class="mission-controls" :disabled="missionEnded">
        <p class="hint">Course: 0° north, 90° east. Distance is in quadrants. Warp above 6 risks engine damage; above 9 it risks severe incidents.</p>
        <label class="risk-confirm"><input v-model="confirmRisk" type="checkbox" /> Confirm energy and time warnings</label>
        <label class="risk-confirm"><input v-model="raiseOnEntry" type="checkbox" /> Raise shields on hostile quadrant entry</label>
        <form class="navigation-form" @submit.prevent="run(`warp ${warpFactor}`)">
          <label>Warp factor
            <input v-model.number="warpFactor" type="number" min="1" max="10" step="any" required />
          </label>
          <button type="submit">Set warp</button>
        </form>
        <form class="navigation-form" @submit.prevent="submitTravel">
          <label>Course
            <input v-model.number="course" type="number" min="0" max="360" step="1" required @input="helmNotice = ''" />
          </label>
          <label>Distance
            <input ref="distanceElement" v-model.number="distance" type="number" min="0" max="15" step="any" required @input="validatePositiveInput($event); helmNotice = ''" />
          </label>
          <button type="submit" value="move">Warp travel</button>
          <button type="submit" value="impulse">Impulse</button>
          <button type="submit" value="ram">Ram</button>
          <button type="button" @click="run(`computer warpcost ${distance}`)">Estimate warp cost</button>
          <button type="button" @click="run(`computer impcost ${distance}`)">Estimate impulse cost</button>
        </form>
        <p class="feedback" role="status">{{ helmNotice }}</p>
        <form class="navigation-form" @submit.prevent="submitComputerCourse">
          <label>Target quadrant X
            <input v-model.number="targetQuadrantX" type="number" min="0" max="7" step="1" required @input="targetNotice = ''; helmNotice = ''" @change="syncTargetFocus" />
          </label>
          <label>Target quadrant Y
            <input v-model.number="targetQuadrantY" type="number" min="0" max="7" step="1" required @input="targetNotice = ''; helmNotice = ''" @change="syncTargetFocus" />
          </label>
          <label>Target sector X
            <input v-model.number="targetSectorX" type="number" min="0" max="9" step="1" required @input="targetNotice = ''; helmNotice = ''" @change="syncTargetFocus" />
          </label>
          <label>Target sector Y
            <input v-model.number="targetSectorY" type="number" min="0" max="9" step="1" required @input="targetNotice = ''; helmNotice = ''" @change="syncTargetFocus" />
          </label>
          <button type="button" @click="targetCurrentPosition(game)">Use current position</button>
          <button type="submit" value="course">Calculate course</button>
          <button type="submit" value="helm">Set manual helm</button>
          <button type="submit" value="move">Warp to target</button>
        </form>
        <p class="feedback" role="status">{{ targetNotice }}</p>
        </fieldset>
      </section>

      <section class="panel weapons" aria-labelledby="weapons-title">
        <p class="eyebrow">TACTICAL CONTROL</p>
        <h2 id="weapons-title">Weapons</h2>
        <fieldset class="mission-controls" :disabled="missionEnded">
        <p class="hint">Phasers require shields down. Automatic targeting requires the computer; manual fire does not. Weapons and surrender requests are unavailable while cloaked. Firing can trigger retaliation.</p>
        <div class="actions">
          <button @click="run('computer trajectory')">Klingon trajectories</button>
          <button @click="capture">Request surrender</button>
          <button @click="destruct">Self-destruct</button>
        </div>
        <label class="risk-confirm"><input v-model="raiseOnCapture" type="checkbox" /> Raise shields if the surrender request is interrupted</label>
        <form class="navigation-form" @submit.prevent="run(`computer pheff ${phaserRange}`)">
          <label>Phaser range (quadrants)
            <input v-model.number="phaserRange" type="number" min="0" step="any" required />
          </label>
          <button type="submit">Estimate phaser effectiveness</button>
        </form>
        <form class="navigation-form" @submit.prevent="run(`phasers automatic ${phaserUnits}`)">
          <label>Energy units
            <input v-model.number="phaserUnits" type="number" min="1" step="1" required />
          </label>
          <button type="submit" :disabled="game.deviceRepairs.computer !== null">Fire phasers</button>
        </form>
        <form ref="manualPhaserForm" class="manual-phasers" @submit.prevent="run(`phasers manual ${manualBanks.map(bank => `${bank.units} ${bank.course} ${bank.spread}`).join(' ')}`)">
          <p class="hint">Manual phasers: up to six banks; spread ranges from 0 to 1. At spread 0, course has no effect; a course does not guarantee which Klingon is hit.</p>
          <fieldset v-for="(bank, index) in manualBanks" :key="index" class="navigation-form manual-bank">
            <legend class="visually-hidden">Phaser bank {{ index }}</legend>
            <label>Bank {{ index }} units
              <input v-model.number="bank.units" type="number" min="1" step="1" required />
            </label>
            <label>Course
              <input v-model.number="bank.course" type="number" min="0" max="360" step="1" required :aria-label="`Bank ${index} course`" @input="phaserAimNotice = ''" />
            </label>
            <label>Spread
              <input v-model.number="bank.spread" type="number" min="0" max="1" step="any" required :aria-label="`Bank ${index} spread`" />
            </label>
            <button v-if="manualBanks.length > 1" type="button" @click="removeManualBank(index)">Remove bank {{ index }}</button>
            <div v-if="targetableKlingons.length" class="actions">
              <button v-for="enemy in targetableKlingons" :key="`${enemy.x},${enemy.y}`" type="button"
                @click="aimPhaserBank(game, index, enemy.x, enemy.y)">
                Aim bank {{ index }} at Klingon {{ enemy.x }},{{ enemy.y }} ({{ enemy.course }}°, {{ enemy.distance.toFixed(3) }} quadrants)
              </button>
            </div>
          </fieldset>
          <p class="feedback" role="status">{{ phaserAimNotice }}</p>
          <div class="actions">
            <button v-if="manualBanks.length < 6" type="button" @click="addManualBank">Add bank</button>
            <button type="submit">Fire manual phasers</button>
          </div>
        </form>
        <p class="hint torpedo-hint">Misfires can damage torpedo tubes. A supernova stops the burst before emergency escape.</p>
        <template v-if="targetableKlingons.length">
          <p class="hint">Set a torpedo course from a Klingon trajectory; shots can still deviate.</p>
          <div class="actions">
            <button v-for="enemy in targetableKlingons" :key="`${enemy.x},${enemy.y}`" type="button"
              @click="aimTorpedo(game, enemy.x, enemy.y)">
              Aim at Klingon {{ enemy.x }},{{ enemy.y }} ({{ enemy.course }}°, {{ enemy.distance.toFixed(3) }} quadrants)
            </button>
          </div>
        </template>
        <p class="feedback" role="status">{{ torpedoAimNotice }}</p>
        <label class="risk-confirm"><input v-model="raiseOnTorpedo" type="checkbox" /> Raise shields during a torpedo-triggered emergency escape</label>
        <form class="navigation-form" @submit.prevent="torpedo(false)">
          <label>Torpedo course
            <input v-model.number="torpedoCourse" type="number" min="0" max="360" step="1" required @input="torpedoAimNotice = ''" />
          </label>
          <button type="submit">Fire torpedo</button>
        </form>
        <form class="navigation-form" @submit.prevent="torpedo(true)">
          <label>Burst course
            <input v-model.number="torpedoCourse" type="number" min="0" max="360" step="1" required @input="torpedoAimNotice = ''" />
          </label>
          <label>Burst angle
            <input v-model.number="torpedoSpread" type="number" min="1" max="15" step="1" required />
          </label>
          <button type="submit">Fire torpedo burst</button>
        </form>
        </fieldset>
      </section>

      <section class="panel console" aria-labelledby="console-title">
        <div class="section-heading"><div><p class="eyebrow">BRIDGE COMMUNICATIONS</p><h2 id="console-title">Command log</h2></div><span class="hint">Enter ? for commands; use up/down arrows for history</span></div>
        <div ref="logElement" class="log" role="log" aria-label="Command log" aria-live="polite" tabindex="0" @scroll="updateLogFollow"><pre v-for="(entry, index) in log" :key="index">{{ entry }}</pre></div>
        <div class="actions">
          <button v-if="!followLog" type="button" @click="showLatestLog">Jump to latest</button>
          <button type="button" @click="exportLog">Export command log</button>
          <button type="button" :disabled="!log.length" @click="clearLog">Clear command log</button>
        </div>
        <p v-if="logNotice" role="status">{{ logNotice }}</p>
        <form @submit.prevent="submitCommand">
          <label for="command" class="visually-hidden">Trek command</label>
          <input id="command" ref="commandElement" v-model="input" autocomplete="off" placeholder="Enter a Trek command" @keydown="handleCommandKey" @compositionstart="composingCommand = true" @compositionend="composingCommand = false" />
          <button type="submit">Send</button>
          <button type="button" :disabled="!commandHistory.length" @click="clearHistory">Clear history</button>
        </form>
      </section>
    </template>
  </main>
</template>
