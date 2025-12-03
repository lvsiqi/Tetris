<template>
  <div class="container">
    <!-- 左侧：游戏主区域 -->
    <div class="game-area">
      <canvas ref="gameCanvas" width="300" height="660"></canvas>
      <Transition name="combo">
        <div v-if="combo > 1" 
             class="combo-display" 
             :class="{ 'shake-effect': combo >= 4, 'high-combo': combo >= 6 }"
             :style="{ 
               '--combo-scale': Math.min(1 + (combo - 1) * 0.1, 1.8), 
               '--combo-color': getComboColor(combo) 
             }"
             :key="combo">
          <span class="combo-count">{{ combo }}</span> COMBO!
        </div>
      </Transition>
      <!-- 分数鼓励提示 -->
      <div v-if="showEncouragement" 
           class="encouragement-display"
           :class="`level-${encouragementLevel}`">
        {{ encouragementText }}
      </div>
      <div v-if="isPaused" id="pause-overlay">
        <span>已暂停</span>
      </div>
    </div>

    <!-- 右侧：信息面板 -->
    <div class="info-panel">
      <div class="box hold-piece-box">
        <h3>暂存</h3>
        <canvas ref="holdCanvas" width="120" height="120"></canvas>
      </div>

      <div class="box next-piece-box">
        <h3>下一个</h3>
        <canvas ref="nextCanvas" width="120" height="120"></canvas>
      </div>

      <div class="box stats-box">
        <div class="stat-item">
          <span class="label">分数</span>
          <span class="value">{{ score }}</span>
        </div>
        <div class="stat-item">
          <span class="label">等级</span>
          <span class="value">{{ level }}</span>
        </div>
        <div class="stat-item">
          <span class="label">消除行</span>
          <span class="value">{{ lines }}</span>
        </div>
      </div>

      <div class="box controls-box">
        <h3>操作说明</h3>
        <p>← → : 移动</p>
        <p>↑ / X : 顺时针旋转</p>
        <p>Z : 逆时针旋转</p>
        <p>A : 180度旋转</p>
        <p>↓ : 加速下落</p>
        <p>空格 : 直接落底</p>
        <p>C / Shift : 暂存</p>
        <p>P : 暂停/开始</p>
      </div>

      <div class="btn-group">
        <button id="start-btn" @click="handleStartBtn">{{ startBtnText }}</button>
        <button id="rank-btn" @click="toggleLeaderboard">排行榜</button>
      </div>
    </div>

    <!-- 侧边：排行榜 -->
    <div class="leaderboard-panel" :class="{ 'mobile-show': showLeaderboard }">
      <div class="mobile-header">
        <h3>🏆 英雄榜</h3>
        <span class="close-rank" @click="toggleLeaderboard">×</span>
      </div>
      <h3 class="desktop-header">🏆 英雄榜</h3>
      <div class="leaderboard-header">
        <span>排名</span>
        <span>玩家</span>
        <span>段位</span>
        <span>分数</span>
      </div>
      <ul id="leaderboard-list">
        <li v-if="leaderboard.length === 0" style="text-align:center; padding:10px; color:#666;">暂无记录</li>
        <li v-for="(item, index) in leaderboard" :key="index" class="leaderboard-item">
          <span class="rank">{{ index + 1 }}</span>
          <div class="p-info">
            <span class="p-name">{{ item.userName }}</span>
            <span class="p-msg">{{ item.comment }}</span>
          </div>
          <span class="p-rank">{{ getRankByScore(item.score) }}</span>
          <span class="p-score">{{ item.score }}</span>
        </li>
      </ul>
    </div>

    <!-- 模态框 -->
    <div v-if="showModal" class="modal">
      <div class="modal-content">
        <span class="close-btn" @click="handleCancelSave">×</span>
        <h2>{{ modalTitle }}</h2>
        <p id="final-score-display">最终得分: {{ finalScore }}</p>
        
        <div v-if="showForm" id="high-score-form">
          <p class="highlight">恭喜！你进入了前十名！</p>
          <div class="form-group">
            <label for="player-name">你的名字 (10汉字/20字符):</label>
            <input v-model="playerName" type="text" placeholder="输入名字" maxlength="20">
          </div>
          <div class="form-group">
            <label for="player-msg">留下一句话:</label>
            <input v-model="playerMsg" type="text" placeholder="例如：无敌是多么寂寞">
          </div>
        </div>

        <div class="modal-buttons">
          <button v-if="showSubmitBtn" @click="handleSubmit" :disabled="isSubmitting">{{ submitBtnText }}</button>
          <button v-if="showRestartBtn" @click="handleRestart">重新开始</button>
        </div>
      </div>
    </div>

    <!-- 移动端控制器 -->
    <div class="mobile-controls">
      <div class="d-pad">
        <button class="btn-control rotate-ccw" 
          :class="{ 'hidden': !isHardcoreMode, 'active': activeButtons['rotateCCW'] }"
          @touchstart.prevent="handleTouchStart('rotateCCW')" 
          @touchend.prevent="handleTouchEnd('rotateCCW')"
          @touchcancel.prevent="handleTouchEnd('rotateCCW')"
        >↺</button>
        
        <button class="btn-control up" 
          :class="{ 'active': activeButtons['up'] }"
          @touchstart.prevent="handleTouchStart('rotate', 'up')" 
          @touchend.prevent="handleTouchEnd('up')"
          @touchcancel.prevent="handleTouchEnd('up')"
        >↑</button>

        <button class="btn-control rotate-cw" 
          :class="{ 'hidden': !isHardcoreMode, 'active': activeButtons['rotateCW'] }"
          @touchstart.prevent="handleTouchStart('rotateCW')" 
          @touchend.prevent="handleTouchEnd('rotateCW')"
          @touchcancel.prevent="handleTouchEnd('rotateCW')"
        >↻</button>

        <button class="btn-control left" 
          :class="{ 'active': activeButtons['left'] }"
          @touchstart.prevent="handleTouchStart('left')" 
          @touchend.prevent="handleTouchEnd('left')"
          @touchcancel.prevent="handleTouchEnd('left')"
        >←</button>
        <button class="btn-control right" 
          :class="{ 'active': activeButtons['right'] }"
          @touchstart.prevent="handleTouchStart('right')" 
          @touchend.prevent="handleTouchEnd('right')"
          @touchcancel.prevent="handleTouchEnd('right')"
        >→</button>
        
        <button class="btn-control rotate-180 left-side" 
          :class="{ 'hidden': !isHardcoreMode, 'active': activeButtons['rotate180_left'] }"
          @touchstart.prevent="handleTouchStart('rotate180', 'rotate180_left')" 
          @touchend.prevent="handleTouchEnd('rotate180_left')"
          @touchcancel.prevent="handleTouchEnd('rotate180_left')"
        >↶</button>

        <button class="btn-control down" 
          :class="{ 'active': activeButtons['down'] }"
          @touchstart.prevent="handleTouchStart('drop', 'down')" 
          @touchend.prevent="handleTouchEnd('down')"
          @touchcancel.prevent="handleTouchEnd('down')"
        >↓</button>

        <button class="btn-control rotate-180 right-side" 
          :class="{ 'hidden': !isHardcoreMode, 'active': activeButtons['rotate180_right'] }"
          @touchstart.prevent="handleTouchStart('rotate180', 'rotate180_right')" 
          @touchend.prevent="handleTouchEnd('rotate180_right')"
          @touchcancel.prevent="handleTouchEnd('rotate180_right')"
        >↷</button>

        <!-- 中心切换按钮 -->
        <button class="btn-control center-switch" @click="toggleHardcoreMode">
          <span class="switch-icon">{{ isHardcoreMode ? '×' : '⚙' }}</span>
        </button>
      </div>
      <div class="action-pad">
        <button class="btn-control hold" 
          :class="{ 'active': activeButtons['hold'] }"
          @touchstart.prevent="handleTouchStart('hold')" 
          @touchend.prevent="handleTouchEnd('hold')"
          @touchcancel.prevent="handleTouchEnd('hold')"
        >⇄</button>
        <button class="btn-control hard-drop" 
          :class="{ 'active': activeButtons['hardDrop'] }"
          @touchstart.prevent="handleTouchStart('hardDrop')" 
          @touchend.prevent="handleTouchEnd('hardDrop')"
          @touchcancel.prevent="handleTouchEnd('hardDrop')"
        >⤓</button>
      </div>
    </div>
  </div>
