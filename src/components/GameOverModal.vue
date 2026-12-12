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
