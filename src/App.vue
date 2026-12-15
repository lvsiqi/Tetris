<template>
  <!-- 四季背景 -->
  <SeasonBackground />

  <div class="app-shell" :class="{ 'is-home': showHome }">
    <div ref="stageRef" class="stage">
      <!-- 暂存 -->
      <aside class="area-hold">
        <section class="hold-panel panel" aria-label="暂存方块">
          <span class="panel-label">Hold</span>
          <canvas ref="holdCanvas" width="120" height="120"></canvas>
        </section>
      </aside>

      <!-- 下一队列 -->
      <aside class="area-next">
        <NextQueue
          :queue="previewQueue"
          :theme="currentThemeName"
          :bag-end-index="bagEndIndex"
          :get-draw-strategy="getDrawStrategy"
          :show-on-mobile="isHardcoreMode"
        />
        <!-- 移动端单块预览 -->
        <div class="mini-next" aria-label="下一个方块">
          <span class="panel-label">Next</span>
          <canvas ref="nextCanvas" width="120" height="120"></canvas>
        </div>
      </aside>

      <!-- 移动端主题滚轮 -->
      <aside class="area-theme">
        <ThemeSwitcher
          :current-theme-name="currentThemeName"
          :score="themeUnlockScore"
          @change="cycleTheme"
          @swipe="cycleTheme"
        />
      </aside>

      <!-- 数据 -->
      <aside class="area-stats">
        <section class="stats-panel panel" aria-label="游戏数据">
          <!-- 移动端分数 HUD -->
          <div class="mobile-hud-stats">
            <div class="ms-score">
              <span>{{ gameMode === 'SPRINT' ? '时间' : gameMode === 'TRAINING' ? 'SPIN' : '分数' }}</span>
              <b>{{ gameMode === 'SPRINT' ? formatTime(gameTimer) : gameMode === 'TRAINING' ? trainingSpinCount : score.toLocaleString() }}</b>
              <em
                v-if="sprintPace"
                class="ms-pace"
                :class="{ 'is-ahead': sprintPace.delta < 0, 'is-behind': sprintPace.delta > 0 }"
              >{{ sprintPace.label }} {{ formatPace(sprintPace.delta) }}</em>
            </div>
            <div class="ms-meta">
              <div>
                <span>等级</span>
                <b>{{ level }}</b>
              </div>
              <div>
                <span>消行</span>
                <b>{{ gameMode === 'SPRINT' ? `${lines}/40` : lines }}</b>
              </div>
            </div>
          </div>

          <div class="stats-top">
            <span class="panel-label stats-label">{{ gameMode === 'SPRINT' ? 'Time' : gameMode === 'TRAINING' ? 'Spin' : 'Score' }}</span>
            <span class="stats-score" :class="{ 'is-time': gameMode === 'SPRINT' }">
              {{ gameMode === 'SPRINT' ? formatTime(gameTimer) : gameMode === 'TRAINING' ? trainingSpinCount : score.toLocaleString() }}
            </span>
            <span class="stats-sub">LV {{ level }} · {{ linesLabel }}</span>
            <div
              v-if="sprintPace"
              class="sprint-pace"
              :class="{ 'is-ahead': sprintPace.delta < 0, 'is-behind': sprintPace.delta > 0 }"
            >
              <span>{{ sprintPace.label }}</span>
              <b>{{ formatPace(sprintPace.delta) }}</b>
              <em>vs PB</em>
            </div>
          </div>
          <div class="stats-rows">
            <div class="stat-line">
              <span>等级</span>
              <b>{{ level }}</b>
            </div>
            <div class="stat-line">
              <span>消行</span>
              <b>{{ lines }}</b>
            </div>
            <div v-if="gameMode === 'SPRINT'" class="stat-line">
              <span>得分</span>
              <b>{{ score.toLocaleString() }}</b>
            </div>
            <div class="stat-line is-accent">
              <span>模式</span>
              <b>{{ modeLabel }}</b>
            </div>
          </div>
        </section>
      </aside>

      <!-- 操作 -->
      <aside class="area-actions">
        <div class="actions-panel">
          <div class="goal-panel only-desktop">
            <span class="panel-label">{{ gameMode === 'SPRINT' ? 'Sprint' : gameMode === 'TRAINING' ? 'Training' : 'Next Unlock' }}</span>
            <template v-if="gameMode === 'TRAINING'">
              <div class="goal-row">
                <span>{{ trainingDrill?.name || 'Spin Trainer' }}</span>
                <b>{{ trainingSpinCount }} SPIN</b>
              </div>
              <span class="goal-hint">{{ trainingDrill?.goalText || '每次锁定都会反馈 Spin 类型' }}</span>
            </template>
            <template v-else-if="gameMode === 'SPRINT'">
              <div class="goal-row">
                <span>完成进度</span>
                <b>{{ Math.min(lines, 40) }} / 40</b>
              </div>
              <div class="goal-track">
                <i :style="{ width: Math.min((lines / 40) * 100, 100) + '%' }"></i>
              </div>
            </template>
            <template v-else-if="nextTheme">
              <div class="goal-row">
                <span>{{ nextTheme.theme.toUpperCase() }}</span>
                <b>{{ score }} / {{ nextTheme.score }}</b>
              </div>
              <div class="goal-track">
                <i :style="{ width: themeProgress + '%' }"></i>
              </div>
              <span class="goal-hint">再得 {{ nextTheme.score - score }} 分解锁新主题</span>
            </template>
            <template v-else>
              <div class="goal-row">
                <span>全部主题已解锁</span>
                <b>MAX</b>
              </div>
            </template>
          </div>

          <div class="hint-panel only-desktop">
            <span class="panel-label">{{ inputType === 'gamepad' ? 'Gamepad' : 'Keys' }}</span>
            <ul v-if="inputType === 'gamepad'" class="hint-list is-gamepad">
              <li><span>移动</span><span class="keys">左摇杆 / 十字</span></li>
              <li><span>顺旋</span><span class="keys"><kbd>B</kbd><kbd>RB</kbd></span></li>
              <li><span>逆旋</span><span class="keys"><kbd>X</kbd><kbd>LB</kbd></span></li>
              <li><span>硬降</span><span class="keys"><kbd>A</kbd><kbd>RT</kbd></span></li>
              <li><span>暂存</span><span class="keys"><kbd>Y</kbd><kbd>LT</kbd></span></li>
              <li><span>暂停</span><span class="keys"><kbd>Start</kbd></span></li>
              <li><span>主题</span><span class="keys"><kbd>Select</kbd></span></li>
            </ul>
            <ul v-else class="hint-list is-keyboard">
              <li><span>移动</span><span class="keys"><kbd>←</kbd><kbd>→</kbd></span></li>
              <li><span>软降</span><span class="keys"><kbd>↓</kbd></span></li>
              <li><span>顺旋</span><span class="keys"><kbd>↑</kbd><kbd>X</kbd></span></li>
              <li><span>逆旋</span><span class="keys"><kbd>Z</kbd></span></li>
              <li><span>180°</span><span class="keys"><kbd>A</kbd></span></li>
              <li><span>硬降</span><span class="keys"><kbd>Space</kbd></span></li>
              <li><span>暂存</span><span class="keys"><kbd>C</kbd><kbd>⇧</kbd></span></li>
              <li><span>暂停</span><span class="keys"><kbd>P</kbd><kbd>Esc</kbd></span></li>
              <li><span>主题</span><span class="keys"><kbd>T</kbd><kbd>L</kbd></span></li>
            </ul>
          </div>

          <div class="actions-main">
            <button class="ui-btn ui-btn--primary only-desktop" type="button" @click="handleStartBtn">
              {{ startBtnText }}
            </button>

            <div class="ui-row only-desktop">
              <button class="ui-btn" type="button" @click="toggleGameMode">
                {{ modeLabel }}
              </button>
              <button class="ui-btn" type="button" @click="handleAIClick">
                AI {{ isAIEnabled ? 'ON' : 'OFF' }}
              </button>
            </div>

            <button class="ui-btn only-desktop" type="button" @click="toggleMultiplayerLobby">
              多人对战
            </button>
          </div>

          <div class="actions-foot only-desktop">
            <button class="ui-btn ui-btn--ghost" type="button" @click="toggleLeaderboard">
              排行榜
            </button>
            <button class="ui-btn ui-btn--ghost" type="button" @click="cycleTheme(1)">
              主题
            </button>
            <button class="ui-btn ui-btn--ghost" type="button" @click="openMenu">
              菜单
            </button>
            <button class="ui-btn ui-btn--ghost" type="button" @click="goHome">
              首页
            </button>
          </div>

          <!-- 非竖屏移动端（横屏）回退按钮 -->
          <button
            class="ui-icon only-mobile"
            type="button"
            :aria-label="isPaused ? '继续游戏' : '暂停游戏'"
            @click="handleStartBtn"
          >
            {{ isPaused ? '▶' : 'Ⅱ' }}
          </button>
          <button class="ui-icon only-mobile" type="button" aria-label="打开菜单" @click="openMenu">
            ☰
          </button>

        </div>
      </aside>

      <!-- 棋盘 -->
      <main class="area-board">
        <div class="board">
          <GarbageQueue
            ref="garbageQueueRef"
            :outgoing-queue="outgoingQueue"
            :incoming-queue="incomingQueue"
            :outgoing-color="outgoingColor"
            :game-mode="gameMode"
            :lines="lines"
          />
          <canvas ref="gameCanvas" width="300" height="660" role="img" aria-label="俄罗斯方块棋盘"></canvas>

          <div v-if="isPaused" id="pause-overlay">
            <span>已暂停</span>
          </div>

          <!-- 倒计时覆盖层 -->
          <div v-if="pauseCountdown > 0" id="countdown-overlay">
            <span>{{ pauseCountdown }}</span>
          </div>

          <!-- 训练模式状态条 -->
          <div v-if="gameMode === 'TRAINING'" class="training-bar">
            <div class="training-bar-copy">
              <span>SPIN TRAINER · ×{{ trainingSpinCount }}</span>
              <b :class="{ 'is-success': trainingResult?.success }">{{ trainingFeedback }}</b>
            </div>
            <div class="training-bar-actions">
              <button type="button" @click="restartTraining">重置</button>
              <button type="button" @click="openTrainingPanel">换题</button>
            </div>
          </div>

          <!-- 连击 -->
          <Transition name="combo">
            <div
              v-if="combo > 1 && comboVisible && !isPaused"
              class="combo-display"
              :class="{ 'shake-effect': combo >= 4, 'high-combo': combo >= 6 }"
              :style="{
                '--combo-scale': Math.min(1 + (combo - 1) * 0.08, 1.6),
                '--combo-color': getComboColor(combo)
              }"
              :key="combo"
            >
              <span class="combo-count">{{ combo }}</span> COMBO!
            </div>
          </Transition>

          <!-- 技术特效文字 -->
          <div
            v-if="showSkill && !isPaused"
            class="skill-display"
            :class="[`level-${skillLevel}`, { 'is-support': showMilestone && skillLevel < milestoneLevel }]"
            :key="skillText"
          >
            {{ skillText }}
          </div>

          <!-- 里程碑 -->
          <div
            v-if="showMilestone && !isPaused"
            class="milestone-display"
            :class="[`level-${milestoneLevel}`, { 'is-support': showSkill && skillLevel >= milestoneLevel }]"
            :key="milestoneText"
          >
            {{ milestoneText }}
          </div>
        </div>
      </main>

      <!-- 触控 -->
      <div v-if="!showHome" class="area-controls">
        <MobileControls
          @start-action="startMobileAction"
          @stop-action="stopMobileAction"
          @toggle-theme-lock="handleThemeLock"
          @toggle-a-i="toggleAI"
          @hardcore-mode-change="handleHardcoreModeChange"
        />
      </div>

      <!-- 移动端右侧竖向控制舱 -->
      <div class="mobile-side-actions">
        <button
          class="ui-icon ui-icon--pause"
          type="button"
          :aria-label="isPaused ? '继续游戏' : '暂停游戏'"
          @click="handleStartBtn"
        >{{ isPaused ? '继续' : '暂停' }}</button>
        <button
          class="ui-icon ui-icon--ai"
          :class="{ 'is-on': isAIEnabled }"
          type="button"
          :aria-label="isAIEnabled ? '关闭 AI 托管' : '开启 AI 托管'"
          @click="handleAIClick"
        >AI</button>
        <button class="ui-icon ui-icon--settings" type="button" aria-label="打开菜单与设置" @click="openMenu">
          设置
        </button>
      </div>

      <!-- 对手棋盘小窗：放在 app-shell 内，与 HUD 共享层级上下文 -->
      <OpponentBoard
        ref="opponentBoardRef"
        v-if="multiplayer.isInRoom.value && multiplayer.isGamePlaying.value"
        :visible="true"
        :opponent-snapshot="multiplayer.opponentBoardSnapshot.value"
        :opponent-name="multiplayer.currentRoom.value?.opponentName"
        :scale="0.4"
      />
    </div>
  </div>

  <!-- 首页 -->
  <HomeScreen
    v-if="showHome"
    :mode="gameMode"
    :classic-best="records.classicBest"
    :sprint-best="records.sprintBest"
    @start="startFromHome"
    @select-mode="selectMode"
    @multiplayer="toggleMultiplayerLobby"
    @leaderboard="toggleLeaderboard"
    @themes="openThemeCollection"
  />

  <!-- 主题收藏 -->
  <ThemeCollection
    :visible="showThemeCollection"
    :unlock-score="themeUnlockScore"
    :current-theme="currentThemeName"
    @close="showThemeCollection = false"
    @select="handleThemeSelect"
  />

  <TrainingPanel
    :visible="showTrainingPanel"
    @close="showTrainingPanel = false"
    @select="handleTrainingSelect"
    @custom="openTrainingEditor"
  />

  <TrainingEditor
    :visible="showTrainingEditor"
    @close="showTrainingEditor = false"
    @start="handleCustomTraining"
  />

  <!-- 菜单 -->
  <GameMenu
    v-if="showMenu"
    :mode="gameMode"
    :theme="currentThemeName"
    :ai-enabled="isAIEnabled"
    :paused="isPaused"
    :in-room="multiplayer.isInRoom.value"
    :sound-volume="prefs.soundVolume"
    :sound-muted="prefs.soundMuted"
    @sound-volume="handleSoundVolume"
    @toggle-sound="handleToggleSound"
    @close="closeMenu"
    @resume="resumeFromMenu"
    @restart="restartFromMenu"
    @home="goHome"
    @theme="cycleTheme(1)"
    @ai="handleAIClick"
    @multiplayer="openMultiplayerFromMenu"
    @leaderboard="openLeaderboardFromMenu"
    @themes="openThemeCollection"
  />

  <!-- 排行榜抽屉 -->
  <div v-if="showLeaderboard" class="drawer-scrim" @click="toggleLeaderboard"></div>
  <Leaderboard
    :visible="showLeaderboard"
    :list="leaderboard"
    :sprint-list="sprintLeaderboard"
    :active-tab="leaderboardTab"
    @close="toggleLeaderboard"
    @tab-change="setLeaderboardTab"
  />

  <!-- 结算弹窗 -->
  <GameOverModal
    :visible="showModal"
    :title="modalTitle"
    :score="finalScore"
    :lines="finalLines"
    :timer="finalTimer"
    :stats="finalStats"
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

  <!-- 全局攻击特效层 -->
  <GlobalAttackEffect
    ref="attackEffectRef"
    :garbage-queue-ref="garbageQueueRef"
    :opponent-board-ref="opponentBoardRef"
    :default-color="outgoingColor"
    :paused="isPaused"
  />
