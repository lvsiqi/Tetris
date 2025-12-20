<template>
  <div class="opponent-board-container" v-if="visible && opponentSnapshot">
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
      <!-- 左侧：接收槽 (对手接收的攻击) -->
      <div class="mini-queue left-queue">
        <div class="mini-tank">
          <div
            v-if="opponentSnapshot.incomingGarbage > 0"
            class="mini-fill incoming"
            :style="{ height: Math.min((opponentSnapshot.incomingGarbage / 20) * 100, 100) + '%' }"
          >
            <span class="mini-value">{{ opponentSnapshot.incomingGarbage }}</span>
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
  </div>
</template>

<script>
import { ref, computed, watch, onMounted } from 'vue'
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
    const BLOCK_SIZE = 20  // 基础方块大小

    // Canvas 尺寸（使用 computed）
    const scaledBlockSize = computed(() => BLOCK_SIZE * props.scale)
    const canvasWidth = computed(() => COLS * scaledBlockSize.value)
    const canvasHeight = computed(() => ROWS * scaledBlockSize.value)

    /**
     * 格式化分数（添加千位分隔符）
     */
    const formatScore = (score) => {
      if (!score) return '0'
      return score.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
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
     * 绘制单个方块
     */
    const drawBlock = (ctx, x, y, colorIndex, blockSize) => {
      const color = COLORS[colorIndex] || '#888888'

      // 方块主体
      ctx.fillStyle = color
      ctx.fillRect(
        x * blockSize + 1,
        y * blockSize + 1,
        blockSize - 2,
        blockSize - 2
      )

      // 高光效果
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
      ctx.fillRect(
        x * blockSize + 2,
        y * blockSize + 2,
        blockSize - 4,
        (blockSize - 4) / 3
      )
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
     * 绘制幽灵方块
     */
    const drawGhostPiece = (ctx, piece, ghostY, blockSize) => {
      if (!piece || !piece.shape) return

      const shape = piece.shape
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)'

      for (let row = 0; row < shape.length; row++) {
        for (let col = 0; col < shape[row].length; col++) {
          if (shape[row][col]) {
            const x = piece.x + col
            const y = ghostY + row
            if (y >= 0) {
              ctx.fillRect(
                x * blockSize + 1,
                y * blockSize + 1,
                blockSize - 2,
                blockSize - 2
              )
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
    })

    return {
      boardCanvas,
      canvasWidth,
      canvasHeight,
      formatScore,
      outgoingGradient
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
  background: rgba(20, 20, 30, 0.95);
  border: 2px solid rgba(0, 242, 255, 0.5);
  border-radius: 8px;
  padding: 8px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
  z-index: 100;
  transition: all 0.3s ease;
}

.opponent-board-container:hover {
  border-color: rgba(0, 242, 255, 0.8);
  box-shadow: 0 8px 32px rgba(0, 242, 255, 0.3);
}

/* ========== 头部信息 ========== */
.board-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 6px;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.opponent-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.opponent-name {
  font-size: 11px;
  font-weight: bold;
  color: #00f2ff;
  text-shadow: 0 0 8px rgba(0, 242, 255, 0.5);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 60px;
}

.opponent-score {
  font-size: 13px;
  font-weight: bold;
  color: #ffcc00;
  text-shadow: 0 0 8px rgba(255, 204, 0, 0.5);
  white-space: nowrap;
}

/* 统计信息芯片 */
.opponent-stats {
  display: flex;
  gap: 3px;
  justify-content: flex-start;
}

.stat-chip {
  font-size: 9px;
  font-weight: bold;
  padding: 2px 5px;
  background: rgba(0, 242, 255, 0.15);
  border: 1px solid rgba(0, 242, 255, 0.3);
  border-radius: 3px;
  color: #00f2ff;
  white-space: nowrap;
  transition: all 0.2s ease;
}

.stat-chip.combo {
  background: rgba(255, 102, 0, 0.2);
  border-color: rgba(255, 102, 0, 0.5);
  color: #ff6600;
  animation: combo-pulse 0.5s ease-in-out infinite alternate;
}

@keyframes combo-pulse {
  from { transform: scale(1); }
  to { transform: scale(1.05); }
}

/* ========== 游戏区域（棋盘+槽位） ========== */
.board-game-area {
  display: flex;
  align-items: stretch;
  gap: 3px;
}

/* 迷你槽位 */
.mini-queue {
  width: 6px;
  flex-shrink: 0;
}

.mini-tank {
  width: 100%;
  height: 160px; /* 对应 canvasHeight */
  background: rgba(0, 20, 40, 0.4);
  border: 1px solid rgba(0, 242, 255, 0.2);
  border-radius: 2px;
  position: relative;
  overflow: hidden;
  box-shadow: inset 0 0 5px rgba(0, 0, 0, 0.5);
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
  padding-top: 3px;
}

.mini-fill.incoming {
  background: linear-gradient(to top, #ff004488, #ff0044);
  box-shadow: 0 0 8px #ff0044;
}

.mini-fill.outgoing {
  /* 动态背景通过 :style 设置 */
  box-shadow: 0 0 8px currentColor;
}

/* 槽位数值 */
.mini-value {
  font-size: 8px;
  font-weight: bold;
  color: #fff;
  text-shadow: 0 0 3px rgba(0, 0, 0, 0.8);
  writing-mode: vertical-rl;
  text-orientation: upright;
  letter-spacing: -1px;
}

/* Canvas 容器 */
.board-canvas-wrapper {
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 3px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.3);
}

.board-canvas-wrapper canvas {
  display: block;
  width: 80px !important;   /* 强制固定宽度 */
  height: 160px !important; /* 强制固定高度 */
}

/* 移动端适配 */
@media (max-width: 768px) {
  .opponent-board-container {
    top: 65px;
    right: 10px;
    padding: 6px;
    transform: scale(0.7);
    transform-origin: top right;
  }
}
</style>
