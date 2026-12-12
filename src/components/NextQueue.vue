<template>
  <div class="next-queue-panel box" :class="{ 'mobile-visible': showOnMobile }">
    <h3>NEXT</h3>
    <div class="queue-list">
      <template v-for="(_, index) in 6" :key="index">
        <canvas
          :ref="el => setCanvasRef(el, index)"
          class="queue-item-canvas"
          width="100"
          height="100"
        ></canvas>
        <!-- Bag 分隔线：始终渲染，用 CSS 控制可见性以避免高度跳动 -->
        <div
          v-if="index < 5"
          class="bag-separator"
          :class="{ 'visible': bagEndIndex === index }"
        ></div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { isDynamic } from '../game/utils/BlockBehavior'
import { drawClassicStyle } from '../game/themes/classic'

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
  },
  getDrawStrategy: {
    type: Function,
    default: null
  },
  showOnMobile: {
    type: Boolean,
    default: false
  }
})

const canvasRefs = ref([])
const ctxRefs = ref([])
// 记录上一次队列的方块类型，用于浅比较
let lastQueueTypes = []
// 记录哪些位置有炸弹，用于精确重绘
let bombIndices = []
// Canvas 是否已初始化
let canvasInitialized = false
// 是否为移动端（与样式断点保持一致）
const isMobile = window.matchMedia('(max-width: 899px), (pointer: coarse)').matches

// 判断是否需要绘制（桌面端始终绘制，移动端仅硬核模式绘制）
const shouldRender = () => {
  return !isMobile || props.showOnMobile
}

const setCanvasRef = (el, index) => {
  if (el) {
    canvasRefs.value[index] = el
  } else {
    // 元素被移除时清理
    canvasRefs.value[index] = null
    ctxRefs.value[index] = null
  }
}

// 初始化 Canvas 上下文（只调用一次）
const initCanvases = () => {
  if (canvasInitialized) return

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

  canvasInitialized = true
}

// 绘制单个方块预览
const drawPiecePreview = (ctx, piece, canvasSize = 100) => {
  if (!ctx || !piece) return

  const matrix = piece.matrix
  
  // 计算实际占据的边界以实现精确居中
  let minX = matrix[0].length, maxX = -1, minY = matrix.length, maxY = -1
  let hasBlocks = false
  
  matrix.forEach((row, y) => {
    row.forEach((val, x) => {
      if (val !== 0) {
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
        hasBlocks = true
      }
    })
  })

  if (!hasBlocks) return

  const pieceWidth = maxX - minX + 1
  const pieceHeight = maxY - minY + 1
  
  // 基础方块大小
  const blockSize = 25
  
  // 居中计算：将方块的几何中心对齐到画布中心
  // (canvasSize / blockSize) 是画布在方块坐标系下的宽度
  const offsetX = (canvasSize / blockSize - pieceWidth) / 2 - minX
  const offsetY = (canvasSize / blockSize - pieceHeight) / 2 - minY

  // 清空画布
  ctx.clearRect(0, 0, canvasSize, canvasSize)

  // 获取当前主题的绘制策略
  const drawStrategy = props.getDrawStrategy?.() || drawClassicStyle

  // 处理炸弹闪烁效果
  const hasBomb = matrix.some(row => row.some(val => isDynamic(val)))
  if (hasBomb) {
    const flash = Math.sin(Date.now() / 150) * 0.3 + 0.7
    ctx.globalAlpha = flash
  }

  // 使用主题策略绘制
  drawStrategy(ctx, matrix, { x: offsetX, y: offsetY }, blockSize)

  // 重置透明度
  ctx.globalAlpha = 1
}

// 绘制整个队列
const drawQueue = () => {
  // 移动端普通模式不绘制
  if (!shouldRender()) return

  // 确保 canvas 已初始化
  if (!canvasInitialized) {
    initCanvases()
  }

  // 更新炸弹位置记录
  bombIndices = []

  props.queue.forEach((piece, index) => {
    const ctx = ctxRefs.value[index]
    if (ctx && piece) {
      drawPiecePreview(ctx, piece)
      // 记录炸弹位置
      if (piece.matrix && piece.matrix.some(row => row.some(val => isDynamic(val)))) {
        bombIndices.push(index)
      }
    }
  })
}

// 检查队列是否真正发生变化（浅比较方块类型）
const hasQueueChanged = () => {
  if (props.queue.length !== lastQueueTypes.length) return true

  for (let i = 0; i < props.queue.length; i++) {
    const piece = props.queue[i]
    if (!piece || piece.type !== lastQueueTypes[i]) return true
  }
  return false
}

// 更新队列类型缓存
const updateQueueCache = () => {
  lastQueueTypes = props.queue.map(p => p?.type)
}

// 监听队列变化（使用浅比较，避免不必要的重绘）
watch(() => props.queue, () => {
  if (hasQueueChanged()) {
    updateQueueCache()
    nextTick(drawQueue)
  }
}, { immediate: true })

// 监听主题变化（主题变化时需要完整重绘）
watch(() => props.theme, () => {
  nextTick(drawQueue)
})

// 监听硬核模式切换（移动端切换到硬核模式时需要初始化并绘制）
watch(() => props.showOnMobile, (newVal) => {
  if (newVal && isMobile) {
    // 切换到硬核模式，需要重新初始化 canvas
    canvasInitialized = false
    nextTick(() => {
      initCanvases()
      drawQueue()
      updateQueueCache()
    })
  }
})

