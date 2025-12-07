<template>
  <div class="container">
    <!-- 左侧：游戏主区域 -->
    <div class="game-area">
      <div class="game-board">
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

      <!-- 移动端主题切换按钮 -->
      <div class="theme-switch-btn mobile-only" 
           @touchstart="handleThemeTouchStart"
           @touchmove="handleThemeTouchMove"
           @touchend="handleThemeTouchEnd"
           @click="cycleTheme">
        <div class="theme-roller">
          <div class="theme-item prev">{{ prevThemeName }}</div>
          <div class="theme-item current">{{ currentThemeName }}</div>
          <div class="theme-item next">{{ nextThemeName }}</div>
        </div>
      </div>

      <div class="box controls-box">
        <h3>操作说明</h3>
        <div v-if="inputType === 'keyboard'">
          <p>← → : 移动</p>
          <p>↑ / X : 顺时针旋转</p>
          <p>Z : 逆时针旋转</p>
          <p>A : 180度旋转</p>
          <p>↓ : 加速下落</p>
          <p>空格 : 直接落底</p>
          <p>C / Shift : 暂存</p>
          <p>L : 锁定/解锁特效</p>
          <p>T : 切换主题</p>
          <p>P / Enter : 暂停/开始</p>
        </div>
        <div v-else>
          <p>十字键 / 摇杆 : 移动</p>
          <p>B / RB / ↑ : 顺时针旋转</p>
          <p>X / LB : 逆时针旋转</p>
          <p>↓ : 加速下落</p>
          <p>A / RT : 直接落底</p>
          <p>Y / LT : 暂存</p>
          <p>Select (长按) : 锁定特效</p>
          <p>Select (短按) : 切换主题</p>
          <p>Start : 暂停/开始</p>
        </div>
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
      <!-- 左侧暂存按钮 -->
      <button class="btn-control hold bracket-btn left-bracket" 
        :class="{ 'active': activeButtons['hold'] }"
        @touchstart="handleTouchStart('hold', null, $event)" 
        @touchend="handleTouchEnd('hold', $event)"
        @touchcancel="handleTouchEnd('hold', $event)"
      >⇄</button>

      <div class="d-pad" :class="{ 'hardcore-mode': isHardcoreMode }">
        <button class="btn-control rotate-ccw" 
          :class="{ 'hidden': !isHardcoreMode, 'active': activeButtons['rotateCCW'] }"
          @touchstart="handleTouchStart('rotateCCW', null, $event)" 
          @touchend="handleTouchEnd('rotateCCW', $event)"
          @touchcancel="handleTouchEnd('rotateCCW', $event)"
        >↺</button>
        
        <button class="btn-control up" 
          :class="{ 'active': activeButtons['up'] }"
          @touchstart="handleTouchStart('rotate', 'up', $event)" 
          @touchend="handleTouchEnd('up', $event)"
          @touchcancel="handleTouchEnd('up', $event)"
        >↑</button>

        <button class="btn-control rotate-cw" 
          :class="{ 'hidden': !isHardcoreMode, 'active': activeButtons['rotateCW'] }"
          @touchstart="handleTouchStart('rotateCW', null, $event)" 
          @touchend="handleTouchEnd('rotateCW', $event)"
          @touchcancel="handleTouchEnd('rotateCW', $event)"
        >↻</button>

        <button class="btn-control left" 
          :class="{ 'active': activeButtons['left'] }"
          @touchstart="handleTouchStart('left', null, $event)" 
          @touchend="handleTouchEnd('left', $event)"
          @touchcancel="handleTouchEnd('left', $event)"
        >←</button>
        <button class="btn-control right" 
          :class="{ 'active': activeButtons['right'] }"
          @touchstart="handleTouchStart('right', null, $event)" 
          @touchend="handleTouchEnd('right', $event)"
          @touchcancel="handleTouchEnd('right', $event)"
        >→</button>
        
        <button class="btn-control rotate-180 left-side" 
          :class="{ 'hidden': !isHardcoreMode, 'active': activeButtons['rotate180_left'] }"
          @touchstart="handleTouchStart('rotate180', 'rotate180_left', $event)" 
          @touchend="handleTouchEnd('rotate180_left', $event)"
          @touchcancel="handleTouchEnd('rotate180_left', $event)"
        >↶</button>

        <button class="btn-control down" 
          :class="{ 'active': activeButtons['down'] }"
          @touchstart="handleTouchStart('drop', 'down', $event)" 
          @touchend="handleTouchEnd('down', $event)"
          @touchcancel="handleTouchEnd('down', $event)"
        >↓</button>

        <button class="btn-control rotate-180 right-side" 
          :class="{ 'hidden': !isHardcoreMode, 'active': activeButtons['rotate180_right'] }"
          @touchstart="handleTouchStart('rotate180', 'rotate180_right', $event)" 
          @touchend="handleTouchEnd('rotate180_right', $event)"
          @touchcancel="handleTouchEnd('rotate180_right', $event)"
        >↷</button>

        <!-- 中心切换按钮 -->
        <button class="btn-control center-switch" 
          @touchstart="handleCenterTouchStart" 
          @touchend="handleCenterTouchEnd"
          @mousedown="handleCenterTouchStart"
          @mouseup="handleCenterTouchEnd"
          @mouseleave="handleCenterTouchEnd"
        >
          <span class="switch-icon">▢</span>
        </button>
      </div>

      <!-- 右侧硬降按钮 -->
      <button class="btn-control hard-drop bracket-btn right-bracket" 
        :class="{ 'active': activeButtons['hardDrop'] }"
        @touchstart="handleTouchStart('hardDrop', null, $event)" 
        @touchend="handleTouchEnd('hardDrop', $event)"
        @touchcancel="handleTouchEnd('hardDrop', $event)"
      >⤓</button>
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

