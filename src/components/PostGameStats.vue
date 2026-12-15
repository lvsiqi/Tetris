<template>
  <section class="postgame" aria-label="本局数据">
    <header class="pg-head">
      <span class="pg-kicker">Post Game</span>
      <span class="pg-title">本局数据</span>
    </header>

    <div class="pg-grid">
      <div class="pg-cell">
        <span>PPS</span>
        <b>{{ pps }}</b>
      </div>
      <div class="pg-cell">
        <span>Max Combo</span>
        <b>×{{ stats.maxCombo }}</b>
      </div>
      <div class="pg-cell">
        <span>T-Spin</span>
        <b>{{ stats.tSpins }}</b>
        <em v-if="stats.miniTSpins">mini ×{{ stats.miniTSpins }}</em>
      </div>
      <div class="pg-cell">
        <span>Pieces</span>
        <b>{{ stats.pieces }}</b>
      </div>
    </div>

    <div class="pg-bars">
      <div class="pg-bars-head">
        <span>Line Clears</span>
        <span>消行分布</span>
      </div>

      <div v-if="hasAnyClear" class="pg-bar-list">
        <div v-for="bar in bars" :key="bar.key" class="pg-bar-row">
          <span class="pg-bar-label">{{ bar.label }}</span>
          <div class="pg-bar">
            <i
              :style="{
                width: barWidth(bar.count),
                background: bar.color,
                boxShadow: `0 0 8px ${bar.color}`
              }"
            ></i>
          </div>
          <b>{{ bar.count }}</b>
        </div>
      </div>
      <div v-else class="pg-empty">本局无消行</div>
    </div>

    <div v-if="stats.perfectClears" class="pg-pc">
      PERFECT CLEAR <span>×{{ stats.perfectClears }}</span>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  stats: {
    type: Object,
    required: true
  },
  timer: {
    type: Number,
    default: 0
  }
})

const pps = computed(() => {
  const pieces = props.stats?.pieces || 0
  const seconds = (props.timer || 0) / 1000
  if (!seconds) return '0.00'
  return (pieces / seconds).toFixed(2)
})

const bars = computed(() => {
  const dist = props.stats?.clearDistribution || [0, 0, 0, 0, 0]
  return [
    { key: 'single', label: 'SINGLE', count: dist[1] || 0, color: '#4ecca3' },
    { key: 'double', label: 'DOUBLE', count: dist[2] || 0, color: '#35a7ff' },
    { key: 'triple', label: 'TRIPLE', count: dist[3] || 0, color: '#b57cff' },
    { key: 'tetris', label: 'TETRIS', count: dist[4] || 0, color: '#ffb547' }
  ]
})

const maxCount = computed(() => Math.max(1, ...bars.value.map((b) => b.count)))
const hasAnyClear = computed(() => bars.value.some((b) => b.count > 0))

const barWidth = (count) => `${Math.round((count / maxCount.value) * 100)}%`
</script>

<style scoped>
.postgame {
  position: relative;
  margin: 10px 0 2px;
  padding: 13px;
  border: 1px solid var(--line-1);
  border-radius: 14px;
  background:
    linear-gradient(90deg, rgba(255, 255, 255, 0.022) 1px, transparent 1px),
    linear-gradient(rgba(255, 255, 255, 0.022) 1px, transparent 1px),
    linear-gradient(180deg, rgba(255, 255, 255, 0.035), rgba(255, 255, 255, 0.012));
  background-size: 14px 14px, 14px 14px, 100% 100%;
  overflow: hidden;
}

.postgame::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 18px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(53, 226, 255, 0.5), transparent);
}

.pg-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.pg-kicker {
  font-family: var(--font-num);
  font-size: 9px;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--brand);
}

.pg-title {
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--text-3);
}

.pg-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}

.pg-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.06);
  background: rgba(0, 0, 0, 0.25);
}

.pg-cell span {
  font-family: var(--font-num);
  font-size: 8px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-3);
}

.pg-cell b {
  font-family: var(--font-num);
  font-size: 17px;
  font-weight: 700;
  line-height: 1.05;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}

.pg-cell:first-child b {
  color: var(--brand);
  text-shadow: 0 0 12px rgba(53, 226, 255, 0.35);
}

.pg-cell em {
  font-family: var(--font-num);
  font-size: 8px;
  font-style: normal;
  color: var(--text-3);
}

.pg-bars {
  margin-top: 11px;
}

.pg-bars-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 6px;
  font-family: var(--font-num);
  font-size: 8px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--text-3);
}

.pg-bar-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pg-bar-row {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 22px;
  align-items: center;
  gap: 8px;
}

.pg-bar-label {
  font-family: var(--font-num);
  font-size: 8px;
  letter-spacing: 0.08em;
  color: var(--text-3);
}

.pg-bar {
  height: 5px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.06);
  overflow: hidden;
}

.pg-bar i {
  display: block;
  height: 100%;
  border-radius: inherit;
  transition: width 0.5s var(--ease-out);
}

.pg-bar-row b {
  font-family: var(--font-num);
  font-size: 9px;
  font-weight: 600;
  color: var(--text-2);
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.pg-empty {
  padding: 4px 0 2px;
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--text-3);
}

.pg-pc {
  margin-top: 10px;
  padding: 6px 9px;
  border-radius: 7px;
  border: 1px solid rgba(255, 181, 71, 0.25);
  background: rgba(255, 181, 71, 0.08);
  font-family: var(--font-num);
  font-size: 9px;
  letter-spacing: 0.16em;
  color: var(--warn);
}

.pg-pc span {
  color: var(--text-1);
}
</style>
