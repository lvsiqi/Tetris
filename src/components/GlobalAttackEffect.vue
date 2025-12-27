<template>
  <Teleport to="body">
    <div class="global-attack-layer">
      <div 
        v-for="effect in effects" 
        :key="effect.id" 
        class="tank-attack-particle"
        :style="effect.style"
      >
        <div class="particle-visual">
          <div class="particle-core" :style="{ backgroundColor: effect.color }"></div>
          <div class="particle-trail" :style="{ background: `linear-gradient(to right, transparent, ${effect.color})` }"></div>
        </div>
        <div class="particle-number">{{ effect.amount }}</div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  garbageQueueRef: {
    type: Object,
    default: null
  },
  opponentBoardRef: {
    type: Object,
    default: null
  },
  defaultColor: {
    type: String,
    default: '#00f2ff'
  }
})

const effects = ref([])
let effectId = 0

/**
 * 发送攻击特效：从本地发送槽 -> 对手接收槽
 */
const trigger = (amount, colorOverride) => {
  if (!props.garbageQueueRef || !props.opponentBoardRef) return

  // 1. 获取起点：本地发送槽 (outgoingTankRef)
  const startEl = props.garbageQueueRef.outgoingTankRef
  if (!startEl) return
  const startRect = startEl.getBoundingClientRect()

  // 2. 获取终点：对手接收槽 (incomingQueueRef)
  const endEl = props.opponentBoardRef.incomingQueueRef
  if (!endEl) return
  const endRect = endEl.getBoundingClientRect()

  createEffect(startRect, endRect, amount, colorOverride || props.defaultColor)
}

/**
 * 接收攻击特效：从对手发送槽 -> 本地接收槽
 */
const triggerIncoming = (amount, colorOverride) => {
  if (!props.garbageQueueRef || !props.opponentBoardRef) return

  // 1. 获取起点：对手小窗的发送槽位置（右侧槽）
  // 由于小窗没有单独暴露发送槽 ref，使用整个小窗容器作为起点
  const opponentContainer = props.opponentBoardRef.$el || props.opponentBoardRef
  if (!opponentContainer) return
  const startRect = opponentContainer.getBoundingClientRect()

  // 2. 获取终点：本地接收槽 (incomingTankRef)
  const endEl = props.garbageQueueRef.incomingTankRef
  if (!endEl) return
  const endRect = endEl.getBoundingClientRect()

  // 使用红色/橙色表示接收到的攻击
  createEffect(startRect, endRect, amount, colorOverride || '#ff4444')
}

/**
 * 通用特效创建函数
 */
const createEffect = (startRect, endRect, amount, color) => {
  // 如果元素不可见（宽高为0），则不触发
  if (startRect.width === 0 || endRect.width === 0) return

  // 计算中心点
  const startX = startRect.left + startRect.width / 2
  const startY = startRect.top + startRect.height / 2
  const endX = endRect.left + endRect.width / 2
  const endY = endRect.top + endRect.height / 2

  // 计算旋转角度 (弧度转角度)
  const angle = Math.atan2(endY - startY, endX - startX) * 180 / Math.PI

  const id = effectId++

  const effect = {
    id,
    amount,
    color,
    style: {
      '--start-x': `${startX}px`,
      '--start-y': `${startY}px`,
      '--end-x': `${endX}px`,
      '--end-y': `${endY}px`,
      '--angle': `${angle}deg`
    }
  }

  effects.value.push(effect)

  // 动画结束后移除
  setTimeout(() => {
    effects.value = effects.value.filter(e => e.id !== id)
  }, 1000)
}

defineExpose({
  trigger,
  triggerIncoming
})
</script>

<style scoped>
.global-attack-layer {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  z-index: 9999;
  overflow: hidden;
}

.tank-attack-particle {
  position: absolute;
  left: 0;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: tank-fly 0.8s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

.particle-visual {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: rotate(var(--angle));
}

.particle-core {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  box-shadow: 0 0 15px currentColor, 0 0 30px currentColor;
  z-index: 2;
}

.particle-trail {
  position: absolute;
  right: 6px;
  width: 80px;
  height: 4px;
  border-radius: 2px;
  transform-origin: right center;
}

.particle-number {
  position: absolute;
  top: -25px;
  color: #fff;
  font-family: 'Orbitron', sans-serif;
  font-weight: 900;
  font-size: 20px;
  text-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
  font-style: italic;
  z-index: 3;
}

@keyframes tank-fly {
  0% {
    transform: translate(var(--start-x), var(--start-y)) scale(0.5);
    opacity: 0;
  }
  20% {
    opacity: 1;
    transform: translate(var(--start-x), var(--start-y)) scale(1.2);
  }
  100% {
    transform: translate(var(--end-x), var(--end-y)) scale(0.8);
    opacity: 0;
  }
}
</style>
