<template>
  <div
    class="opponent-board-container"
    v-if="visible && opponentSnapshot"
    :style="containerStyle"
    :class="{ 'is-dragging': isDragging, 'is-minimized': isMinimized }"
    @mousedown="onPointerDown"
    @touchstart="onPointerDown"
  >
    <!-- 最小化：紧凑状态条，仍然显示对手/分数 -->
    <div v-if="isMinimized" class="minimized-card" title="展开对手小窗">
      <span class="mini-presence"></span>
      <span class="mini-avatar">{{ opponentInitial }}</span>
      <span class="mini-score">{{ formatScore(opponentSnapshot.score) }}</span>
      <span class="mini-expand">↗</span>
    </div>

    <!-- 完整视图 -->
    <template v-else>
      <div class="window-top">
        <div class="drag-grip" aria-hidden="true"><i></i><i></i><i></i></div>
        <button
          class="collapse-btn"
          type="button"
          title="最小化"
          aria-label="最小化对手小窗"
          @mousedown.stop
          @touchstart.stop
          @click.stop="isMinimized = true"
        >−</button>
      </div>

      <div class="board-header">
        <span class="status-dot"></span>
        <span class="opponent-name">{{ opponentName || '对手' }}</span>
        <span class="opponent-score">{{ formatScore(opponentSnapshot.score) }}</span>
      </div>

      <div class="opponent-meta">
        <span>LV {{ opponentSnapshot.level }}</span>
        <span>{{ opponentSnapshot.lines }} LINES</span>
        <span v-if="opponentSnapshot.combo > 0" class="combo">×{{ opponentSnapshot.combo }}</span>
      </div>

      <!-- 棋盘区域（带槽位） -->
      <div class="board-game-area">
        <!-- 左侧：接收槽 -->
        <div ref="incomingQueueRef" class="mini-queue left-queue">
          <div class="mini-tank">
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

        <!-- 右侧：发送槽 -->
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
    let lastMinimizeToggle = 0
    // 使用 translate 偏移量而不是绝对位置，避免 transform scale 导致的坐标问题
    const dragTranslate = ref({ x: 0, y: 0 })
    const dragStartMouse = ref({ x: 0, y: 0 })
    const dragStartTranslate = ref({ x: 0, y: 0 })
    const initialRect = ref(null) // 元素的初始位置（无偏移时）
    // 监听窗口大小变化，更新位置/折叠状态
    const updateIsMobile = () => {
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

      if (transforms.length > 0) {
        return {
          transform: transforms.join(' ')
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

      // 触摸时手指会有轻微抖动；阈值太小会把点击误判成拖拽
      if (Math.abs(deltaX) > 14 || Math.abs(deltaY) > 14) {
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
    const toggleMinimized = () => {
      // 触摸端可能同时收到 touchend 与合成 mouseup，做一次去重
      const now = Date.now()
      if (now - lastMinimizeToggle < 320) return
      lastMinimizeToggle = now
      isMinimized.value = !isMinimized.value
      initialRect.value = null
    }

    const onPointerUp = () => {
      // 点击任意位置切换折叠/展开；拖动超过阈值时不触发
      if (!hasDragged.value) {
        toggleMinimized()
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
      const value = Number(score)
      return Number.isFinite(value) ? value.toLocaleString('en-US') : String(score)
    }

    const opponentInitial = computed(() => {
      const name = (props.opponentName || '对手').trim()
      return name.charAt(0).toUpperCase()
    })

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
      let color = '#ffb547' // 待激活
      let opacity = 0.75

      if (garbage.status === 'active') {
        color = '#ff5470' // 已激活
        opacity = 1.0
      }

      return {
        height: `${height}%`,
        '--segment-color': color,
        background: color,
        opacity: opacity,
        boxShadow: `0 0 6px ${color}`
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
      let color = '#35e2ff' // 0-3 行
      if (amount >= 12) color = '#ff5470'
      else if (amount >= 8) color = '#ff8a4c'
      else if (amount >= 4) color = '#ffcf5c'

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
      opponentInitial,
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
  padding: 10px;
  border: 1px solid var(--line-1);
  border-radius: var(--radius-md);
  background: linear-gradient(180deg, rgba(12, 14, 23, 0.95), rgba(7, 8, 15, 0.97));
  box-shadow: var(--shadow-2), inset 0 1px 0 rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  z-index: var(--z-opponent, 300);
  cursor: grab;
  user-select: none;
  touch-action: none;
  overflow: hidden;
  transition: border-color 0.2s var(--ease-out), box-shadow 0.2s var(--ease-out);
}

.opponent-board-container::before {
  content: '';
  position: absolute;
  top: 0;
  left: 18px;
  right: 18px;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--brand), transparent);
  opacity: 0.5;
}

.opponent-board-container:hover {
  border-color: var(--line-2);
  box-shadow: var(--shadow-2), 0 0 0 1px rgba(53, 226, 255, 0.12);
}

.opponent-board-container:active {
  cursor: grabbing;
}

.opponent-board-container.is-dragging {
  border-color: rgba(53, 226, 255, 0.45);
  box-shadow: var(--shadow-2), 0 0 0 1px rgba(53, 226, 255, 0.3), 0 16px 50px rgba(0, 0, 0, 0.5);
  transition: none;
}

/* ---------- 最小化状态条 ---------- */
.opponent-board-container.is-minimized {
  padding: 0 10px;
  min-width: 108px;
  height: 36px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  cursor: pointer;
}

.minimized-card {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
}

.mini-presence {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--fx-green);
  box-shadow: 0 0 8px var(--fx-green);
  flex: 0 0 5px;
}

.mini-avatar {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  background: var(--brand-soft);
  border: 1px solid rgba(53, 226, 255, 0.24);
  color: var(--brand);
  font-family: var(--font-num);
  font-size: 10px;
  font-weight: 700;
  flex: 0 0 20px;
}

.mini-score {
  font-family: var(--font-num);
  font-size: 10px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
}

.mini-expand {
  margin-left: auto;
  color: var(--text-3);
  font-size: 12px;
  line-height: 1;
}

/* ---------- 顶部拖拽区 ---------- */
.window-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 14px;
  margin-bottom: 5px;
}

.drag-grip {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 3px 1px;
  cursor: grab;
}

.drag-grip i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--text-3);
  opacity: 0.55;
}