</template>

<script setup>
// Vue Tetris App — Redesign v2
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useGameLogic } from './composables/useGameLogic'
import Leaderboard from './components/Leaderboard.vue'
import GameOverModal from './components/GameOverModal.vue'
import MobileControls from './components/MobileControls.vue'
import SeasonBackground from './components/SeasonBackground.vue'
import NextQueue from './components/NextQueue.vue'
import ThemeSwitcher from './components/ThemeSwitcher.vue'
import MultiplayerLobby from './components/MultiplayerLobby.vue'
import GarbageQueue from './components/GarbageQueue.vue'
import OpponentBoard from './components/OpponentBoard.vue'
import GlobalAttackEffect from './components/GlobalAttackEffect.vue'
import ThemeCollection from './components/ThemeCollection.vue'
import TrainingPanel from './components/TrainingPanel.vue'
import TrainingEditor from './components/TrainingEditor.vue'
import HomeScreen from './components/HomeScreen.vue'
import GameMenu from './components/GameMenu.vue'
import { useMultiplayer } from './composables/useMultiplayer'
import { usePreferences } from './composables/usePreferences'
import { MULTIPLAYER_CONFIG, THEME_THRESHOLDS } from './game/config/gameConfig'

const gameCanvas = ref(null)
const nextCanvas = ref(null)
const stageRef = ref(null)
const holdCanvas = ref(null)
const garbageQueueRef = ref(null)
const opponentBoardRef = ref(null)
const attackEffectRef = ref(null)

