<template>
  <div class="next-queue-panel box desktop-only">
    <h3>NEXT</h3>
    <div class="queue-list">
      <template v-for="(_, index) in 6" :key="index">
        <canvas
          :ref="el => setCanvasRef(el, index)"
          class="queue-item-canvas"
          width="100"
          height="100"
        ></canvas>
        <!-- Bag 分隔线 -->
        <div
          v-if="bagEndIndex === index && index < 5"
          class="bag-separator"
        ></div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { getRenderColor, isDynamic } from '../game/utils/BlockBehavior'

const props = defineProps({
  queue: {
    type: Array,
    default: () => []
  },
  theme: {
    type: String,
    default: 'classic'
  },
  bagEndIndex: {
    type: Number,
    default: -1
  }
})

const canvasRefs = ref([])
const ctxRefs = ref([])

const setCanvasRef = (el, index) => {
  if (el) {
    canvasRefs.value[index] = el
  }
}

// 初始化 Canvas 上下文
const initCanvases = () => {
  const dpr = window.devicePixelRatio || 1

  canvasRefs.value.forEach((canvas, index) => {
    if (canvas && !ctxRefs.value[index]) {
      // 设置高分屏适配
      const logicalSize = 100
      canvas.width = logicalSize * dpr
      canvas.height = logicalSize * dpr

      const ctx = canvas.getContext('2d')
      ctx.scale(dpr, dpr)
      ctxRefs.value[index] = ctx
    }
  })
}

// 绘制单个方块预览
const drawPiecePreview = (ctx, piece, canvasSize = 100) => {
  if (!ctx || !piece) return

  const blockSize = 20 // 队列中的方块尺寸
  const matrix = piece.matrix

  // 清空画布
  ctx.clearRect(0, 0, canvasSize, canvasSize)

  // 居中计算
  const pieceWidth = matrix[0].length * blockSize
  const pieceHeight = matrix.length * blockSize
  const offsetX = (canvasSize - pieceWidth) / 2
  const offsetY = (canvasSize - pieceHeight) / 2

  // 绘制方块
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        const px = offsetX + x * blockSize
        const py = offsetY + y * blockSize

        // 获取颜色
        let color = getRenderColor(value)

        // 炸弹闪烁效果
        if (isDynamic(value)) {
          const flash = Math.sin(Date.now() / 150) * 0.3 + 0.7
          ctx.globalAlpha = flash
        } else {
          ctx.globalAlpha = 1
        }

        // 绘制填充
        ctx.fillStyle = color
        ctx.fillRect(px, py, blockSize, blockSize)

        // 绘制边框
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
        ctx.lineWidth = 1.5
        ctx.strokeRect(px, py, blockSize, blockSize)

        ctx.globalAlpha = 1
      }
    })
  })
}

// 绘制整个队列
const drawQueue = () => {
  nextTick(() => {
    initCanvases()

    props.queue.forEach((piece, index) => {
      const ctx = ctxRefs.value[index]
      if (ctx && piece) {
        drawPiecePreview(ctx, piece)
      }
    })
  })
}

// 监听队列变化
watch(() => props.queue, drawQueue, { deep: true, immediate: true })

// 监听主题变化
watch(() => props.theme, drawQueue)

// 动画帧：处理炸弹闪烁
let animationId = null
const animateBombs = () => {
  // 检查队列中是否有炸弹
  const hasBomb = props.queue.some(piece =>
    piece && piece.matrix && piece.matrix.some(row =>
      row.some(val => isDynamic(val))
    )
  )

  if (hasBomb) {
    drawQueue()
  }

  animationId = requestAnimationFrame(animateBombs)
}

// 组件挂载时初始化
onMounted(() => {
  nextTick(() => {
    initCanvases()
    drawQueue()
  })
  animateBombs()
})

onUnmounted(() => {
  if (animationId) {
    cancelAnimationFrame(animationId)
  }
})
</script>

<style scoped>
.next-queue-panel {
  display: none;
}

/* 仅桌面端显示 */
@media (min-width: 769px) {
  .next-queue-panel {
    display: flex;
    flex-direction: column;
    padding: 12px 8px;
    width: 80px;
  }

  .next-queue-panel h3 {
    text-align: center;
    margin-bottom: 8px;
    font-size: 0.75rem;
    color: rgba(255, 255, 255, 0.6);
    font-weight: 500;
    text-transform: uppercase;
    letter-spacing: 1px;
  }

  .queue-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: center;
  }

  .queue-item-canvas {
    width: 80px;
    height: 70px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.15);
  }

  /* Bag 分隔线 */
  .bag-separator {
    width: 60px;
    height: 2px;
    background: linear-gradient(90deg,
      transparent 0%,
      rgba(255, 255, 255, 0.4) 20%,
      rgba(255, 255, 255, 0.6) 50%,
      rgba(255, 255, 255, 0.4) 80%,
      transparent 100%
    );
    margin: 6px auto;
    border-radius: 1px;
  }
}
</style>
