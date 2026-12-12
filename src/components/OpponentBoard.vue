<template>
  <div
    class="opponent-board-container"
    v-if="visible && opponentSnapshot"
    :style="containerStyle"
    :class="{ 'is-dragging': isDragging, 'is-minimized': isMinimized }"
    @mousedown="onPointerDown"
    @touchstart="onPointerDown"
  >
    <!-- 最小化状态：小圆点 -->
    <div v-if="isMinimized" class="minimized-dot">
      <div class="dot-inner"></div>
      <div class="dot-pulse"></div>
    </div>

    <!-- 完整视图 -->
    <template v-if="!isMinimized">
      <!-- 拖拽把手 -->
      <div class="drag-grip" aria-hidden="true">⠿</div>

      <!-- 头部信息 -->
      <div class="board-header">
        <div class="opponent-info">
          <span class="opponent-name">{{ opponentName || '对手' }}</span>
          <span class="opponent-score">{{ formatScore(opponentSnapshot.score) }}</span>
        </div>
        <div class="opponent-stats">
          <span class="stat-chip">LV.{{ opponentSnapshot.level }}</span>
          <span class="stat-chip">{{ opponentSnapshot.lines }}</span>
          <span v-if="opponentSnapshot.combo > 0" class="stat-chip combo">×{{ opponentSnapshot.combo }}</span>
        </div>
      </div>

    <!-- 棋盘区域（带槽位） -->
    <div class="board-game-area">
      <!-- 左侧：接收槽 (对手接收的攻击) - 分段显示 -->
      <div ref="incomingQueueRef" class="mini-queue left-queue">
        <div class="mini-tank">
          <!-- 分段显示垃圾行状态 -->
          <div class="mini-segments">
            <div
              v-for="(garbage, index) in sortedIncomingQueue"
              :key="index"
              class="mini-segment"
              :class="garbage.status"
              :style="getIncomingSegmentStyle(garbage)"
            >
              <div v-if="garbage.status === 'active'" class="mini-pulse"></div>
            </div>
          </div>

          <!-- 总数标签 -->
          <div v-if="incomingTotal > 0" class="mini-label-overlay">
            <span class="mini-label-text">{{ incomingTotal }}</span>
          </div>
        </div>
      </div>

      <!-- 中间：Canvas 棋盘 -->
      <div class="board-canvas-wrapper">
        <canvas
          ref="boardCanvas"
          :width="canvasWidth"
          :height="canvasHeight"
        ></canvas>
      </div>

      <!-- 右侧：发送槽 (对手发送的攻击) -->
      <div class="mini-queue right-queue">
        <div class="mini-tank">
          <div
            v-if="opponentSnapshot.outgoingGarbage > 0"
            class="mini-fill outgoing"
            :style="{
              height: Math.min((opponentSnapshot.outgoingGarbage / 20) * 100, 100) + '%',
              background: outgoingGradient
            }"
          >
            <span class="mini-value">{{ opponentSnapshot.outgoingGarbage }}</span>
          </div>
        </div>
      </div>
    </div>
    </template>
  </div>
</template>

<script>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { COLS, ROWS, COLORS } from '../game/config/constants'

