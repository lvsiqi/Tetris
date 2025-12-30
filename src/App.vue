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
          :outgoingColor="outgoingColor"
          :gameMode="gameMode"
          :lines="lines"
        />
        <canvas ref="gameCanvas" width="300" height="660"></canvas>

        <div v-if="isPaused" id="pause-overlay">
          <span>已暂停</span>
        </div>

        <!-- 40行竞速计时器 -->
        <div v-if="gameMode === 'SPRINT' && (gameState.state.value === 'PLAYING' || gameState.state.value === 'GAMEOVER')" class="sprint-timer">
          {{ formatTime(gameTimer) }}
        </div>

        <!-- 倒计时覆盖层 -->
        <div v-if="pauseCountdown > 0" id="countdown-overlay">
          <span>{{ pauseCountdown }}</span>
        </div>
      </div>

      <!-- 特效层 (移到 game-area，避免被 game-board 的 backdrop-filter 层叠上下文限制) -->
      <Transition name="combo">
        <div v-if="combo > 1"
             class="combo-display"
             :class="{ 'shake-effect': combo >= 4, 'high-combo': combo >= 6 }"
             :style="{
               '--combo-scale': Math.min(1 + (combo - 1) * 0.08, 1.6),
               '--combo-color': getComboColor(combo)
             }"
             :key="combo">
          <span class="combo-count">{{ combo }}</span> COMBO!
        </div>
      </Transition>

      <!-- 技术特效文字 (T-Spin、Tetris等) -->
      <div v-if="showSkill"
           class="skill-display"
           :class="`level-${skillLevel}`"
           :key="skillText">
        {{ skillText }}
      </div>

      <!-- 里程碑成就文字 (分数成就) -->
      <div v-if="showMilestone"
           class="milestone-display"
           :class="`level-${milestoneLevel}`"
           :key="milestoneText">
        {{ milestoneText }}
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
          :class="{
            'playing': startBtnText === '暂停游戏',
            'paused': startBtnText === '继续游戏',
            'restart': startBtnText === '重新开始'
          }"
          @mousedown="handleStartPress"
          @mouseup="handleStartRelease"
          @mouseleave="handleStartRelease"
          @touchstart="handleStartPress"
          @touchend="handleStartRelease"
          @click="handleStartBtnClick"
        >
          {{ startBtnText }}
        </button>
        <button id="multiplayer-btn" :class="{ active: multiplayer.isInRoom.value }" @click="toggleMultiplayerLobby">多人对战</button>
        <div class="btn-row">
          <button id="mode-btn" @click="toggleGameMode" :class="{ active: gameMode === 'SPRINT' }">
            {{ gameMode === 'CLASSIC' ? '经典模式' : '40行竞速' }}
          </button>
          <button id="ai-btn" @click="handleAIClick" :class="{ active: isAIEnabled }">AI 托管</button>
        </div>
        <button id="rank-btn" @click="toggleLeaderboard">排行榜</button>
      </div>
    </div>

    <!-- 侧边：排行榜 -->
    <Leaderboard
      :visible="showLeaderboard"
      :list="leaderboard"
      :sprintList="sprintLeaderboard"
      :activeTab="leaderboardTab"
      @close="toggleLeaderboard"
      @tabChange="setLeaderboardTab"
    />

    <!-- 模态框 -->
    <GameOverModal
      :visible="showModal"
      :title="modalTitle"
      :score="finalScore"
      :lines="finalLines"
      :timer="finalTimer"
      :show-form="showForm"
      :show-submit-btn="showSubmitBtn"
      :show-restart-btn="showRestartBtn"
      :is-submitting="isSubmitting"
      :submit-btn-text="submitBtnText"
      :is-multiplayer="multiplayer.isInRoom.value"
      :result="multiplayer.gameResult.value"
      :mode="gameMode"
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
      :is-ready="multiplayer.isReady.value"
      :opponent-ready="multiplayer.opponentReady.value"
      :is-game-playing="multiplayer.isGamePlaying.value"
      :error-message="multiplayer.errorMessage.value"
      :player-name="multiplayer.playerName.value"
      @close="toggleMultiplayerLobby"
      @connect="multiplayer.connect"
      @create-room="multiplayer.createRoom"
      @join-room="multiplayer.joinRoom"
      @leave-room="handleLeaveRoom"
      @refresh-rooms="multiplayer.refreshRoomList"
      @toggle-ready="multiplayer.toggleReady"
      @start-game="multiplayer.startGame"
      @surrender="multiplayer.surrender"
    />

    <!-- NEW: 对手棋盘小窗 -->
    <!-- 移动端控制器 -->
    <MobileControls
      @start-action="startMobileAction"
      @stop-action="stopMobileAction"
      @toggle-theme-lock="handleThemeLock"
      @toggle-a-i="toggleAI"
      @hardcore-mode-change="handleHardcoreModeChange"
    />
  </div>

  <!-- NEW: 对手棋盘小窗 -->
  <OpponentBoard
    ref="opponentBoardRef"
    v-if="multiplayer.isInRoom.value && multiplayer.isGamePlaying.value"
    :visible="true"
    :opponent-snapshot="multiplayer.opponentBoardSnapshot.value"
    :opponent-name="multiplayer.currentRoom.value?.opponentName"
    :scale="0.4"
  />

  <!-- 全局攻击特效层 -->
  <GlobalAttackEffect
    ref="attackEffectRef"
    :garbage-queue-ref="garbageQueueRef"
    :opponent-board-ref="opponentBoardRef"
    :default-color="outgoingColor"
  />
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
import OpponentBoard from './components/OpponentBoard.vue'
import GlobalAttackEffect from './components/GlobalAttackEffect.vue'
import { useMultiplayer } from './composables/useMultiplayer'
import { MULTIPLAYER_CONFIG } from './game/config/gameConfig'