// 动画帧：只处理炸弹闪烁（精确重绘）
let animationId = null
const animateBombs = () => {
  // 移动端普通模式不绘制
  if (shouldRender() && bombIndices.length > 0) {
    // 只重绘有炸弹的 canvas，而不是整个队列
    bombIndices.forEach(index => {
      const ctx = ctxRefs.value[index]
      const piece = props.queue[index]
      if (ctx && piece) {
        drawPiecePreview(ctx, piece)
      }
    })
  }

  animationId = requestAnimationFrame(animateBombs)
}

// 组件挂载时初始化
onMounted(() => {
  nextTick(() => {
    initCanvases()
    drawQueue()
    updateQueueCache()
  })
  animateBombs()
})

onUnmounted(() => {
  if (animationId) {
    cancelAnimationFrame(animationId)
  }
  // 清理状态
  canvasInitialized = false
  lastQueueTypes = []
  bombIndices = []
})
</script>

<style scoped>
.next-queue-panel {
  display: none;
}

/* ========== 桌面端样式 ========== */
@media (min-width: 769px) {
  .next-queue-panel {
    display: flex;
    flex-direction: column;
    padding: 12px 8px;
    width: 90px;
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
    height: 80px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.15);
  }

  /* Bag 分隔线 - 始终占位，通过透明度控制显示 */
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
    opacity: 0;
    transition: opacity 0.2s ease;
  }
  
  .bag-separator.visible {
    opacity: 1;
  }
}

/* ========== 移动端样式 (硬核模式下显示) ========== */
@media (max-width: 768px) {
  /* 默认隐藏 */
  .next-queue-panel {
    display: none !important;
  }
  
  /* 移动端队列 - 只有 mobile-visible 才显示 */
  .next-queue-panel.mobile-visible {
    display: flex !important;
    flex-direction: column;
    position: fixed;
    left: 6%;
    top: 33%;
    transform: translateY(-50%);
    z-index: 50; /* 降低层级，避免遮挡 game-board 内的特效文字 */
    
    /* 星空科幻机甲风格 */
    background: linear-gradient(135deg, 
      rgba(10, 10, 20, 0.95) 0%, 
      rgba(20, 25, 40, 0.9) 50%,
      rgba(10, 15, 25, 0.95) 100%
    );
    border: 1px solid rgba(78, 204, 163, 0.4);
    border-left: 2px solid #4ecca3;
    border-radius: 0 8px 8px 0;
    padding: 6px 4px;
    
    /* 机甲切角效果 */
    clip-path: polygon(
      0 0,
      100% 0,
      100% calc(100% - 8px),
      calc(100% - 8px) 100%,
      0 100%
    );
    
    /* 发光效果 */
    box-shadow: 
      0 0 10px rgba(78, 204, 163, 0.3),
      inset 0 0 20px rgba(0, 0, 0, 0.5),
      0 0 1px rgba(78, 204, 163, 0.8);
      
    /* 入场动画 */
    animation: slideInLeft 0.3s ease-out;
  }
  
  @keyframes slideInLeft {
    from {
      opacity: 0;
      transform: translateY(-50%) translateX(-20px);
    }
    to {
      opacity: 1;
      transform: translateY(-50%) translateX(0);
    }
  }
  
  .next-queue-panel.mobile-visible h3 {
    display: block;
    font-size: 0.5rem;
    margin: 0 0 4px 0;
    text-align: center;
    color: #4ecca3;
    font-weight: bold;
    text-transform: uppercase;
    letter-spacing: 1px;
    text-shadow: 0 0 4px rgba(78, 204, 163, 0.6);
  }
  
  .next-queue-panel.mobile-visible .queue-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    align-items: center;
  }
  
  .next-queue-panel.mobile-visible .queue-item-canvas {
    width: 36px;
    height: 36px;
    border-radius: 3px;
    background: rgba(0, 0, 0, 0.4);
    border: 1px solid rgba(78, 204, 163, 0.2);
    
    /* 全息投影效果 */
    filter: drop-shadow(0 0 2px rgba(78, 204, 163, 0.3));
  }
  
  /* 移动端 Bag 分隔线：紧凑风格，默认隐藏 */
  .next-queue-panel.mobile-visible .bag-separator {
    width: 28px;
    height: 2px;
    background: linear-gradient(90deg,
      transparent 0%,
      #4ecca3 30%,
      #4ecca3 70%,
      transparent 100%
    );
    margin: 3px auto;
    border-radius: 1px;
    box-shadow: 0 0 4px rgba(78, 204, 163, 0.5);
    opacity: 0;
    transition: opacity 0.2s ease;
  }
  
  .next-queue-panel.mobile-visible .bag-separator.visible {
    opacity: 1;
  }
  
  /* 装饰：左侧发光条 */
  .next-queue-panel.mobile-visible::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    width: 2px;
    height: 100%;
    background: linear-gradient(
      to bottom,
      transparent 0%,
      #4ecca3 20%,
      #4ecca3 80%,
      transparent 100%
    );
    box-shadow: 0 0 6px #4ecca3;
  }
  
  /* 装饰：底部角标 */
  .next-queue-panel.mobile-visible::after {
    content: '';
    position: absolute;
    bottom: 4px;
    right: 4px;
    width: 8px;
    height: 8px;
    border-right: 2px solid rgba(78, 204, 163, 0.6);
    border-bottom: 2px solid rgba(78, 204, 163, 0.6);
  }
}
</style>