export default {
  name: 'OpponentBoard',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    opponentSnapshot: {
      type: Object,
      default: null
    },
    opponentName: {
      type: String,
      default: '对手'
    },
    scale: {
      type: Number,
      default: 0.4  // 缩放比例，0.4 表示原大小的 40%
    }
  },
  setup(props) {
    const boardCanvas = ref(null)
    const incomingQueueRef = ref(null)
    const BLOCK_SIZE = 30  // 提高基础方块大小，获得更好的渲染质量

    // Canvas 尺寸（使用 computed）
    const scaledBlockSize = computed(() => BLOCK_SIZE * props.scale)
    const canvasWidth = computed(() => COLS * scaledBlockSize.value)
    const canvasHeight = computed(() => ROWS * scaledBlockSize.value)

    // ========== 最小化功能 ==========
    // 横屏手机空间紧张，默认折叠成小圆点，避免压住触控区
    const isMinimized = ref(
      window.innerWidth > window.innerHeight && window.innerHeight <= 540
    )

    // ========== 拖拽功能 ==========
    const isDragging = ref(false)
    const hasDragged = ref(false)  // 标记是否发生了实际拖拽（用于区分点击和拖拽）
    // 使用 translate 偏移量而不是绝对位置，避免 transform scale 导致的坐标问题
    const dragTranslate = ref({ x: 0, y: 0 })
    const dragStartMouse = ref({ x: 0, y: 0 })
    const dragStartTranslate = ref({ x: 0, y: 0 })
    const initialRect = ref(null) // 元素的初始位置（无偏移时）
    const mobileQuery = window.matchMedia('(max-width: 899px), (pointer: coarse)')
    const isMobile = ref(mobileQuery.matches)

    // 监听窗口大小变化，更新移动端状态
    const updateIsMobile = () => {
      isMobile.value = mobileQuery.matches
      // 窗口大小变化时重置初始位置记录
      initialRect.value = null
      // 旋转到横屏时自动折叠，避免压住底部触控区
      if (window.innerWidth > window.innerHeight && window.innerHeight <= 540) {
        isMinimized.value = true
      }
    }

    // 容器样式：合并 translate（拖拽）和 scale（移动端缩放）
    const containerStyle = computed(() => {
      const transforms = []

      // 拖拽偏移
      if (dragTranslate.value.x !== 0 || dragTranslate.value.y !== 0) {
        transforms.push(`translate(${dragTranslate.value.x}px, ${dragTranslate.value.y}px)`)
      }

      // 移动端缩放（必须放在 translate 后面，这样 translate 的值不会被缩放影响）
      if (isMobile.value) {
        transforms.push('scale(0.6)')
      }

      if (transforms.length > 0) {
        return {
          transform: transforms.join(' '),
          transformOrigin: isMobile.value ? 'top right' : undefined
        }
      }
      return {}
    })

    // 统一的指针按下事件处理
    const onPointerDown = (e) => {
      // 只有在事件可取消时才调用 preventDefault，避免滚动时的警告
      if (e.cancelable) {
        e.preventDefault()
      }
      e.stopPropagation()

      hasDragged.value = false  // 重置拖拽标记

      const clientX = e.touches ? e.touches[0].clientX : e.clientX
      const clientY = e.touches ? e.touches[0].clientY : e.clientY

      const container = e.currentTarget
      const rect = container.getBoundingClientRect()

      // 记录元素初始位置（减去当前偏移得到原始位置）
      if (!initialRect.value) {
        initialRect.value = {
          left: rect.left - dragTranslate.value.x,
          top: rect.top - dragTranslate.value.y,
          width: rect.width,
          height: rect.height
        }
      } else {
        // 更新尺寸（窗口可能调整过）
        initialRect.value.width = rect.width
        initialRect.value.height = rect.height
      }

      // 记录拖拽开始时的鼠标位置和当前偏移量
      dragStartMouse.value = { x: clientX, y: clientY }
      dragStartTranslate.value = { x: dragTranslate.value.x, y: dragTranslate.value.y }

      isDragging.value = true

      // 添加全局事件监听
      document.addEventListener('mousemove', onPointerMove)
      document.addEventListener('mouseup', onPointerUp)
      document.addEventListener('touchmove', onPointerMove, { passive: false })
      document.addEventListener('touchend', onPointerUp)
    }

    // 指针移动事件
    const onPointerMove = (e) => {
      if (!isDragging.value) return
      e.preventDefault()

      const clientX = e.touches ? e.touches[0].clientX : e.clientX
      const clientY = e.touches ? e.touches[0].clientY : e.clientY

      // 计算鼠标移动的距离
      const deltaX = clientX - dragStartMouse.value.x
      const deltaY = clientY - dragStartMouse.value.y

      // 如果移动距离超过阈值（8px），标记为已拖拽
      if (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8) {
        hasDragged.value = true
      }

      // 新的偏移量 = 开始时的偏移 + 移动距离
      let newX = dragStartTranslate.value.x + deltaX
      let newY = dragStartTranslate.value.y + deltaY

      // 边界限制
      if (initialRect.value) {
        const { left: initLeft, top: initTop, width: cw, height: ch } = initialRect.value

        // 计算元素实际位置（初始位置 + 偏移）后的边界
        const minX = -initLeft
        const maxX = window.innerWidth - cw - initLeft
        const minY = -initTop
        const maxY = window.innerHeight - ch - initTop

        newX = Math.max(minX, Math.min(newX, maxX))
        newY = Math.max(minY, Math.min(newY, maxY))
      }

      dragTranslate.value = { x: newX, y: newY }
    }

    // 指针松开事件
    const onPointerUp = () => {
      // 如果没有发生拖拽，说明是点击，切换最小化状态
      if (!hasDragged.value) {
        isMinimized.value = !isMinimized.value
        // 最小化/展开后重置 initialRect，因为尺寸会变化
        initialRect.value = null
      }

      isDragging.value = false

      // 移除全局事件监听
      document.removeEventListener('mousemove', onPointerMove)
      document.removeEventListener('mouseup', onPointerUp)
      document.removeEventListener('touchmove', onPointerMove)
      document.removeEventListener('touchend', onPointerUp)
    }

    /**
     * 格式化分数
     */
    const formatScore = (score) => {
      if (!score) return '0'
      return score.toString()
    }

    const MAX_CAPACITY = 20 // 最大容量

    /**
     * 计算接收槽总数
     */
    const incomingTotal = computed(() => {
      if (!props.opponentSnapshot || !props.opponentSnapshot.incomingQueue) {
        return props.opponentSnapshot?.incomingGarbage || 0
      }
      return props.opponentSnapshot.incomingQueue.reduce((sum, g) => sum + g.amount, 0)
    })

    /**
     * 排序后的接收队列（反转以从下往上堆叠）
     */
    const sortedIncomingQueue = computed(() => {
      if (!props.opponentSnapshot || !props.opponentSnapshot.incomingQueue) {
        return []
      }
      return [...props.opponentSnapshot.incomingQueue].reverse()
    })

    /**
     * 获取接收槽分段样式
     * 两阶段状态机：pending(待激活) → active(已激活)
     */
    const getIncomingSegmentStyle = (garbage) => {
      const height = (garbage.amount / MAX_CAPACITY) * 100
      // 两阶段状态机
      let color = '#ffaa00' // 待激活 (Pending) - 橙黄色
      let opacity = 0.8

      if (garbage.status === 'active') {
        color = '#ff0044' // 已激活 (Active) - 红色
        opacity = 1.0
      }

      return {
        height: `${height}%`,
        '--segment-color': color,
        background: color,
        opacity: opacity,
        boxShadow: `0 0 8px ${color}`
      }
    }

    /**
     * 发送槽颜色渐变（TETR.IO 风格）
     */
    const outgoingGradient = computed(() => {
      if (!props.opponentSnapshot || !props.opponentSnapshot.outgoingGarbage) {
        return 'linear-gradient(to top, #00f2ff88, #00f2ff)'
      }
      const amount = props.opponentSnapshot.outgoingGarbage
      let color = '#00f2ff' // 青色 (0-3行)
      if (amount >= 12) color = '#ff0033' // 红色 (12行以上)
      else if (amount >= 8) color = '#ff6600' // 橙色 (8-11行)
      else if (amount >= 4) color = '#ffcc00' // 黄色 (4-7行)

      return `linear-gradient(to top, ${color}88, ${color})`
    })

    /**
     * 渲染棋盘快照
     */
    const renderSnapshot = () => {
      if (!boardCanvas.value || !props.opponentSnapshot) return

      const canvas = boardCanvas.value
      const ctx = canvas.getContext('2d')
      const blockSize = scaledBlockSize.value  // 🔧 修复：使用 .value 获取计算属性值

      // 清空画布
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // 绘制背景网格
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)'
      ctx.lineWidth = 1
      for (let row = 0; row <= ROWS; row++) {
        ctx.beginPath()
        ctx.moveTo(0, row * blockSize)
        ctx.lineTo(COLS * blockSize, row * blockSize)
        ctx.stroke()
      }
      for (let col = 0; col <= COLS; col++) {
        ctx.beginPath()
        ctx.moveTo(col * blockSize, 0)
        ctx.lineTo(col * blockSize, ROWS * blockSize)
        ctx.stroke()
      }

      // 渲染棋盘已锁定的方块
      const matrix = props.opponentSnapshot.matrix
      if (matrix) {
        for (let row = 0; row < ROWS; row++) {
          for (let col = 0; col < COLS; col++) {
            const cell = matrix[row][col]
            if (cell > 0) {
              drawBlock(ctx, col, row, cell, blockSize)
            }
          }
        }
      }

      // 渲染幽灵方块（如果有）
      if (props.opponentSnapshot.currentPiece && props.opponentSnapshot.ghostY !== undefined) {
        const piece = props.opponentSnapshot.currentPiece
        drawGhostPiece(ctx, piece, props.opponentSnapshot.ghostY, blockSize)
      }

      // 渲染当前方块
      if (props.opponentSnapshot.currentPiece) {
        const piece = props.opponentSnapshot.currentPiece
        drawPiece(ctx, piece, blockSize)
      }
    }

    /**
     * 绘制单个方块 - 增强版
     */
    const drawBlock = (ctx, x, y, colorIndex, blockSize) => {
      const color = COLORS[colorIndex] || '#888888'
      const px = x * blockSize
      const py = y * blockSize
      const size = blockSize
      const gap = Math.max(1, size * 0.08) // 方块间隙
      const radius = Math.max(2, size * 0.15) // 圆角

      // 方块主体（带圆角）
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.roundRect(px + gap, py + gap, size - gap * 2, size - gap * 2, radius)
      ctx.fill()

      // 内发光效果
      const innerGlow = ctx.createLinearGradient(px, py, px, py + size)
      innerGlow.addColorStop(0, 'rgba(255, 255, 255, 0.35)')
      innerGlow.addColorStop(0.4, 'rgba(255, 255, 255, 0.1)')
      innerGlow.addColorStop(1, 'rgba(0, 0, 0, 0.2)')
      ctx.fillStyle = innerGlow
      ctx.beginPath()
      ctx.roundRect(px + gap, py + gap, size - gap * 2, size - gap * 2, radius)
      ctx.fill()

      // 顶部高光条
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
      ctx.beginPath()
      ctx.roundRect(
        px + gap + 2,
        py + gap + 1,
        size - gap * 2 - 4,
        Math.max(2, (size - gap * 2) * 0.2),
        [radius * 0.5, radius * 0.5, 0, 0]
      )
      ctx.fill()

      // 边框
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(px + gap, py + gap, size - gap * 2, size - gap * 2, radius)
      ctx.stroke()
    }

    /**
     * 绘制当前方块
     */
    const drawPiece = (ctx, piece, blockSize) => {
      if (!piece || !piece.shape) return

      const shape = piece.shape
      for (let row = 0; row < shape.length; row++) {
        for (let col = 0; col < shape[row].length; col++) {
          if (shape[row][col]) {
            const x = piece.x + col
            const y = piece.y + row
            if (y >= 0) {  // 只绘制可见部分
              drawBlock(ctx, x, y, piece.type, blockSize)
            }
          }
        }
      }
    }

    /**
     * 绘制幽灵方块 - 增强版
     */
    const drawGhostPiece = (ctx, piece, ghostY, blockSize) => {
      if (!piece || !piece.shape) return

      const shape = piece.shape
      const color = COLORS[piece.type] || '#888888'
      const gap = Math.max(1, blockSize * 0.08)
      const radius = Math.max(2, blockSize * 0.15)

      for (let row = 0; row < shape.length; row++) {
        for (let col = 0; col < shape[row].length; col++) {
          if (shape[row][col]) {
            const x = piece.x + col
            const y = ghostY + row
            if (y >= 0) {
              const px = x * blockSize
              const py = y * blockSize

              // 半透明填充
              ctx.fillStyle = color + '30'
              ctx.beginPath()
              ctx.roundRect(px + gap, py + gap, blockSize - gap * 2, blockSize - gap * 2, radius)
              ctx.fill()

              // 虚线边框
              ctx.strokeStyle = color + '60'
              ctx.lineWidth = 1.5
              ctx.setLineDash([3, 3])
              ctx.beginPath()
              ctx.roundRect(px + gap, py + gap, blockSize - gap * 2, blockSize - gap * 2, radius)
              ctx.stroke()
              ctx.setLineDash([])
            }
          }
        }
      }
    }

    // 监听快照变化，自动重绘
    watch(() => props.opponentSnapshot, () => {
      renderSnapshot()
    }, { deep: true })

    // 监听可见性变化
    watch(() => props.visible, (newVal) => {
      if (newVal) {
        renderSnapshot()
      }
    })

    // 组件挂载后首次渲染
    onMounted(() => {
      if (props.visible && props.opponentSnapshot) {
        renderSnapshot()
      }
      // 监听窗口大小变化
      window.addEventListener('resize', updateIsMobile)
    })

    // 组件卸载时清理事件监听
    onUnmounted(() => {
      document.removeEventListener('mousemove', onPointerMove)
      document.removeEventListener('mouseup', onPointerUp)
      document.removeEventListener('touchmove', onPointerMove)
      document.removeEventListener('touchend', onPointerUp)
      window.removeEventListener('resize', updateIsMobile)
    })

    return {
      boardCanvas,
      incomingQueueRef,
      canvasWidth,
      canvasHeight,
      formatScore,
      incomingTotal,
      sortedIncomingQueue,
      getIncomingSegmentStyle,
      outgoingGradient,
      // 最小化相关
      isMinimized,
      // 拖拽相关
      isDragging,
      containerStyle,
      onPointerDown
    }
  }
}
</script>

