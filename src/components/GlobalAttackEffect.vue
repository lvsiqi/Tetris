<template>
  <Teleport to="body">
    <div v-show="!paused" class="global-attack-layer">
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
import { EFFECT_TUNING } from '../game/config/effectsConfig'
import { prefersReducedMotion } from '../game/utils/motion'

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
  },
  paused: {
    type: Boolean,
    default: false
  }
})

const effects = ref([])
let effectId = 0

/**
 * 发送攻击特效：从本地发送槽 -> 对手小窗
 */
const trigger = (amount, colorOverride) => {
  if (!props.garbageQueueRef || !props.opponentBoardRef) return

  // 1. 获取起点：本地发送槽 (outgoingTankRef)
  const startEl = props.garbageQueueRef.outgoingTankRef
  if (!startEl) return
  const startRect = startEl.getBoundingClientRect()

  // 2. 获取终点：对手小窗容器
  const endEl = props.opponentBoardRef.$el
  if (!endEl) return
  const endRect = endEl.getBoundingClientRect()

  createEffect(startRect, endRect, amount, colorOverride || props.defaultColor)
}

/**
 * 接收攻击特效：从对手小窗 -> 本地接收槽
 */
const triggerIncoming = (amount, colorOverride) => {
  if (!props.garbageQueueRef || !props.opponentBoardRef) return

  // 1. 获取起点：对手小窗容器
  const startEl = props.opponentBoardRef.$el
  if (!startEl) return
  const startRect = startEl.getBoundingClientRect()

  // 2. 获取终点：本地接收槽 (incomingTankRef)
  const endEl = props.garbageQueueRef.incomingTankRef
  if (!endEl) return
  const endRect = endEl.getBoundingClientRect()

  // 使用红色表示接收到的攻击
  createEffect(startRect, endRect, amount, colorOverride || '#ff4444')
}

/**
 * 通用特效创建函数
 */
const createEffect = (startRect, endRect, amount, color) => {
  // 如果元素不可见（宽高为0），则不触发
  if (startRect.width === 0 || endRect.width === 0) return
  // 减少动效 / 后台时不做横跨界面的飞行
  if (props.paused || document.hidden || prefersReducedMotion()) return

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
      '--angle': `${angle}deg`,
      '--attack-duration': `${EFFECT_TUNING.attack.durationMs}ms`,
      '--fx-color': color,
      color: color
    }
  }

  effects.value.push(effect)

  // 动画结束后移除
  setTimeout(() => {
    effects.value = effects.value.filter(e => e.id !== id)
  }, EFFECT_TUNING.attack.cleanupMs)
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
  z-index: var(--z-attack, 320);
  overflow: hidden;
}

.tank-attack-particle {
  position: absolute;
  left: 0;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: tank-fly var(--attack-duration, 800ms) cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

.particle-visual {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  transform: rotate(var(--angle));
}

.particle-core {
  width: 16px;
  height: 16px;
  border-radius: 3px;
  border: 1px solid rgba(255, 255, 255, 0.8);
  transform: rotate(45deg);
  box-shadow: 0 0 18px currentColor, 0 0 35px currentColor;
  z-index: 2;
}

.particle-trail {
  position: absolute;
  right: 8px;
  width: 100px;
  height: 5px;
  border-radius: 3px;
  transform-origin: right center;
}

.particle-number {
  position: absolute;
  top: -30px;
  color: #fff;
  font-family: var(--font-num), var(--font-ui);
  font-weight: 700;
  font-size: 21px;
  letter-spacing: 0.03em;
  text-shadow: 0 0 14px var(--fx-color, var(--fx-cyan)), 0 2px 5px rgba(0, 0, 0, 0.75);
  z-index: 3;
}

@keyframes tank-fly {
  0% {
    transform: translate(var(--start-x), var(--start-y)) scale(0.5);
    opacity: 0;
  }
  20% {
    opacity: 1;
    transform: translate(var(--start-x), var(--start-y)) scale(1.3);
  }
  100% {
    transform: translate(var(--end-x), var(--end-y)) scale(0.9);
    opacity: 0;
  }
}
</style>
