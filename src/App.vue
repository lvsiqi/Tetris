<template>
  <!-- 四季背景 (仅桌面端) -->
  <SeasonBackground />

  <div class="container">
    <!-- 下一个队列 (桌面端常显，移动端硬核模式下显示) -->
    <NextQueue
      :queue="previewQueue"
      :theme="currentThemeName"
      :bag-end-index="bagEndIndex"
      :get-draw-strategy="getDrawStrategy"
      :show-on-mobile="isHardcoreMode"
    />

    <!-- 中间：游戏主区域 -->
    <div class="game-area">
      <div class="game-board">
        <GarbageQueue
          ref="garbageQueueRef"
          :outgoingQueue="outgoingQueue"
          :incomingQueue="incomingQueue"
          :queue="garbageQueue"
          :pendingAmount="pendingGarbageAmount"
        />
        <canvas ref="gameCanvas" width="300" height="600"></canvas>

        <!-- 特效层 (放回游戏区域，通过CSS控制溢出) -->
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
    </div>

    <!-- 右侧：信息面板 -->
    <div class="info-panel">
      <div class="box hold-piece-box">
        <h3>暂存</h3>
        <canvas ref="holdCanvas" width="120" height="120"></canvas>
      </div>

      <!-- 移动端下一个方块 (桌面端隐藏，使用左侧队列) -->
      <div class="box next-piece-box">
        <h3>下一个</h3>
        <canvas ref="nextCanvas" width="120" height="120"></canvas>
      </div>

      <GameStats :score="score" :level="level" :lines="lines" />

      <!-- 移动端主题切换按钮 -->
      <ThemeSwitcher
        :current-theme-name="currentThemeName"
        :score="score"
        @change="cycleTheme"
        @swipe="cycleTheme"
      />

      <GameControls :input-type="inputType" />

      <div class="btn-group">
        <button 
          id="start-btn" 
          @mousedown="handleStartPress"
          @mouseup="handleStartRelease"
          @mouseleave="handleStartRelease"
          @touchstart="handleStartPress"
          @touchend="handleStartRelease"
          @click="handleStartBtn"
        >
          {{ startBtnText }}
        </button>
        <button id="rank-btn" @click="toggleLeaderboard">排行榜</button>
        <button id="multiplayer-btn" @click="toggleMultiplayerLobby">多人对战</button>
        <button id="ai-btn" @click="toggleAI" :class="{ active: isAIEnabled }">AI 托管</button>
      </div>
    </div>

    <!-- 侧边：排行榜 -->
    <Leaderboard
      :visible="showLeaderboard"
      :list="leaderboard"
      @close="toggleLeaderboard"
    />

    <!-- 模态框 -->
    <GameOverModal
      :visible="showModal"
      :title="modalTitle"
      :score="finalScore"
      :show-form="showForm"
      :show-submit-btn="showSubmitBtn"
      :show-restart-btn="showRestartBtn"
      :is-submitting="isSubmitting"
      :submit-btn-text="submitBtnText"
      v-model:player-name="playerName"
      v-model:player-msg="playerMsg"
      @cancel="handleCancelSave"
      @submit="handleSubmit"
      @restart="handleRestart"
    />

    <!-- 多人游戏大厅 -->
    <MultiplayerLobby
      :visible="showMultiplayerLobby"
      :is-connected="multiplayer.isConnected.value"
      :connecting="multiplayer.connecting.value"
      :room-list="multiplayer.roomList.value"
      :current-room="multiplayer.currentRoom.value"
      :error-message="multiplayer.errorMessage.value"
      @close="toggleMultiplayerLobby"
      @connect="multiplayer.connect"
      @create-room="multiplayer.createRoom"
      @join-room="multiplayer.joinRoom"
      @leave-room="multiplayer.leaveRoom"
      @refresh-rooms="multiplayer.refreshRoomList"
      @start-game="multiplayer.startGame"
    />

    <!-- 移动端控制器 -->
    <MobileControls
      @start-action="startMobileAction"
      @stop-action="stopMobileAction"
      @toggle-theme-lock="handleThemeLock"
      @toggle-a-i="toggleAI"
      @hardcore-mode-change="handleHardcoreModeChange"
    />
  </div>