// 多人游戏状态
const multiplayer = useMultiplayer()
const showMultiplayerLobby = ref(false)

// 页面级状态
const showHome = ref(true)
const showMenu = ref(false)
const showThemeCollection = ref(false)
const showTrainingPanel = ref(false)
const showTrainingEditor = ref(false)

// 本地最佳记录
const RECORDS_KEY = 'tetris.records.v1'
const records = ref({ classicBest: 0, sprintBest: 0, sprintSplits: [] })

const {
  prefs,
  setMode: saveMode,
  setTheme: saveTheme,
  setThemeBest: saveThemeBest,
  setSoundVolume: saveSoundVolume,
  setSoundMuted: saveSoundMuted
} = usePreferences()

const loadRecords = () => {
  try {
    const raw = localStorage.getItem(RECORDS_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    records.value = {
      classicBest: Number(parsed?.classicBest) || 0,
      sprintBest: Number(parsed?.sprintBest) || 0,
      sprintSplits: Array.isArray(parsed?.sprintSplits)
        ? parsed.sprintSplits.slice(0, 4).map((value) => {
            const split = Number(value)
            return Number.isFinite(split) && split > 0 ? split : null
          })
        : []
    }
  } catch (e) {
    // localStorage 不可用时静默降级
  }
}
loadRecords()

const persistRecords = () => {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records.value))
  } catch (e) {
    // ignore
  }
}

