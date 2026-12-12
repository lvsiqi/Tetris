<template>
  <canvas ref="canvas" class="theme-thumb-canvas" aria-hidden="true"></canvas>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { loadThemeStrategy } from '../game/themes/registry'
import { COLORS } from '../game/config/constants'

const props = defineProps({
  theme: {
    type: String,
    default: 'classic'
  }
})

const canvas = ref(null)
const PATTERN = [
  [1, 0, 0, 2],
  [1, 3, 4, 2],
  [5, 3, 4, 6],
  [5, 7, 7, 6]
]

async function render() {
  const el = canvas.value
  if (!el) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const size = 88
  if (el.width !== size * dpr) {
    el.width = size * dpr
    el.height = size * dpr
  }
  const ctx = el.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, size, size)

  // 底板
  ctx.fillStyle = '#07080f'
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)'
  ctx.lineWidth = 1
  for (let i = 0; i <= 4; i++) {
    const p = 4 + i * 20
    ctx.beginPath(); ctx.moveTo(p, 4); ctx.lineTo(p, 84); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(4, p); ctx.lineTo(84, p); ctx.stroke()
  }

  try {
    const strategy = await loadThemeStrategy(props.theme)
    if (strategy?.draw) {
      strategy.draw(ctx, PATTERN, { x: 0, y: 0 }, 20, null)
      return
    }
  } catch (e) {
    // 单个主题加载失败时使用色块兜底
  }

  PATTERN.forEach((row, y) => {
    row.forEach((value, x) => {
      if (!value) return
      ctx.fillStyle = COLORS[value] || '#888'
      ctx.fillRect(4 + x * 20 + 1, 4 + y * 20 + 1, 18, 18)
    })
  })
}

onMounted(render)
watch(() => props.theme, render)
</script>

<style scoped>
.theme-thumb-canvas {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  background: #07080f;
}
</style>