<style scoped>
.opponent-board-container {
  position: fixed;
  top: 80px;
  right: 20px;
  width: auto;
  background: linear-gradient(135deg, rgba(15, 25, 45, 0.98) 0%, rgba(25, 35, 55, 0.95) 100%);
  border: 1px solid transparent;
  border-radius: 12px;
  padding: 12px;
  box-shadow:
    0 0 0 1px rgba(0, 242, 255, 0.3),
    0 4px 20px rgba(0, 0, 0, 0.6),
    0 8px 40px rgba(0, 242, 255, 0.15),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(16px);
  /* 游戏层最上方：小窗可以被拖动，必须始终抓得住 */
  z-index: var(--z-opponent, 300);
  cursor: grab;
  user-select: none;
  transition: box-shadow 0.3s ease, width 0.3s ease, height 0.3s ease;
}

/* 顶部装饰光条 */
.opponent-board-container::before {
  content: '';
  position: absolute;
  top: 0;
  left: 20px;
  right: 20px;
  height: 2px;
  background: linear-gradient(90deg, transparent, rgba(0, 242, 255, 0.8), transparent);
  border-radius: 2px;
}

/* 角落装饰 */
.opponent-board-container::after {
  content: '';
  position: absolute;
  top: 8px;
  left: 8px;
  width: 6px;
  height: 6px;
  background: #00f2ff;
  border-radius: 50%;
  box-shadow: 0 0 8px rgba(0, 242, 255, 0.8);
  animation: corner-pulse 2s ease-in-out infinite;
}