// Sprint 分段 PB pace
const sprintSplits = ref([null, null, null, null])
const sprintPace = ref(null)

const resetSprintPace = () => {
  sprintSplits.value = [null, null, null, null]
  sprintPace.value = null
}

const formatPace = (delta) => {
  const sign = delta < 0 ? '−' : '+'
  return `${sign}${(Math.abs(delta) / 1000).toFixed(2)}s`
}

const toggleMultiplayerLobby = () => {
  showMultiplayerLobby.value = !showMultiplayerLobby.value
}

// 设置游戏开始回调：关闭大厅
multiplayer.setOnGameStarting(() => {
  showMultiplayerLobby.value = false
  // 联机固定经典模式，先清掉上一局 Sprint / 训练 HUD
  resetSprintPace()
  prepareMultiplayerStart()
})

// 移动端硬核模式状态
const isHardcoreMode = ref(false)

const handleHardcoreModeChange = (value) => {
  isHardcoreMode.value = value
  showSkillText(value ? '硬核模式' : '普通模式', 0)
}

const handleThemeLock = () => {
  const locked = toggleThemeLock()
  showSkillText(locked ? '特效已锁定' : '特效已解锁', 0)
}

const handleAIClick = () => {
  if (multiplayer.isInRoom.value && MULTIPLAYER_CONFIG.AUTO_DISABLE_AI_IN_ROOM) {
    showSkillText('多人模式下禁用 AI', 2)
    return
  }
  toggleAI()
}

