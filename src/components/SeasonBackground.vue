<template>
  <div class="season-background desktop-only" :class="currentSeason">
    <!-- 背景渐变层 -->
    <div class="season-bg-layer" :style="bgStyle"></div>

    <!-- 粒子画布 -->
    <canvas ref="particleCanvas" class="particle-canvas"></canvas>

    <!-- 暗角遮罩 -->
    <div class="season-overlay"></div>

    <!-- 季节标题 -->
    <Transition name="season-fade">
      <div class="season-title" :key="currentSeason">
        <span class="season-char">{{ seasonConfig[currentSeason].title }}</span>
        <span class="season-poem">{{ seasonConfig[currentSeason].poem }}</span>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { EFFECT_TUNING } from '../game/config/effectsConfig'
import { prefersReducedMotion } from '../game/utils/motion'

// 季节配置
const seasonConfig = {
  spring: {
    title: '春',
    poem: '夜来风雨声 花落知多少',
    bg: 'linear-gradient(180deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
    particleCount: 120,
    type: 'spring',
    wind: 0.3
  },
  summer: {
    title: '夏',
    poem: '轻罗小扇扑流萤',
    bg: 'linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)',
    particleCount: 50,
    type: 'summer',
    wind: 0
  },
  autumn: {
    title: '秋',
    poem: '星垂平野阔 月涌大江流',
    bg: 'linear-gradient(180deg, #0d1b2a 0%, #1b263b 50%, #415a77 100%)',
    particleCount: 100,
    type: 'autumn',
    wind: 0
  },
  winter: {
    title: '冬',
    poem: '柴门闻犬吠 风雪夜归人',
    bg: 'linear-gradient(135deg, #232526 0%, #414345 100%)',
    particleCount: 150,
    type: 'winter',
    wind: 0.2
  }
}

const seasons = ['spring', 'summer', 'autumn', 'winter']
const currentSeason = ref('spring')
const particleCanvas = ref(null)

let ctx = null
let particles = []
let animationId = null
let autoSwitchTimer = null
let width = 0
let height = 0
let dpr = 1
let isAnimating = false
let reducedMotion = false
let reducedMotionQuery = null
let reducedMotionHandler = null
let visibilityHandler = null

// 计算背景样式
const bgStyle = computed(() => ({
  background: seasonConfig[currentSeason.value].bg
}))

// 粒子类
class Particle {
  constructor(season) {
    this.season = season
    this.init()
  }

  init() {
    const config = seasonConfig[this.season]

    this.x = Math.random() * width
    this.y = this.season === 'summer' || this.season === 'autumn'
      ? Math.random() * height
      : Math.random() * height - height

    this.vy = Math.random() * 2 + 1
    this.vx = (Math.random() - 0.5) * 2
    this.size = Math.random() * 5 + 3
    this.alpha = Math.random() * 0.5 + 0.3
    this.angle = Math.random() * 360
    this.spin = Math.random() * 2 - 1

    if (config.type === 'winter') {
      this.size = Math.random() * 3 + 1
      this.vy = Math.random() * 3 + 1
    } else if (config.type === 'summer') {
      this.size = Math.random() * 2 + 1
      this.vy = (Math.random() - 0.5) * 0.5
      this.vx = (Math.random() - 0.5) * 0.5
    } else if (config.type === 'spring') {
      // 春雨 - 细长的雨滴，快速下落
      this.size = Math.random() * 1.5 + 0.5
      this.length = Math.random() * 15 + 10
      this.vy = Math.random() * 8 + 12
      this.vx = config.wind
      this.alpha = Math.random() * 0.3 + 0.2
    } else if (config.type === 'autumn') {
      // 繁星 - 静止闪烁
      this.size = Math.random() * 2 + 0.5
      this.vy = 0
      this.vx = 0
      this.alpha = Math.random() * 0.8 + 0.2
      this.twinkleSpeed = Math.random() * 0.02 + 0.01
      this.twinklePhase = Math.random() * Math.PI * 2
    }
  }