.collapse-btn {
  width: 20px;
  height: 20px;
  padding: 0;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-3);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}

.collapse-btn:hover {
  color: var(--text-1);
  background: var(--surface-1);
  border-color: var(--line-1);
}

/* ---------- 身份与数据 ---------- */
.board-header {
  display: flex;
  align-items: center;
  gap: 7px;
  padding-bottom: 7px;
  border-bottom: 1px solid var(--line-1);
}

.status-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--fx-green);
  box-shadow: 0 0 7px rgba(60, 227, 143, 0.65);
  flex: 0 0 5px;
}

.opponent-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-ui);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text-1);
}

.opponent-score {
  font-family: var(--font-num);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.opponent-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 5px 0 8px;
  font-family: var(--font-num);
  font-size: 8px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--text-3);
}

.opponent-meta .combo {
  color: var(--fx-gold);
  text-shadow: 0 0 8px rgba(255, 207, 92, 0.4);
}

/* ---------- 棋盘 + 槽位 ---------- */
.board-game-area {
  display: flex;
  align-items: stretch;
  gap: 6px;
}

.mini-queue {
  width: 10px;
  flex: 0 0 10px;
}

.mini-tank {
  width: 100%;
  height: 240px;
  position: relative;
  overflow: hidden;
  border: 1px solid var(--line-1);
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.32);
  box-shadow: inset 0 0 12px rgba(0, 0, 0, 0.55);
}

.mini-tank::before {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent 11px,
    rgba(255, 255, 255, 0.035) 11px,
    rgba(255, 255, 255, 0.035) 12px
  );
  pointer-events: none;
}

.mini-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 4px;
  transition: height 0.35s var(--ease-out);
}

.mini-segments {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column-reverse;
  justify-content: flex-start;
}

.mini-segment {
  width: 100%;
  position: relative;
  box-sizing: border-box;
  border-top: 1px solid rgba(0, 0, 0, 0.35);
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  transition: height 0.25s var(--ease-out), background 0.25s var(--ease-out), opacity 0.25s var(--ease-out);
}

.mini-segment.active {
  z-index: 2;
  animation: mini-active-pulse 1.4s ease-in-out infinite;
}

.mini-pulse {
  position: absolute;
  inset: 0;
  background: var(--segment-color);
  opacity: 0;
  animation: mini-pulse-opacity 1.4s ease-in-out infinite;
  filter: blur(3px);
}

.mini-label-overlay {
  position: absolute;
  top: 3px;
  left: 50%;
  transform: translateX(-50%);
  pointer-events: none;
  z-index: 3;
}

.mini-label-text {
  display: block;
  font-family: var(--font-num);
  font-size: 8px;
  font-weight: 600;
  color: var(--text-1);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
}

.mini-value {
  font-family: var(--font-num);
  font-size: 9px;
  font-weight: 600;
  color: #fff;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
  writing-mode: vertical-rl;
  text-orientation: upright;
  letter-spacing: -1px;
}

.board-canvas-wrapper {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--line-1);
  border-radius: 7px;
  background: #04050a;
  box-shadow: inset 0 0 24px rgba(0, 0, 0, 0.6);
}

.board-canvas-wrapper canvas {
  display: block;
  width: 120px !important;
  height: 240px !important;
}

@keyframes mini-active-pulse {
  0%, 100% { box-shadow: 0 0 6px var(--segment-color), inset 0 0 3px var(--segment-color); }
  50% { box-shadow: 0 0 12px var(--segment-color), inset 0 0 5px var(--segment-color); }
}

@keyframes mini-pulse-opacity {
  0%, 100% { opacity: 0.12; }
  50% { opacity: 0.4; }
}

/* ---------- 移动端 ---------- */
@media (max-width: 899px), (pointer: coarse) {
  .opponent-board-container {
    top: 182px;
    right: 8px;
    padding: 8px;
    border-radius: var(--radius-sm);
  }

  .opponent-board-container.is-minimized {
    width: 40px;
    min-width: 0;
    height: 40px;
    padding: 0;
    border-radius: 12px;
    display: grid;
    place-items: center;
  }

  .opponent-board-container.is-minimized .minimized-card {
    justify-content: center;
    gap: 0;
  }

  .opponent-board-container.is-minimized .mini-avatar {
    width: 22px;
    height: 22px;
    font-size: 11px;
    flex-basis: 22px;
  }

  .opponent-board-container.is-minimized .mini-presence {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 4px;
    height: 4px;
    flex-basis: 4px;
  }

  .opponent-board-container.is-minimized .mini-score,
  .opponent-board-container.is-minimized .mini-expand {
    display: none;
  }

  .board-canvas-wrapper canvas {
    width: 96px !important;
    height: 192px !important;
  }

  .mini-tank {
    height: 192px;
  }

  .opponent-name {
    font-size: 10px;
  }

  .opponent-score {
    font-size: 11px;
  }

  .opponent-meta {
    gap: 6px;
    font-size: 7px;
    margin: 4px 0 7px;
  }

  .board-game-area {
    gap: 5px;
  }
}
</style>