const getComboColor = (c) => {
  // 青 -> 蓝紫 -> 金 -> 橙红，随连击升温
  const colors = [
    '#35e2ff',
    '#4cc9ff',
    '#7c5cff',
    '#a78bfa',
    '#ffcf5c',
    '#ffab5c',
    '#ff5470'
  ]
  return colors[Math.min(c - 2, colors.length - 1)]
}

const handleRestart = () => {
  showMenu.value = false
  showHome.value = false
  if (gameMode.value === 'TRAINING' && trainingDrill.value) {
    restartTraining()
    return
  }
  if (multiplayer.isInRoom.value) {
    // 联机重开回到房间等待，不启动本地单人局
    showModal.value = false
    showMultiplayerLobby.value = true
    multiplayer.errorMessage.value = ''
    return
  }
  logicRestart()
}

const handleLeaveRoom = () => {
  showModal.value = false
  showMultiplayerLobby.value = false

  multiplayer.leaveRoom()
  resetGame()
}

const handleCancelSave = () => {
  logicCancelSave()
  if (multiplayer.isInRoom.value) {
    showMultiplayerLobby.value = true
    multiplayer.errorMessage.value = ''
  }
}

const {
  score, lines, level, combo, isPaused, pauseCountdown, startBtnText,
  leaderboard, sprintLeaderboard, showLeaderboard, leaderboardTab, toggleLeaderboard, setLeaderboardTab,
  showModal, modalTitle, finalScore, finalLines, finalTimer, finalStats, showForm, showSubmitBtn, showRestartBtn,
  playerName, playerMsg, isSubmitting, submitBtnText,
  skillText, showSkill, skillLevel,
  milestoneText, showMilestone, milestoneLevel,
  handleStartBtn, prepareMultiplayerStart, handleRestart: logicRestart, handleCancelSave: logicCancelSave, handleSubmit, resetGame,
  startMobileAction, stopMobileAction,
  toggleThemeLock, cycleTheme, selectTheme, currentThemeName,
  toggleAI, isAIEnabled, inputType,
  previewQueue, bagEndIndex, getDrawStrategy,
  outgoingQueue, incomingQueue, outgoingColor,
  lastAttackAmount, attackTrigger,
  lastTankSendAmount, tankSendTrigger,
  gameMode, gameTimer, gameState,
  themeUnlockScore, isThemeLocked, setThemeBaseline, setPreferredTheme,
  setSoundVolume, setSoundMuted,
  trainingDrill, trainingResult, trainingSpinCount,
  startTraining, restartTraining,
  showSkillText
} = useGameLogic(gameCanvas, nextCanvas, holdCanvas, multiplayer)

