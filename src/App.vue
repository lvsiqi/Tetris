<template>
  <div class="container">
    <!-- 左侧：游戏主区域 -->
    <div class="game-area">
      <canvas ref="gameCanvas" width="300" height="660"></canvas>
      <div v-if="combo > 1" class="combo-display" :key="combo">
        <span class="combo-count">{{ combo }}</span> 连击!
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
        <p>↑ : 旋转</p>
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
            <label for="player-name">你的名字:</label>
            <input v-model="playerName" type="text" placeholder="输入名字" maxlength="10">
          </div>
          <div class="form-group">
            <label for="player-msg">留下一句话 (限30字):</label>
            <input v-model="playerMsg" type="text" placeholder="例如：无敌是多么寂寞" maxlength="30">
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
        <button class="btn-control up" 
          @touchstart.prevent="startMobileAction('rotate')" 
          @touchend.prevent="stopMobileAction"
          @touchcancel.prevent="stopMobileAction"
        >↑</button>
        <button class="btn-control left" 
          @touchstart.prevent="startMobileAction('left')" 
          @touchend.prevent="stopMobileAction"
          @touchcancel.prevent="stopMobileAction"
        >←</button>
        <button class="btn-control right" 
          @touchstart.prevent="startMobileAction('right')" 
          @touchend.prevent="stopMobileAction"
          @touchcancel.prevent="stopMobileAction"
        >→</button>
        <button class="btn-control down" 
          @touchstart.prevent="startMobileAction('drop')" 
          @touchend.prevent="stopMobileAction"
          @touchcancel.prevent="stopMobileAction"
        >↓</button>
      </div>
      <div class="action-pad">
        <button class="btn-control hold" @touchstart.prevent="startMobileAction('hold')">⇄</button>
        <button class="btn-control hard-drop" @touchstart.prevent="startMobileAction('hardDrop')">⤓</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { TetrisEngine } from './game/TetrisEngine'
import { initUser, checkUsername, createUser, updateUser, getLeaderboard, getCurrentUser } from './api/userScore'

const gameCanvas = ref(null)
const nextCanvas = ref(null)
const holdCanvas = ref(null)
let engine = null

// 移动端控制逻辑
let touchInterval = null
let touchTimeout = null

function startMobileAction(action) {
  if (!engine || engine.isGameOver) return
  
  // 立即执行一次
  performAction(action)
  
  // 硬降落和暂存不需要长按重复
  if (action === 'hardDrop' || action === 'hold') return

  // 清除之前的定时器
  stopMobileAction()

  // 设置长按重复 (延迟200ms后，每80ms重复一次)
  touchTimeout = setTimeout(() => {
    touchInterval = setInterval(() => {
      performAction(action)
    }, 80)
  }, 200)
}

function stopMobileAction() {
  if (touchTimeout) {
    clearTimeout(touchTimeout)
    touchTimeout = null
  }
  if (touchInterval) {
    clearInterval(touchInterval)
    touchInterval = null
  }
}

function performAction(action) {
  if (!engine || engine.isGameOver) return
  
  // 简单的震动反馈
  if (navigator.vibrate) navigator.vibrate(10)

  switch(action) {
    case 'left': engine.move(-1); break;
    case 'right': engine.move(1); break;
    case 'rotate': engine.rotate(); break;
    case 'drop': engine.drop(true); break;
    case 'hardDrop': engine.hardDrop(); break;
    case 'hold': engine.hold(); break;
  }
}


// 游戏状态
const score = ref(0)
const lines = ref(0)
const level = ref(1)
const combo = ref(0)
const isPaused = ref(false)
const startBtnText = ref('开始游戏')

// 排行榜
const leaderboard = ref([])

// 模态框状态
const showModal = ref(false)
const modalTitle = ref('游戏结束')
const finalScore = ref(0)
const showForm = ref(false)
const showSubmitBtn = ref(false)
const showRestartBtn = ref(false)
const playerName = ref('')
const playerMsg = ref('')
const isSubmitting = ref(false)
const submitBtnText = ref('保存记录')

// 排行榜显示状态
const showLeaderboard = ref(false)

