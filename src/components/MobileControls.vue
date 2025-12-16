<template>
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
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const emit = defineEmits(['startAction', 'stopAction', 'toggleThemeLock', 'toggleAI', 'hardcoreModeChange'])

// 移动端控制模式：普通 vs 硬核
const isHardcoreMode = ref(false)
const toggleHardcoreMode = () => {
  isHardcoreMode.value = !isHardcoreMode.value
  emit('hardcoreModeChange', isHardcoreMode.value)
}

// 长按检测相关
const LONG_PRESS_DURATION = 800 // 长按阈值 (ms)
const longPressTimer = ref(null)
const isLongPressTriggered = ref(false)

// 按钮激活状态管理
const activeButtons = ref({})

const handleTouchStart = (action, btnKey, event) => {
  let e = event
  if (e && e.cancelable) {
    e.preventDefault()
  }
  
  const key = btnKey || action
  activeButtons.value[key] = true

  // 特殊处理：180度旋转按钮的长按逻辑 (用于切换 AI)
  if (action === 'rotate180') {
    isLongPressTriggered.value = false
    longPressTimer.value = setTimeout(() => {
      // 长按触发 AI 切换
      isLongPressTriggered.value = true
      emit('toggleAI')
      // 震动反馈
      if (navigator.vibrate) navigator.vibrate(50)
    }, LONG_PRESS_DURATION)
  } else {
    // 普通按钮直接触发动作
    emit('startAction', action)
  }
}

const handleTouchEnd = (btnKey, event) => {
  if (event && event.cancelable) {
    event.preventDefault()
  }
  if (btnKey) {
    activeButtons.value[btnKey] = false
  }

  // 清除长按定时器
  if (longPressTimer.value) {
    clearTimeout(longPressTimer.value)
    longPressTimer.value = null
  }
  
  let action = btnKey
  if (btnKey === 'up') action = 'rotate'
  if (btnKey === 'down') action = 'drop'
  if (btnKey === 'rotateCW') action = 'rotateCW'
  if (btnKey === 'rotateCCW') action = 'rotateCCW'
  
  if (btnKey === 'rotate180_left' || btnKey === 'rotate180_right') {
      action = 'rotate180'
      // 如果是 180度旋转按钮，且未触发长按，则触发普通点击
      if (!isLongPressTriggered.value) {
          emit('startAction', 'rotate180')
      }
      // 无论是否长按，都要停止动作
      emit('stopAction', 'rotate180')
      return
  }
  
  emit('stopAction', action)
}

const centerBtnTimer = ref(null)

const handleCenterTouchStart = (event) => {
  if (event && event.cancelable) event.preventDefault() 
  
  if (centerBtnTimer.value) clearTimeout(centerBtnTimer.value)
  
  centerBtnTimer.value = setTimeout(() => {
    // 长按触发：锁定/解锁特效
    emit('toggleThemeLock')
    centerBtnTimer.value = null 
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

// 禁止右键菜单
const preventContextMenu = (e) => {
  e.preventDefault()
}

// 全局触摸结束处理
const handleGlobalTouchEnd = (e) => {
  const hasActive = Object.values(activeButtons.value).some(v => v)
  if (hasActive) {
    activeButtons.value = {}
    emit('stopAction', null)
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