// 恢复用户偏好（模式 / 主题）；主题是否可用由解锁进度决定
if (['CLASSIC', 'SPRINT', 'TRAINING'].includes(prefs.value.mode)) {
  gameMode.value = prefs.value.mode
}
setThemeBaseline(Math.max(records.value.classicBest, prefs.value.themeBest))
setPreferredTheme(prefs.value.theme)

// Sprint 分段 PB pace（需等 gameState/lines/gameTimer 初始化后注册）
watch(
  () => gameState.state.value,
  (state) => {
    if (state === 'READY') resetSprintPace()
  }
)

watch(lines, (next, previous) => {
  if (gameMode.value !== 'SPRINT') return
  const from = previous ?? 0
  if (next <= from) {
    if (next === 0) resetSprintPace()
    return
  }

  const checkpoints = [10, 20, 30, 40]
  checkpoints.forEach((checkpoint, index) => {
    if (from < checkpoint && next >= checkpoint && sprintSplits.value[index] == null) {
      const split = Math.round(gameTimer.value)
      sprintSplits.value[index] = split
      const pb = Number(records.value.sprintSplits?.[index])
      if (Number.isFinite(pb) && pb > 0) {
        sprintPace.value = {
          label: `${checkpoint}L`,
          delta: split - pb
        }
      }
    }
  })
})
setSoundVolume(prefs.value.soundVolume)
setSoundMuted(prefs.value.soundMuted)