// 初始化
onMounted(() => {
  // 并行执行初始化，不阻塞游戏加载
  initUser()
  refreshLeaderboard()

  engine = new TetrisEngine(gameCanvas.value, nextCanvas.value, holdCanvas.value, {
    onScore: (stats) => {
      score.value = stats.score
      lines.value = stats.lines
      level.value = stats.level
      
      // 如果连击数变化，更新连击显示
      if (stats.combo !== undefined) {
        combo.value = stats.combo
        
        // 如果连击中断，延迟一小会儿再隐藏，避免闪烁
        if (stats.combo === 0) {
          setTimeout(() => {
            if (combo.value === 0) { // 再次确认，防止快速连击被覆盖
               // 实际上 combo.value 已经是 0 了，Vue 会自动处理 v-if
            }
          }, 100)
        }
      }
    },
    onGameOver: (final) => {
      finalScore.value = final
      handleGameOver(final)
    }
  })

  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
})

async function refreshLeaderboard() {
  leaderboard.value = await getLeaderboard()
}

function toggleLeaderboard() {
  showLeaderboard.value = !showLeaderboard.value
}

function handleStartBtn() {
  if (engine.isGameOver) {
    startGame()
  } else if (!engine.animationId && !engine.isPaused) {
    // 还没开始
    startGame()
  } else {
    // 暂停/继续
    isPaused.value = engine.pause()
    startBtnText.value = isPaused.value ? '继续游戏' : '暂停游戏'
    document.activeElement.blur()
  }
}

function startGame() {
  if (engine.sound) engine.sound.init()
  engine.start()
  startBtnText.value = '暂停游戏'
  // 移除焦点防止空格触发按钮
  document.activeElement.blur()
}

function handleKeydown(e) {
  if (showModal.value) return
  
  // 阻止方向键和空格键的默认滚动行为
  if ([32, 37, 38, 39, 40].includes(e.keyCode)) {
    e.preventDefault()
  }
  
  if (e.keyCode === 80) { // P
    if (engine.isGameOver) return
    isPaused.value = engine.pause()
    startBtnText.value = isPaused.value ? '继续游戏' : '暂停游戏'
    return
  }

  if (engine.isPaused || engine.isGameOver) return

  if (e.keyCode === 37) engine.move(-1)
  else if (e.keyCode === 39) engine.move(1)
  else if (e.keyCode === 40) engine.drop(true)
  else if (e.keyCode === 38) engine.rotate()
  else if (e.keyCode === 32) engine.hardDrop()
  else if (e.keyCode === 67 || e.keyCode === 16) engine.hold() // C or Shift
}

async function handleGameOver(scoreVal) {
  showModal.value = true
  showForm.value = false
  showSubmitBtn.value = false
  showRestartBtn.value = false
  modalTitle.value = '计算中...'

  const user = getCurrentUser()
  
  if (user) {
    // 老用户
    if (scoreVal > user.score) {
      modalTitle.value = '正在更新分数...'
      const success = await updateUser(scoreVal)
      if (success) {
        modalTitle.value = '新纪录已保存！'
        user.score = scoreVal
        refreshLeaderboard()
      } else {
        modalTitle.value = '分数更新失败'
      }
    } else {
      modalTitle.value = '游戏结束'
    }
    showRestartBtn.value = true
  } else {
    // 新用户
    if (scoreVal > 0) {
      modalTitle.value = '创造新纪录！'
      showForm.value = true
      showSubmitBtn.value = true
      playerName.value = ''
      playerMsg.value = ''
    } else {
      modalTitle.value = '游戏结束'
      showRestartBtn.value = true
    }
  }
}

async function handleSubmit() {
  if (!playerName.value.trim()) {
    alert('请输入名字')
    return
  }

  isSubmitting.value = true
  submitBtnText.value = '检查中...'

  const isDup = await checkUsername(playerName.value)
  if (isDup) {
    alert('名字已被占用')
    isSubmitting.value = false
    submitBtnText.value = '保存记录'
    return
  }

  submitBtnText.value = '保存中...'
  const success = await createUser(playerName.value, playerMsg.value || '无言以对', finalScore.value)
  
  if (success) {
    modalTitle.value = '注册成功'
    showForm.value = false
    showSubmitBtn.value = false
    showRestartBtn.value = true
    refreshLeaderboard()
  } else {
    alert('保存失败')
  }
  
  isSubmitting.value = false
  submitBtnText.value = '保存记录'
}

function handleRestart() {
  showModal.value = false
  startGame()
}

function handleCancelSave() {
  if (showForm.value) {
    // 放弃保存，切换到普通结束状态
    showForm.value = false
    showSubmitBtn.value = false
    showRestartBtn.value = true
    modalTitle.value = '游戏结束'
  } else {
    // 如果本来就不是保存状态，点击叉号关闭弹窗
    showModal.value = false
    startBtnText.value = '重新开始'
  }
}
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