  update() {
    const config = seasonConfig[this.season]

    if (config.type === 'summer') {
      this.x += this.vx
      this.y += this.vy
      this.alpha += (Math.random() - 0.5) * 0.05
      this.alpha = Math.max(0, Math.min(1, this.alpha))

      if (this.x < 0 || this.x > width) this.vx *= -1
      if (this.y < 0 || this.y > height) this.vy *= -1
    } else if (config.type === 'autumn') {
      // 星星闪烁
      this.twinklePhase += this.twinkleSpeed
      this.alpha = 0.3 + Math.sin(this.twinklePhase) * 0.5
    } else if (config.type === 'spring') {
      // 雨滴快速下落
      this.y += this.vy
      this.x += this.vx

      if (this.y > height) {
        this.y = -20
        this.x = Math.random() * width
      }
    } else if (config.type === 'winter'){
      this.y += this.vy
      this.x += this.vx + Math.sin(this.y * 0.01) * config.wind
      this.angle += this.spin

      if (this.y > height) {
        this.y = -20
        this.x = Math.random() * width
      }
      if (this.x > width + 20) this.x = -20
      if (this.x < -20) this.x = width + 20
    }
  }

  draw(ctx) {
    const config = seasonConfig[this.season]
    ctx.save()
    ctx.translate(this.x, this.y)
    ctx.rotate(this.angle * Math.PI / 180)

    if (config.type === 'summer') {
      // 夏天的萤火虫 firefly
      ctx.fillStyle = `rgba(255, 255, 180, ${this.alpha})`
      ctx.shadowBlur = 10
      ctx.shadowColor = 'rgba(255, 255, 0, 0.5)'
      ctx.beginPath()
      ctx.arc(0, 0, this.size, 0, Math.PI * 2)
      ctx.fill()
    } else if (config.type === 'winter') {
      // 雪花
      ctx.fillStyle = `rgba(255, 255, 255, ${this.alpha})`
      ctx.shadowBlur = 5
      ctx.shadowColor = 'white'
      ctx.beginPath()
      ctx.arc(0, 0, this.size, 0, Math.PI * 2)
      ctx.fill()
    } else if (config.type === 'spring') {
      // 春雨 - 细长雨丝
      ctx.strokeStyle = `rgba(174, 194, 224, ${this.alpha})`
      ctx.lineWidth = this.size
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(this.vx * 2, this.length)
      ctx.stroke()
    } else if (config.type === 'autumn') {
      // 繁星 - 带光晕的星点
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.size * 3)
      gradient.addColorStop(0, `rgba(255, 255, 255, ${this.alpha})`)
      gradient.addColorStop(0.3, `rgba(200, 220, 255, ${this.alpha * 0.5})`)
      gradient.addColorStop(1, 'rgba(100, 150, 255, 0)')
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.arc(0, 0, this.size * 3, 0, Math.PI * 2)
      ctx.fill()
      // 星点核心
      ctx.fillStyle = `rgba(255, 255, 255, ${this.alpha})`
      ctx.beginPath()
      ctx.arc(0, 0, this.size * 0.5, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.restore()
  }
}

// 初始化粒子
function initParticles() {
  const config = seasonConfig[currentSeason.value]
  particles = []
  const count = reducedMotion ? 0 : config.particleCount
  for (let i = 0; i < count; i++) {
    particles.push(new Particle(currentSeason.value))
  }
}

// 动画循环
function animate() {
  if (!ctx || reducedMotion || document.hidden) {
    isAnimating = false
    return
  }

  if (currentSeason.value === 'summer') {
    // 夏夜萤火虫拖尾
    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'
    ctx.fillRect(0, 0, width, height)
  } else if (currentSeason.value === 'autumn') {
    // 秋夜繁星 - 轻微拖尾让闪烁更柔和
    ctx.fillStyle = 'rgba(13, 27, 42, 0.15)'
    ctx.fillRect(0, 0, width, height)
  } else {
    ctx.clearRect(0, 0, width, height)
  }

  particles.forEach(p => {
    p.update()
    p.draw(ctx)
  })

  animationId = requestAnimationFrame(animate)
}

function startAnimation() {
  if (!ctx || reducedMotion || document.hidden || isAnimating) return
  isAnimating = true
  animate()
}

function stopAnimation() {
  if (animationId) cancelAnimationFrame(animationId)
  animationId = null
  isAnimating = false
}

// 切换季节
function switchSeason() {
  const currentIndex = seasons.indexOf(currentSeason.value)
  const nextIndex = (currentIndex + 1) % seasons.length
  currentSeason.value = seasons[nextIndex]
}

// 监听季节变化，重新初始化粒子
watch(currentSeason, () => {
  initParticles()
  if (reducedMotion) {
    ctx?.clearRect(0, 0, width, height)
    return
  }
  startAnimation()
})

// 调整画布大小
function resize() {
  if (!particleCanvas.value) return
  width = window.innerWidth
  height = window.innerHeight
  dpr = Math.min(window.devicePixelRatio || 1, EFFECT_TUNING.season.maxDpr)
  particleCanvas.value.width = Math.round(width * dpr)
  particleCanvas.value.height = Math.round(height * dpr)
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
}

onMounted(() => {
  if (!particleCanvas.value) return

  ctx = particleCanvas.value.getContext('2d')
  reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  reducedMotion = reducedMotionQuery ? reducedMotionQuery.matches : prefersReducedMotion()
  resize()
  initParticles()
  startAnimation()

  // 15 秒自动切换
  autoSwitchTimer = setInterval(switchSeason, EFFECT_TUNING.season.autoSwitchMs)

  window.addEventListener('resize', resize)

  visibilityHandler = () => {
    if (document.hidden) {
      stopAnimation()
    } else {
      startAnimation()
    }
  }
  document.addEventListener('visibilitychange', visibilityHandler)

  reducedMotionHandler = (event) => {
    reducedMotion = event.matches
    initParticles()
    if (reducedMotion) {
      stopAnimation()
      ctx?.clearRect(0, 0, width, height)
    } else {
      startAnimation()
    }
  }
  reducedMotionQuery?.addEventListener?.('change', reducedMotionHandler)
})

onUnmounted(() => {
  stopAnimation()
  if (autoSwitchTimer) clearInterval(autoSwitchTimer)
  window.removeEventListener('resize', resize)
  if (visibilityHandler) {
    document.removeEventListener('visibilitychange', visibilityHandler)
  }
  if (reducedMotionHandler) {
    reducedMotionQuery?.removeEventListener?.('change', reducedMotionHandler)
  }
})
</script>

<style scoped>
.season-background {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: -10;
  overflow: hidden;
}

/* 背景渐变层 */
.season-bg-layer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  transition: background 4s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 0;
}