</template>
<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useGameLogic } from './composables/useGameLogic'

const gameCanvas = ref(null)
const nextCanvas = ref(null)
const holdCanvas = ref(null)

// 移动端控制模式：普通 vs 硬核
const isHardcoreMode = ref(false)
const toggleHardcoreMode = () => {
  isHardcoreMode.value = !isHardcoreMode.value
}

// 按钮激活状态管理 (解决移动端 :active 不生效问题)
const activeButtons = ref({})

const handleTouchStart = (action, btnKey) => {
  const key = btnKey || action
  activeButtons.value[key] = true
  startMobileAction(action)
}

const handleTouchEnd = (btnKey) => {
  if (btnKey) {
    activeButtons.value[btnKey] = false
  }
  stopMobileAction()
}

// 禁止右键菜单（防止移动端长按弹出菜单）
const preventContextMenu = (e) => {
  e.preventDefault()
}

const getComboColor = (c) => {
  const colors = [
    '#ff5722', // 2: Orange Red
    '#ff9800', // 3: Orange
    '#ffeb3b', // 4: Yellow
    '#00e676', // 5: Green
    '#00bcd4', // 6: Cyan
    '#d500f9', // 7: Purple
    '#ff1744'  // 8+: Red
  ]
  return colors[Math.min(c - 2, colors.length - 1)]
}

onMounted(() => {
  document.addEventListener('contextmenu', preventContextMenu)
})

onUnmounted(() => {
  document.removeEventListener('contextmenu', preventContextMenu)
})

const {
  score, lines, level, combo, isPaused, startBtnText,
  leaderboard, showLeaderboard, toggleLeaderboard,
  showModal, modalTitle, finalScore, showForm, showSubmitBtn, showRestartBtn,
  playerName, playerMsg, isSubmitting, submitBtnText,
  encouragementText, showEncouragement, encouragementLevel,
  handleStartBtn, handleRestart, handleCancelSave, handleSubmit,
  startMobileAction, stopMobileAction,
  getRankByScore
} = useGameLogic(gameCanvas, nextCanvas, holdCanvas)
</script>

<style scoped>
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