// Combo 只做一次短反馈，不常驻棋盘
const comboVisible = ref(false)
let comboTimer = null
watch(combo, (value) => {
  if (value > 1) {
    comboVisible.value = true
    clearTimeout(comboTimer)
    comboTimer = setTimeout(() => {
      comboVisible.value = false
    }, 1200)
  } else {
    comboVisible.value = false
  }
})
onUnmounted(() => clearTimeout(comboTimer))

const openThemeCollection = () => {
  showThemeCollection.value = true
}

const handleThemeSelect = (theme) => {
  selectTheme(theme)
  showThemeCollection.value = false
}

const handleSoundVolume = (value) => {
  const volume = Math.min(1, Math.max(0, Number(value) || 0))
  saveSoundVolume(volume)
  setSoundVolume(volume)
}

const handleToggleSound = () => {
  const muted = !prefs.value.soundMuted
  saveSoundMuted(muted)
  setSoundMuted(muted)
}

watch(gameMode, (mode) => {
  saveMode(mode)
  if (mode !== 'SPRINT') resetSprintPace()
})
// 只持久化玩家手动切换的主题（手动切换会自动锁定）；
// 自动解锁时 isThemeLocked 为 false，不会覆盖偏好
watch(currentThemeName, (theme) => {
  if (isThemeLocked.value) {
    setPreferredTheme(theme)
    saveTheme(theme)
  }
})
watch(
  () => records.value.classicBest,
  (best) => setThemeBaseline(Math.max(best, prefs.value.themeBest))
)

const modeLabel = computed(() => {
  if (gameMode.value === 'TRAINING') return '训练'
  return gameMode.value === 'CLASSIC' ? '经典' : '竞速'
})

const trainingFeedback = computed(() => {
  if (!trainingDrill.value) return '等待题目'
  const result = trainingResult.value
  if (!result) return trainingDrill.value.name
  if (!result.spinLabel) return result.rowCount ? `${result.rowCount} LINES` : '无 SPIN'
  const base = result.spinLabel.replace('-spin', '').toUpperCase()
  const lines = result.rowCount ? ` · ${result.rowCount} L` : ' · 0 L'
  return `${base}-SPIN${lines}${result.success ? ' ✓' : ''}`
})

const openTrainingPanel = () => {
  if (gameState.state.value === 'PLAYING') handleStartBtn()
  showTrainingPanel.value = true
}

const handleTrainingSelect = (drill) => {
  showTrainingPanel.value = false
  showHome.value = false
  startTraining(drill)
}

const openTrainingEditor = () => {
  showTrainingPanel.value = false
  showTrainingEditor.value = true
}

const handleCustomTraining = ({ board, piece }) => {
  showTrainingEditor.value = false
  showTrainingPanel.value = false
  showHome.value = false
  startTraining({
    id: 'custom',
    name: '自定义题面',
    goalText: '无目标 · 任意 Spin',
    description: '自定义棋盘',
    board,
    piece,
    goal: null
  })
}

const linesLabel = computed(() =>
  gameMode.value === 'SPRINT' ? `${lines.value} / 40 行` : `${lines.value} 行`
)

const nextTheme = computed(() => {
  const current = score.value
  return THEME_THRESHOLDS.find((t) => t.score > current) || null
})

const themeProgress = computed(() => {
  const target = nextTheme.value
  if (!target) return 100
  const unlocked = [...THEME_THRESHOLDS]
    .filter((t) => t.score <= score.value)
    .sort((a, b) => b.score - a.score)[0]
  const from = unlocked ? unlocked.score : 0
  const span = Math.max(1, target.score - from)
  return Math.min(100, Math.max(0, ((score.value - from) / span) * 100))
})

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
  showSkillText(gameMode.value === 'CLASSIC' ? '经典模式' : '40 行竞速', 0)
}

// ---------- 首页 / 菜单 ----------
const startFromHome = () => {
  if (gameMode.value === 'TRAINING') {
    showTrainingPanel.value = true
    return
  }
  showHome.value = false
  handleStartBtn()
}

