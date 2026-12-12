<template>
  <div v-if="visible" class="modal">
    <div class="modal-content">
      <span class="close-btn" @click="$emit('cancel')">×</span>

      <!-- Multiplayer Result (with styled text) -->
      <div v-if="isMultiplayer && result" class="multiplayer-result-container">
        <p class="multiplayer-result" :class="result">
          {{ result === 'win' ? '恭喜你赢了！' : '很遗憾你输了' }}
        </p>
      </div>

      <!-- Single Player Title -->
      <h2 v-else :class="{ 'win-title': mode === 'SPRINT' && title === '挑战成功！', 'lose-title': mode === 'SPRINT' && title === '挑战失败' }">
        {{ title }}
      </h2>

      <!-- Score (Always Show in Classic) -->
      <div v-if="mode !== 'SPRINT'" class="score-container">
        <p class="label">最终得分</p>
        <p id="final-score-display">{{ score }}</p>
      </div>
      
      <!-- Sprint Stats (仅40行竞速模式显示) -->
      <div v-if="mode === 'SPRINT'" class="sprint-stats-container" :class="{ 'sprint-win': title === '挑战成功！' }">
        <div class="stat-item">
          <span class="stat-label">消除行数</span>
          <span class="stat-value">{{ lines }} <small>/ 40</small></span>
        </div>
        <div class="stat-item">
          <span class="stat-label">完成用时</span>
          <span class="stat-value">{{ formatTime(timer) }}</span>
        </div>
        
        <!-- 进度条 -->
        <div v-if="mode === 'SPRINT'" class="progress-bar-wrap">
          <div class="progress-bar-fill" :style="{ width: Math.min((lines / 40) * 100, 100) + '%' }"></div>
        </div>
      </div>

      <!-- 赛后面板：PPS / 连击 / T-Spin / 消行分布 -->
      <PostGameStats v-if="stats" :stats="stats" :timer="timer" />

      <div v-if="showForm && !isMultiplayer" id="high-score-form">
        <p class="highlight">恭喜！你进入了排行榜！</p>
        <div class="form-group">
          <label for="player-name">你的名字 (10汉字/20字符):</label>
          <input
            :value="playerName"
            @input="$emit('update:playerName', $event.target.value)"
            type="text"
            placeholder="输入名字"
            maxlength="20"
          >
        </div>
        <div class="form-group">
          <label for="player-msg">留下一句话:</label>
          <input
            :value="playerMsg"
            @input="$emit('update:playerMsg', $event.target.value)"
            type="text"
            placeholder="例如：无敌是多么寂寞"
          >
        </div>
      </div>

      <div class="modal-buttons">
        <button
          v-if="showSubmitBtn"
          @click="$emit('submit')"
          :disabled="isSubmitting"
        >
          {{ submitBtnText }}
        </button>
        <button
          v-if="stats && !isMultiplayer"
          class="share-result-btn"
          type="button"
          @click="shareResult"
        >
          保存战绩图
        </button>
        <button
          v-if="showRestartBtn"
          @click="$emit('restart')"
        >
          重新开始
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import PostGameStats from './PostGameStats.vue'

const props = defineProps({
  visible: Boolean,
  title: String,
  score: Number,
  lines: {
    type: Number,
    default: 0
  },
  timer: {
    type: Number,
    default: 0
  },
  showForm: Boolean,
  showSubmitBtn: Boolean,
  showRestartBtn: Boolean,
  isSubmitting: Boolean,
  submitBtnText: String,
  playerName: String,
  playerMsg: String,
  isMultiplayer: Boolean,
  result: String, // 'win' | 'lose'
  stats: {
    type: Object,
    default: null
  },
  mode: {
    type: String,
    default: 'CLASSIC'
  }
})

