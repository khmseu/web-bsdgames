<script setup lang="ts">
import { ref, watch } from 'vue'
import { command, condition, newGame, shortScan } from './game'
import type { Game, Length, Sector, Skill } from './game'

const length = ref<Length>('short')
const skill = ref<Skill>('novice')
const game = ref<Game | null>(null)
const input = ref('')
const log = ref<string[]>([])
const logElement = ref<HTMLElement | null>(null)
const labels: Record<Sector, string> = {
  '.': 'Empty sector', E: 'Enterprise', K: 'Klingon', '#': 'Starbase',
  '@': 'Inhabited system', '*': 'Star', ' ': 'Black hole',
}
watch(log, () => {
  if (logElement.value) logElement.value.scrollTop = logElement.value.scrollHeight
}, { deep: true, flush: 'post' })

function start() {
  game.value = newGame(length.value, skill.value)
  log.value = [`Mission initialized. ${game.value.klingons} Klingons remain.`, shortScan(game.value)]
}

function run(value: string) {
  if (!game.value) return
  log.value.push(`> ${value}`, command(game.value, value))
  input.value = ''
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
      Early implementation: mission setup and sensor reports only. Movement, combat,
      enemy attacks, events, and victory or defeat are not yet implemented.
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
      <button @click="start">{{ game ? 'New mission' : 'Start mission' }}</button>
    </section>

    <template v-if="game">
      <div class="dashboard">
        <section class="panel" aria-labelledby="scan-title">
          <div class="section-heading">
            <div><p class="eyebrow">QUADRANT {{ game.quadrant.join(',') }}</p><h2 id="scan-title">Short-range scan</h2></div>
            <span :class="['condition', condition(game).toLowerCase()]">{{ condition(game) }}</span>
          </div>
          <div class="sector-grid" role="grid" aria-label="Sector map">
            <div v-for="(row, x) in game.sectors" :key="x" role="row" class="sector-row">
              <span v-for="(cell, y) in row" :key="y" role="gridcell" :class="['sector', { ship: cell === 'E', enemy: cell === 'K' }]" :aria-label="`${x},${y}: ${labels[cell]}`" :title="`${x},${y}: ${labels[cell]}`">{{ cell === ' ' ? '○' : cell }}</span>
            </div>
          </div>
          <p class="legend">E Enterprise &nbsp; K Klingon &nbsp; # Starbase &nbsp; @ System &nbsp; * Star &nbsp; ○ Black hole</p>
        </section>
        <section class="panel" aria-labelledby="status-title">
          <p class="eyebrow">USS ENTERPRISE</p><h2 id="status-title">Ship status</h2>
          <dl>
            <div><dt>Stardate</dt><dd>{{ game.stardate.toFixed(2) }}</dd></div>
            <div><dt>Position</dt><dd>{{ game.quadrant.join(',') }} / {{ game.sector.join(',') }}</dd></div>
            <div><dt>Energy</dt><dd>{{ game.energy }}</dd></div>
            <div><dt>Shields</dt><dd>{{ game.shieldsUp ? 'Up' : 'Down' }} / {{ game.shields }}</dd></div>
            <div><dt>Torpedoes</dt><dd>{{ game.torpedoes }}</dd></div>
            <div><dt>Warp factor</dt><dd>{{ game.warp.toFixed(1) }}</dd></div>
            <div><dt>Klingons left</dt><dd>{{ game.klingons }}</dd></div>
            <div><dt>Time left</dt><dd>{{ game.timeLeft.toFixed(2) }}</dd></div>
          </dl>
          <div class="actions">
            <button @click="run('srscan')">Short scan</button>
            <button @click="run('lrscan')">Long scan</button>
            <button @click="run('status')">Status</button>
          </div>
        </section>
      </div>

      <section class="panel console" aria-labelledby="console-title">
        <div class="section-heading"><div><p class="eyebrow">BRIDGE COMMUNICATIONS</p><h2 id="console-title">Command log</h2></div><span class="hint">Enter ? for commands</span></div>
        <div ref="logElement" class="log" role="log" aria-live="polite"><pre v-for="(entry, index) in log" :key="index">{{ entry }}</pre></div>
        <form @submit.prevent="run(input)">
          <label for="command" class="visually-hidden">Trek command</label>
          <input id="command" v-model="input" autocomplete="off" placeholder="Enter a Trek command" />
          <button type="submit">Send</button>
        </form>
      </section>
    </template>
  </main>
</template>