const gameCanvas = ref(null)
const nextCanvas = ref(null)
const holdCanvas = ref(null)
const garbageQueueRef = ref(null)
const opponentBoardRef = ref(null)
const attackEffectRef = ref(null)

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
  // 移除长按逻辑
}

const handleStartRelease = () => {
  // 移除长按逻辑
}

const handleStartBtnClick = () => {
  if (multiplayer.isInRoom.value) {
    showSkillText('多人模式下请在对战大厅操作', 2)
    return
  }
  handleStartBtn()
}

const handleAIClick = () => {
  if (multiplayer.isInRoom.value && MULTIPLAYER_CONFIG.AUTO_DISABLE_AI_IN_ROOM) {
    showSkillText('多人模式下禁用 AI', 2)
    return
  }
  toggleAI()
}

const handleHardcoreModeChange = (value) => {
  isHardcoreMode.value = value
  // 显示模式切换提示
  showSkillText(value ? '硬核模式' : '普通模式', 0)
}

const handleThemeLock = () => {
  const locked = toggleThemeLock()
  showSkillText(locked ? '特效已锁定' : '特效已解锁', 0)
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

const handleRestart = () => {
  if (multiplayer.isInRoom.value) {
    showModal.value = false
    showMultiplayerLobby.value = true // 重新打开大厅方便准备
    // 清除上局结果信息
    multiplayer.errorMessage.value = ''
    // 调用逻辑层的重置
    logicRestart()
    return
  }
  logicRestart()
}

const handleLeaveRoom = () => {
  // 先关闭所有弹窗
  showModal.value = false
  showMultiplayerLobby.value = false
  
  multiplayer.leaveRoom()
  resetGame()
}

const handleCancelSave = () => {
  logicCancelSave()
  if (multiplayer.isInRoom.value) {
    showMultiplayerLobby.value = true
    // 清除上局结果信息
    multiplayer.errorMessage.value = ''
  }
}

const {
  score, lines, level, combo, isPaused, pauseCountdown, startBtnText,
  leaderboard, sprintLeaderboard, showLeaderboard, leaderboardTab, toggleLeaderboard, setLeaderboardTab,
  showModal, modalTitle, finalScore, finalLines, finalTimer, showForm, showSubmitBtn, showRestartBtn,
  playerName, playerMsg, isSubmitting, submitBtnText,
  skillText, showSkill, skillLevel,
  milestoneText, showMilestone, milestoneLevel,
  handleStartBtn, handleRestart: logicRestart, handleCancelSave: logicCancelSave, handleSubmit, resetGame,
  startMobileAction, stopMobileAction,
  toggleThemeLock, cycleTheme, currentThemeName,
  inputType, toggleAI, isAIEnabled,
  previewQueue, bagEndIndex, getDrawStrategy,
  outgoingQueue, incomingQueue, outgoingColor, b2bLevel, b2bCharge,
  lastAttackAmount, attackTrigger,
  lastTankSendAmount, tankSendTrigger,
  gameMode, gameTimer, gameState,
  showSkillText
} = useGameLogic(gameCanvas, nextCanvas, holdCanvas, multiplayer)

const formatTime = (ms) => {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const milliseconds = Math.floor((ms % 1000) / 10)
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`
}

const toggleGameMode = () => {
  if (gameState.state.value !== 'READY' && gameState.state.value !== 'GAMEOVER') {
    showSkillText('游戏进行中无法切换模式', 2)
    return
  }
  gameMode.value = gameMode.value === 'CLASSIC' ? 'SPRINT' : 'CLASSIC'
  showSkillText(gameMode.value === 'CLASSIC' ? '经典模式' : '40行竞速', 0)
}

// 监听攻击产生（飞入本地坦克槽）
watch(attackTrigger, () => {
  if (garbageQueueRef.value) {
    garbageQueueRef.value.triggerAttack(lastAttackAmount.value)
  }
})

// 监听坦克发送（从本地坦克槽飞向对手小窗）
watch(tankSendTrigger, () => {
  if (attackEffectRef.value) {
    attackEffectRef.value.trigger(lastTankSendAmount.value)
  }
})

// 监听接收攻击（从对手小窗飞向本地接收槽）
watch(() => multiplayer.incomingAttackTrigger.value, () => {
  if (attackEffectRef.value && multiplayer.lastIncomingAmount.value > 0) {
    attackEffectRef.value.triggerIncoming(
      multiplayer.lastIncomingAmount.value,
      multiplayer.lastIncomingColor.value
    )
  }
})

// 禁止右键菜单（防止移动端长按弹出菜单）
const preventContextMenu = (e) => {
  e.preventDefault()
}

onMounted(() => {
  document.addEventListener('contextmenu', preventContextMenu)
  
  // 注册多人游戏结束回调
  if (multiplayer) {
    multiplayer.setOnGameEnd(() => {
      showMultiplayerLobby.value = false
    })
  }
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