@keyframes corner-pulse {
  0%, 100% { opacity: 0.6; }
  50% { opacity: 1; }
}

/* 最小化状态 */
.opponent-board-container.is-minimized {
  width: 36px;
  height: 36px;
  padding: 0;
  cursor: pointer;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle, rgba(0, 242, 255, 0.25) 0%, rgba(15, 25, 45, 0.95) 70%);
  box-shadow:
    0 0 0 2px rgba(0, 242, 255, 0.5),
    0 0 20px rgba(0, 242, 255, 0.3),
    inset 0 0 15px rgba(0, 242, 255, 0.2);
}

.opponent-board-container.is-minimized::before,
.opponent-board-container.is-minimized::after {
  display: none;
}

.opponent-board-container.is-minimized:hover {
  background: radial-gradient(circle, rgba(0, 242, 255, 0.4) 0%, rgba(15, 25, 45, 0.95) 70%);
  box-shadow:
    0 0 0 2px rgba(0, 242, 255, 0.8),
    0 0 30px rgba(0, 242, 255, 0.5);
  transform: scale(1.1);
}

/* 小圆点 */
.minimized-dot {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dot-inner {
  width: 14px;
  height: 14px;
  background: radial-gradient(circle, #fff 0%, #00f2ff 50%, #0088aa 100%);
  border-radius: 50%;
  box-shadow: 0 0 12px rgba(0, 242, 255, 0.9);
  z-index: 2;
  animation: dot-glow 2s ease-in-out infinite;
}

.dot-pulse {
  position: absolute;
  width: 24px;
  height: 24px;
  background: rgba(0, 242, 255, 0.3);
  border-radius: 50%;
  animation: pulse-expand 2s ease-in-out infinite;
}

@keyframes dot-glow {
  0%, 100% {
    box-shadow: 0 0 12px rgba(0, 242, 255, 0.9);
  }
  50% {
    box-shadow: 0 0 20px rgba(0, 242, 255, 1), 0 0 30px rgba(0, 242, 255, 0.5);
  }
}

@keyframes pulse-expand {
  0%, 100% {
    transform: scale(1);
    opacity: 0.4;
  }
  50% {
    transform: scale(1.8);
    opacity: 0;
  }
}

.opponent-board-container:active {
  cursor: grabbing;
}

.opponent-board-container:hover {
  box-shadow:
    0 0 0 1px rgba(0, 242, 255, 0.5),
    0 4px 20px rgba(0, 0, 0, 0.6),
    0 12px 50px rgba(0, 242, 255, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.15);
}

/* ========== 头部信息 ========== */
.drag-grip {
  text-align: center;
  font-size: 11px;
  line-height: 1;
  letter-spacing: 2px;
  color: rgba(0, 242, 255, 0.45);
  margin-bottom: 4px;
  cursor: grab;
  text-shadow: 0 0 6px rgba(0, 242, 255, 0.3);
}

.board-header {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(0, 242, 255, 0.2);
  position: relative;
}

.board-header::after {
  content: '';
  position: absolute;
  bottom: -1px;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(0, 242, 255, 0.5), transparent);
}

/* 拖拽中状态 */
.opponent-board-container.is-dragging {
  opacity: 0.95;
  box-shadow:
    0 0 0 2px rgba(0, 242, 255, 0.6),
    0 12px 50px rgba(0, 242, 255, 0.4);
  transition: none !important;
}

.opponent-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.opponent-name {
  font-size: 12px;
  font-weight: 700;
  color: #00f2ff;
  text-shadow: 0 0 10px rgba(0, 242, 255, 0.6);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 70px;
  letter-spacing: 0.5px;
}

.opponent-score {
  font-size: 14px;
  font-weight: 700;
  color: #ffcc00;
  text-shadow: 0 0 10px rgba(255, 204, 0, 0.6);
  white-space: nowrap;
  font-family: 'Orbitron', 'Consolas', monospace;
}

/* 统计信息芯片 */
.opponent-stats {
  display: flex;
  gap: 4px;
  justify-content: flex-start;
}

.stat-chip {
  font-size: 10px;
  font-weight: 600;
  padding: 3px 6px;
  background: linear-gradient(135deg, rgba(0, 242, 255, 0.15) 0%, rgba(0, 180, 200, 0.1) 100%);
  border: 1px solid rgba(0, 242, 255, 0.35);
  border-radius: 4px;
  color: #00f2ff;
  white-space: nowrap;
  transition: all 0.2s ease;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.stat-chip.combo {
  background: linear-gradient(135deg, rgba(255, 102, 0, 0.25) 0%, rgba(255, 60, 0, 0.15) 100%);
  border-color: rgba(255, 102, 0, 0.6);
  color: #ff6600;
  box-shadow: 0 0 12px rgba(255, 102, 0, 0.3);
  animation: combo-pulse 0.5s ease-in-out infinite alternate;
}

@keyframes combo-pulse {
  from { transform: scale(1); box-shadow: 0 0 12px rgba(255, 102, 0, 0.3); }
  to { transform: scale(1.08); box-shadow: 0 0 18px rgba(255, 102, 0, 0.5); }
}

/* ========== 游戏区域（棋盘+槽位） ========== */
.board-game-area {
  display: flex;
  align-items: stretch;
  gap: 4px;
}

/* 迷你槽位 */
.mini-queue {
  width: 8px;
  flex-shrink: 0;
}

.mini-tank {
  width: 100%;
  height: 240px;
  background: linear-gradient(180deg, rgba(0, 20, 40, 0.6) 0%, rgba(0, 10, 25, 0.8) 100%);
  border: 1px solid rgba(0, 242, 255, 0.25);
  border-radius: 4px;
  position: relative;
  overflow: hidden;
  box-shadow:
    inset 0 0 10px rgba(0, 0, 0, 0.6),
    0 2px 8px rgba(0, 0, 0, 0.3);
}

/* 槽位刻度线装饰 */
.mini-tank::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0px,
    transparent 11px,
    rgba(255, 255, 255, 0.05) 11px,
    rgba(255, 255, 255, 0.05) 12px
  );
  pointer-events: none;
}