const handleTouchStart = (action, btnKey, event) => {
  // 兼容处理：如果第二个参数是事件对象（当 btnKey 为 null 或未传时）
  let e = event
  // 如果模板中只传了一个参数 handleTouchStart('action')，那么 btnKey 可能是 undefined，event 也是 undefined
  // 如果模板传了 handleTouchStart('action', null, $event)，那么 btnKey 是 null，event 是 $event
  
  if (e && e.cancelable) {
    e.preventDefault()
  }
  
  const key = btnKey || action
  activeButtons.value[key] = true
  startMobileAction(action)
}

const handleTouchEnd = (btnKey, event) => {
  if (event && event.cancelable) {
    event.preventDefault()
  }
  if (btnKey) {
    activeButtons.value[btnKey] = false
  }
  // 传递具体的动作名称，以便 InputManager 只停止该动作
  // 注意：这里我们需要从 btnKey 反推 action，或者直接传递 action
  // 但由于 handleTouchEnd 只接收 btnKey，我们需要确保 btnKey 能够映射回 action
  // 实际上，startMobileAction 接收的是 action，而 handleTouchStart 接收 (action, btnKey)
  // 我们可以简单地约定：如果 btnKey 是 'left', 'right', 'down' 等，它们本身就是 action
  // 如果是 'up' -> 'rotate' (但 rotate 不支持长按，所以无所谓)
  
  // 更好的做法是：handleTouchEnd 也接收 action 参数
  // 但为了最小化修改模板，我们利用 btnKey 通常等于 action 的事实
  // 特殊情况：'up' -> 'rotate', 'down' -> 'drop'
  
  let action = btnKey
  if (btnKey === 'up') action = 'rotate'
  if (btnKey === 'down') action = 'drop'
  if (btnKey === 'rotateCW') action = 'rotateCW'
  if (btnKey === 'rotateCCW') action = 'rotateCCW'
  if (btnKey === 'rotate180_left') action = 'rotate180'
  if (btnKey === 'rotate180_right') action = 'rotate180'
  
  stopMobileAction(action)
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
  getRankByScore, toggleThemeLock, cycleTheme, currentThemeName,
  inputType
} = useGameLogic(gameCanvas, nextCanvas, holdCanvas)

// 主题滚轮逻辑
const prevThemeName = ref('')
const nextThemeName = ref('')
const touchStartY = ref(0)
const isSwiping = ref(false)

// 计算前后主题名
import { THEME_THRESHOLDS } from './game/config/gameConfig'