const buildShareCard = () => {
  const W = 1080
  const H = 1350
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const brand = '#35e2ff'
  const text = '#f3f5fb'
  const muted = '#6a7186'
  const gold = '#ffcf5c'
  const pad = 82
  const classic = props.mode !== 'SPRINT'
  const stats = props.stats || {}

  // 背景
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#101426')
  bg.addColorStop(0.55, '#07080f')
  bg.addColorStop(1, '#04050a')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // 网格
  ctx.strokeStyle = 'rgba(255,255,255,0.035)'
  ctx.lineWidth = 1
  for (let x = 0; x <= W; x += 54) {
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke()
  }
  for (let y = 0; y <= H; y += 54) {
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke()
  }

  // 顶部品牌
  ctx.fillStyle = brand
  ctx.font = '600 22px "SF Mono", ui-monospace, monospace'
  ctx.fillText('TETRIS ARENA', pad, 92)
  ctx.fillStyle = muted
  ctx.font = '500 17px "SF Mono", ui-monospace, monospace'
  ctx.fillText('POST GAME / LOCAL RUN', pad, 124)

  ctx.fillStyle = text
  ctx.font = '700 56px "SF Pro Display", "PingFang SC", sans-serif'
  ctx.fillText(classic ? 'CLASSIC RUN' : 'SPRINT RUN', pad, 218)

  // 主线
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.beginPath(); ctx.moveTo(pad, 258); ctx.lineTo(W - pad, 258); ctx.stroke()
  ctx.strokeStyle = brand
  ctx.globalAlpha = 0.5
  ctx.beginPath(); ctx.moveTo(pad, 258); ctx.lineTo(pad + 180, 258); ctx.stroke()
  ctx.globalAlpha = 1

  // 主数据
  ctx.fillStyle = muted
  ctx.font = '500 18px "SF Mono", ui-monospace, monospace'
  ctx.fillText(classic ? 'FINAL SCORE' : 'FINAL TIME', pad, 322)
  ctx.fillStyle = text
  ctx.font = '700 108px "SF Mono", ui-monospace, monospace'
  const mainValue = classic ? Number(props.score || 0).toLocaleString('en-US') : formatTime(props.timer || 0)
  ctx.fillText(mainValue, pad, 430)

  ctx.fillStyle = muted
  ctx.font = '500 18px "SF Mono", ui-monospace, monospace'
  ctx.fillText(
    classic
      ? `${props.lines || 0} LINES`
      : `${props.lines || 0} / 40 LINES`,
    pad,
    472
  )

  // 数据格
  const pps = props.timer > 0 ? ((stats.pieces || 0) / (props.timer / 1000)).toFixed(2) : '0.00'
  const cells = [
    ['PPS', pps],
    ['MAX COMBO', `×${stats.maxCombo || 0}`],
    ['T-SPIN', String(stats.tSpins || 0)],
    ['PIECES', String(stats.pieces || 0)],
    ['LINES', String(props.lines || 0)],
    ['PERFECT', String(stats.perfectClears || 0)]
  ]
  const gridTop = 550
  const cellW = (W - pad * 2 - 18) / 2
  const cellH = 104
  cells.forEach(([label, value], index) => {
    const col = index % 2
    const row = Math.floor(index / 2)
    const x = pad + col * (cellW + 18)
    const y = gridTop + row * (cellH + 14)
    ctx.fillStyle = 'rgba(255,255,255,0.035)'
    ctx.beginPath()
    ctx.roundRect(x, y, cellW, cellH, 12)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.075)'
    ctx.stroke()
    ctx.fillStyle = muted
    ctx.font = '500 15px "SF Mono", ui-monospace, monospace'
    ctx.fillText(label, x + 20, y + 32)
    ctx.fillStyle = index === 0 ? brand : text
    ctx.font = '700 34px "SF Mono", ui-monospace, monospace'
    ctx.fillText(value, x + 20, y + 78)
  })

  // 消行分布
  const barsTop = gridTop + 3 * (cellH + 14) + 34
  ctx.fillStyle = muted
  ctx.font = '500 15px "SF Mono", ui-monospace, monospace'
  ctx.fillText('LINE CLEARS', pad, barsTop)
  ctx.fillText('CLEAR DISTRIBUTION', W - pad - 210, barsTop)

  const dist = stats.clearDistribution || [0, 0, 0, 0, 0]
  const bars = [
    ['SINGLE', dist[1] || 0, '#4ecca3'],
    ['DOUBLE', dist[2] || 0, '#35a7ff'],
    ['TRIPLE', dist[3] || 0, '#b57cff'],
    ['TETRIS', dist[4] || 0, gold]
  ]
  const maxBar = Math.max(1, ...bars.map((bar) => bar[1]))
  bars.forEach(([label, count, color], index) => {
    const y = barsTop + 32 + index * 42
    ctx.fillStyle = muted
    ctx.font = '500 15px "SF Mono", ui-monospace, monospace'
    ctx.fillText(label, pad, y + 14)
    const barX = pad + 130
    const barW = W - pad - 92 - barX
    ctx.fillStyle = 'rgba(255,255,255,0.07)'
    ctx.beginPath(); ctx.roundRect(barX, y, barW, 12, 6); ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath(); ctx.roundRect(barX, y, Math.max(8, barW * (count / maxBar)), 12, 6); ctx.fill()
    ctx.fillStyle = text
    ctx.font = '600 17px "SF Mono", ui-monospace, monospace'
    ctx.fillText(String(count), W - pad - 42, y + 14)
  })

  // 页脚
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'
  ctx.beginPath(); ctx.moveTo(pad, H - 118); ctx.lineTo(W - pad, H - 118); ctx.stroke()
  ctx.fillStyle = muted
  ctx.font = '500 15px "SF Mono", ui-monospace, monospace'
  ctx.fillText('TETRIS ARENA · DESIGNED FOR LOCAL PLAY', pad, H - 78)
  ctx.textAlign = 'right'
  ctx.fillText(new Date().toLocaleDateString('en-CA'), W - pad, H - 78)
  ctx.textAlign = 'left'

  return canvas
}