</template>
<script setup>
// Vue Tetris App
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useGameLogic } from './composables/useGameLogic'
import Leaderboard from './components/Leaderboard.vue'
import GameOverModal from './components/GameOverModal.vue'
import GameControls from './components/GameControls.vue'
import GameStats from './components/GameStats.vue'
import MobileControls from './components/MobileControls.vue'
import ThemeSwitcher from './components/ThemeSwitcher.vue'
import SeasonBackground from './components/SeasonBackground.vue'
import NextQueue from './components/NextQueue.vue'
import MultiplayerLobby from './components/MultiplayerLobby.vue'
import GarbageQueue from './components/GarbageQueue.vue'
import { useMultiplayer } from './composables/useMultiplayer'

const gameCanvas = ref(null)
const nextCanvas = ref(null)
const holdCanvas = ref(null)
const garbageQueueRef = ref(null)

// 多人游戏状态
const multiplayer = useMultiplayer()
const showMultiplayerLobby = ref(false)

const toggleMultiplayerLobby = () => {
  showMultiplayerLobby.value = !showMultiplayerLobby.value
}

// 设置游戏开始回调：关闭大厅
multiplayer.setOnGameStarting(() => {
  showMultiplayerLobby.value = false
})

// 移动端硬核模式状态
const isHardcoreMode = ref(false)

// 长按逻辑
let longPressTimer = null
const LONG_PRESS_DURATION = 800 // 长按 800ms 触发

const handleStartPress = (e) => {
  // 只有在移动端或特定需求下才启用长按
  longPressTimer = setTimeout(() => {
    toggleMultiplayerLobby()
    longPressTimer = null
  }, LONG_PRESS_DURATION)
}

const handleStartRelease = () => {
  if (longPressTimer) {
    clearTimeout(longPressTimer)
    longPressTimer = null
  }
}

const handleHardcoreModeChange = (value) => {
  isHardcoreMode.value = value
  // 显示模式切换提示
  encouragementText.value = value ? '硬核模式' : '普通模式'
  encouragementLevel.value = 1
  showEncouragement.value = true
  setTimeout(() => showEncouragement.value = false, 2000)
}

const handleThemeLock = () => {
  const locked = toggleThemeLock()
  encouragementText.value = locked ? '特效已锁定' : '特效已解锁'
  encouragementLevel.value = 1
  showEncouragement.value = true
  setTimeout(() => showEncouragement.value = false, 2000)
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

const {
  score, lines, level, combo, isPaused, startBtnText,
  leaderboard, showLeaderboard, toggleLeaderboard,
  showModal, modalTitle, finalScore, showForm, showSubmitBtn, showRestartBtn,
  playerName, playerMsg, isSubmitting, submitBtnText,
  encouragementText, showEncouragement, encouragementLevel,
  handleStartBtn, handleRestart, handleCancelSave, handleSubmit,
  startMobileAction, stopMobileAction,
  toggleThemeLock, cycleTheme, currentThemeName,
  inputType, toggleAI, isAIEnabled,
  previewQueue, bagEndIndex, getDrawStrategy,
  outgoingQueue, incomingQueue, garbageQueue, pendingGarbageAmount, b2bLevel, b2bCharge,
  lastAttackAmount, attackTrigger
} = useGameLogic(gameCanvas, nextCanvas, holdCanvas, multiplayer)

// 监听攻击触发特效
watch(attackTrigger, () => {
  if (garbageQueueRef.value) {
    garbageQueueRef.value.triggerAttack(lastAttackAmount.value)
  }
})

// 禁止右键菜单（防止移动端长按弹出菜单）
const preventContextMenu = (e) => {
  e.preventDefault()
}

onMounted(() => {
  document.addEventListener('contextmenu', preventContextMenu)
})

onUnmounted(() => {
  document.removeEventListener('contextmenu', preventContextMenu)
})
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