const updateThemeNames = () => {
  const unlockedThemes = [...THEME_THRESHOLDS]
    .sort((a, b) => a.score - b.score)
    .filter(t => score.value >= t.score)
    .map(t => t.theme)
  
  if (unlockedThemes.length === 0) {
    prevThemeName.value = ''
    nextThemeName.value = ''
    return
  }

  const currentIndex = unlockedThemes.indexOf(currentThemeName.value)
  if (currentIndex === -1) return

  // 逻辑：如果只有一个主题，上下都为空
  if (unlockedThemes.length === 1) {
    prevThemeName.value = ''
    nextThemeName.value = ''
    return
  }

  // 逻辑：循环列表
  // 上一个：如果是第一个，则上一个是最后一个
  const prevIndex = (currentIndex - 1 + unlockedThemes.length) % unlockedThemes.length
  // 下一个：如果是最后一个，则下一个是第一个
  const nextIndex = (currentIndex + 1) % unlockedThemes.length

  prevThemeName.value = unlockedThemes[prevIndex]
  nextThemeName.value = unlockedThemes[nextIndex]
}

// 监听当前主题变化，更新前后主题名
import { watch } from 'vue'
watch(currentThemeName, updateThemeNames)
watch(score, updateThemeNames) // 分数变化可能解锁新主题

// 初始化时立即计算一次
onMounted(() => {
  // 稍微延迟一下，确保 score 和 currentThemeName 已初始化
  setTimeout(updateThemeNames, 100)
})

const handleThemeTouchStart = (e) => {
  touchStartY.value = e.touches[0].clientY
  isSwiping.value = false
}

const handleThemeTouchMove = (e) => {
  const deltaY = e.touches[0].clientY - touchStartY.value
  if (Math.abs(deltaY) > 10) {
    isSwiping.value = true
    e.preventDefault() // 阻止页面滚动
  }
}

const handleThemeTouchEnd = (e) => {
  if (!isSwiping.value) return // 如果只是点击，由 click 事件处理

  const deltaY = e.changedTouches[0].clientY - touchStartY.value
  if (Math.abs(deltaY) > 30) {
    // 触发切换：上滑(deltaY < 0)下一个，下滑(deltaY > 0)上一个
    const direction = deltaY > 0 ? -1 : 1
    cycleTheme(direction)
  }
}

const centerBtnTimer = ref(null)

const handleCenterTouchStart = (event) => {
  // 阻止默认行为，防止触发点击和模拟的鼠标事件
  if (event && event.cancelable) event.preventDefault() 
  
  if (centerBtnTimer.value) clearTimeout(centerBtnTimer.value)
  
  centerBtnTimer.value = setTimeout(() => {
    // 长按触发：锁定/解锁特效
    const locked = toggleThemeLock()
    
    // 显示提示
    encouragementText.value = locked ? '特效已锁定' : '特效已解锁'
    encouragementLevel.value = 1
    showEncouragement.value = true
    setTimeout(() => showEncouragement.value = false, 2000)
    
    centerBtnTimer.value = null // 标记为已处理长按
  }, 800)
}

const handleCenterTouchEnd = (event) => {
  if (event && event.cancelable) event.preventDefault()
  
  if (centerBtnTimer.value) {
    // 定时器还在，说明是短按
    clearTimeout(centerBtnTimer.value)
    centerBtnTimer.value = null
    // 触发原本的点击功能
    toggleHardcoreMode()
  }
}

// 禁止右键菜单（防止移动端长按弹出菜单）
const preventContextMenu = (e) => {
  e.preventDefault()
}

// 全局触摸结束处理（防止按钮卡死）
const handleGlobalTouchEnd = (e) => {
  // 检查是否有激活的按钮
  const hasActive = Object.values(activeButtons.value).some(v => v)
  if (hasActive) {
    // 重置所有按钮状态
    activeButtons.value = {}
    // 停止所有移动端动作
    stopMobileAction(null)
  }
}

onMounted(() => {
  document.addEventListener('contextmenu', preventContextMenu)
  window.addEventListener('touchend', handleGlobalTouchEnd)
  window.addEventListener('mouseup', handleGlobalTouchEnd)
})

onUnmounted(() => {
  document.removeEventListener('contextmenu', preventContextMenu)
  window.removeEventListener('touchend', handleGlobalTouchEnd)
  window.removeEventListener('mouseup', handleGlobalTouchEnd)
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