const shareResult = () => {
  const canvas = buildShareCard()
  const filename = `tetris-${props.mode === 'SPRINT' ? 'sprint' : 'classic'}-${Date.now()}.png`
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }, 'image/png')
}

const formatTime = (ms) => {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const milliseconds = Math.floor((ms % 1000) / 10)
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`
}

defineEmits(['cancel', 'submit', 'restart', 'update:playerName', 'update:playerMsg'])
</script>

<style scoped>
.share-result-btn {
  background: rgba(53, 226, 255, 0.1) !important;
  border: 1px solid rgba(53, 226, 255, 0.35) !important;
  color: var(--brand) !important;
}

.share-result-btn:hover {
  background: rgba(53, 226, 255, 0.16) !important;
}

.modal-content {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
}

.win-title {
  color: #00ff9d !important;
  text-shadow: 0 0 15px rgba(0, 255, 157, 0.5) !important;
}

.lose-title {
  color: #ff453a !important;
  text-shadow: 0 0 15px rgba(255, 69, 58, 0.5) !important;
}

.score-container {
  margin: 20px 0;
}

.score-container .label {
  font-size: 0.9rem;
  color: rgba(255, 255, 255, 0.6);
  margin-bottom: 5px;
  text-transform: uppercase;
  letter-spacing: 1px;
}

.sprint-stats-container {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  padding: 20px;
  margin: 20px 0;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.sprint-win {
  border-color: rgba(0, 255, 157, 0.3);
  background: rgba(0, 255, 157, 0.05);
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stat-label {
  color: rgba(255, 255, 255, 0.6);
  font-size: 0.9rem;
}

.stat-value {
  font-family: 'SF Mono', 'Courier New', monospace;
  font-size: 1.4rem;
  font-weight: bold;
  color: #fff;
}

.stat-value small {
  font-size: 0.8rem;
  color: rgba(255, 255, 255, 0.4);
}

.sprint-win .stat-value {
  color: #00ff9d;
}

.progress-bar-wrap {
  width: 100%;
  height: 6px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 3px;
  overflow: hidden;
  margin-top: 5px;
}

.progress-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #007AFF, #00f3ff);
  box-shadow: 0 0 10px rgba(0, 243, 255, 0.5);
  transition: width 1s ease-out;
}

.sprint-win .progress-bar-fill {
  background: linear-gradient(90deg, #00ff9d, #00ff9d);
  box-shadow: 0 0 10px rgba(0, 255, 157, 0.5);
}

.close-btn {
  position: absolute;
  top: 10px;
  right: 15px;
  font-size: 28px;
  cursor: pointer;
  color: #aaa;
  line-height: 1;
  z-index: 10;
}

.close-btn:hover {
  color: #fff;
}
</style>