const selectMode = (mode) => {
  if (gameMode.value === mode) return
  if (gameState.state.value === 'READY' || gameState.state.value === 'GAMEOVER') {
    gameMode.value = mode
    if (mode === 'TRAINING') showTrainingPanel.value = true
  }
}

const openMenu = () => {
  // 开局倒计时期间不打断
  if (pauseCountdown.value > 0) return
  // 打开菜单时自动暂停，避免“菜单里游戏还在跑”
  if (gameState.state.value === 'PLAYING') {
    handleStartBtn()
  }
  showMenu.value = true
}

const closeMenu = () => {
  showMenu.value = false
}

const resumeFromMenu = () => {
  showMenu.value = false
  if (isPaused.value) handleStartBtn()
}

const goHome = () => {
  showMenu.value = false
  showMultiplayerLobby.value = false
  showModal.value = false
  if (multiplayer.isInRoom.value) {
    multiplayer.leaveRoom()
  }
  resetGame()
  showHome.value = true
}

const restartFromMenu = () => {
  showMenu.value = false
  showHome.value = false
  if (multiplayer.isInRoom.value) {
    // 联机对局中只能回大厅重新准备/开始
    showMultiplayerLobby.value = true
    multiplayer.errorMessage.value = ''
    return
  }
  if (gameMode.value === 'TRAINING' && trainingDrill.value) {
    restartTraining()
    return
  }
  logicRestart()
}

const openMultiplayerFromMenu = () => {
  showMenu.value = false
  toggleMultiplayerLobby()
}

const openLeaderboardFromMenu = () => {
  showMenu.value = false
  toggleLeaderboard()
}

// 键盘：首页 Enter 开始（阻断输入层重复触发）
const onKeyDown = (e) => {
  if (showHome.value) {
    if (e.key === 'Enter' || e.key === 'NumpadEnter') {
      e.preventDefault()
      e.stopImmediatePropagation()
      startFromHome()
    }
    return
  }
  if (showMenu.value && e.key === 'Escape') {
    showMenu.value = false
  }
}

// 游戏真正开始后收起首页
watch(
  () => gameState.state.value,
  (state) => {
    if (state === 'PLAYING') {
      showHome.value = false
      // 短屏从触控区滚回顶部后开局，避免 HUD 停在视口外
      requestAnimationFrame(() => {
        if (stageRef.value) stageRef.value.scrollTop = 0
      })
    }
  }
)

// 联机开局时收起首页
watch(
  () => multiplayer.isGamePlaying.value,
  (playing) => {
    if (playing) showHome.value = false
  }
)

// 结算时记录本地最佳
watch(showModal, (visible) => {
  if (!visible || multiplayer.isInRoom.value) return

  // 任意模式的历史最高分都可以作为主题解锁依据
  if (finalScore.value > prefs.value.themeBest) {
    saveThemeBest(finalScore.value)
    setThemeBaseline(Math.max(records.value.classicBest, finalScore.value))
  }

  if (gameMode.value === 'SPRINT') {
    if (finalLines.value >= 40 && finalTimer.value > 0) {
      if (!records.value.sprintBest || finalTimer.value < records.value.sprintBest) {
        const splits = sprintSplits.value.map((value) => (value == null ? null : Math.round(value)))
        if (splits[3] == null) splits[3] = Math.round(finalTimer.value)
        records.value = {
          ...records.value,
          sprintBest: Math.round(finalTimer.value),
          sprintSplits: splits
        }
        persistRecords()
      }
    }
    return
  }
  if (finalScore.value > records.value.classicBest) {
    records.value = { ...records.value, classicBest: finalScore.value }
    persistRecords()
  }
})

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
  window.addEventListener('keydown', onKeyDown, true)

  if (multiplayer) {
    multiplayer.setOnGameEnd(() => {
      showMultiplayerLobby.value = false
    })
  }
})

onUnmounted(() => {
  document.removeEventListener('contextmenu', preventContextMenu)
  window.removeEventListener('keydown', onKeyDown, true)
})
</script>