/* 粒子画布 */
.particle-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
}

/* 暗角遮罩 */
.season-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: radial-gradient(circle at center, transparent 30%, rgba(0, 0, 0, 0.4) 100%);
  pointer-events: none;
  z-index: 2;
}

/* 季节标题 - 竖排在左侧 */
.season-title {
  position: absolute;
  left: 30px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 3;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.season-char {
  font-size: 2.2rem;
  font-weight: 300;
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 2px 20px rgba(0, 0, 0, 0.5);
  font-family: 'Noto Serif SC', 'STSong', 'SimSun', serif;
  margin-bottom: 20px;
}

.season-poem {
  writing-mode: vertical-rl;
  text-orientation: mixed;
  font-size: 1rem;
  color: rgba(255, 255, 255, 0.6);
  letter-spacing: 6px;
  line-height: 1.8;
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.5);
  font-family: 'Noto Serif SC', 'STSong', 'SimSun', serif;
}

/* 淡入淡出动画 - 更柔和 */
.season-fade-enter-active {
  transition: opacity 2s ease-out;
}

.season-fade-leave-active {
  transition: opacity 1.5s ease-in;
}

.season-fade-enter-from,
.season-fade-leave-to {
  opacity: 0;
}

/* 移动端隐藏 */
@media (max-width: 768px) {
  .season-background {
    display: none !important;
  }
}
</style>