/* 槽位填充 */
.mini-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  transition: height 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 4px;
}

/* 接收槽分段容器 */
.mini-segments {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column-reverse;
  justify-content: flex-start;
}

/* 接收槽单个分段 */
.mini-segment {
  width: 100%;
  position: relative;
  transition: height 0.3s ease, background 0.3s ease, opacity 0.3s ease, box-shadow 0.5s ease;
  border-top: 1px solid rgba(0, 0, 0, 0.4);
  border-bottom: 1px solid rgba(255, 255, 255, 0.15);
  box-sizing: border-box;
}

/* 不同状态的样式 */
.mini-segment.active {
  z-index: 3;
  animation: mini-active-pulse 1.2s ease-in-out infinite;
}

/* Active 状态呼吸动画 */
.mini-pulse {
  position: absolute;
  inset: 0;
  background: var(--segment-color);
  opacity: 0;
  animation: mini-pulse-opacity 1.2s ease-in-out infinite;
  filter: blur(3px);
}

@keyframes mini-active-pulse {
  0% { box-shadow: 0 0 6px var(--segment-color), inset 0 0 3px var(--segment-color); }
  50% { box-shadow: 0 0 14px var(--segment-color), inset 0 0 6px var(--segment-color); }
  100% { box-shadow: 0 0 6px var(--segment-color), inset 0 0 3px var(--segment-color); }
}

@keyframes mini-pulse-opacity {
  0% { opacity: 0.15; }
  50% { opacity: 0.5; }
  100% { opacity: 0.15; }
}

/* 总数标签覆盖层 */
.mini-label-overlay {
  position: absolute;
  top: 3px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 10;
}

.mini-label-text {
  font-size: 8px;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 0 4px rgba(0, 0, 0, 0.9), 0 0 8px rgba(255, 100, 0, 0.5);
  display: block;
}

/* 发送槽样式 */
.mini-fill.outgoing {
  box-shadow: 0 0 12px currentColor;
}

/* 槽位数值 */
.mini-value {
  font-size: 9px;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 0 4px rgba(0, 0, 0, 0.9);
  writing-mode: vertical-rl;
  text-orientation: upright;
  letter-spacing: -1px;
}

/* Canvas 容器 */
.board-canvas-wrapper {
  flex-shrink: 0;
  border: 1px solid rgba(0, 242, 255, 0.2);
  border-radius: 6px;
  overflow: hidden;
  background: linear-gradient(180deg, rgba(0, 10, 20, 0.8) 0%, rgba(0, 5, 15, 0.9) 100%);
  box-shadow:
    inset 0 0 20px rgba(0, 0, 0, 0.5),
    0 4px 16px rgba(0, 0, 0, 0.4);
  position: relative;
}

/* 扫描线效果 */
.board-canvas-wrapper::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0px,
    transparent 2px,
    rgba(0, 0, 0, 0.03) 2px,
    rgba(0, 0, 0, 0.03) 4px
  );
  pointer-events: none;
}

.board-canvas-wrapper canvas {
  display: block;
  width: 120px !important;
  height: 240px !important;
}

/* 移动端适配：让开右侧控制舱，避免遮挡暂停/菜单 */
@media (max-width: 899px), (pointer: coarse) {
  .opponent-board-container {
    top: 182px;
    right: 8px;
    padding: 8px;
  }

  .board-canvas-wrapper canvas {
    width: 100px !important;
    height: 200px !important;
  }

  .mini-tank {
    height: 200px;
  }
}
</style>
