<template>
  <div class="garbage-queue-wrapper">
    <!-- 我的垃圾行槽（左侧，接收对手的攻击） -->
    <div class="queue-side mine-side">
      <div class="bars-container">
        <div
          v-for="(bar, index) in incomingBars"
          :key="`mine-${index}`"
          class="garbage-bar mine-bar"
          :class="[`status-${bar.status}`, { 'cancelled': bar.cancelled }]"
          :style="{ height: `${bar.height}px` }"
        >
          <span class="bar-amount" v-if="bar.amount > 1">{{ bar.amount }}</span>
        </div>
      </div>
      <div class="queue-label mine-label" v-if="incomingTotal > 0">我的</div>
    </div>

    <!-- 对手的垃圾行槽（右侧，接收我的攻击） -->
    <div class="queue-side opponent-side">
      <div class="bars-container">
        <div
          v-for="(bar, index) in outgoingBars"
          :key="`opp-${index}`"
          class="garbage-bar opponent-bar"
          :style="{ height: `${bar.height}px` }"
        >
          <span class="bar-amount" v-if="bar.amount > 1">{{ bar.amount }}</span>
        </div>
      </div>
      <div class="queue-label opponent-label" v-if="outgoingTotal > 0">对手</div>
    </div>

    <!-- 状态指示器（底部居中） -->
    <div class="status-indicators" v-if="combo > 0 || b2bLevel > 0">
      <!-- B2B 指示器 -->
      <div class="indicator-item b2b-indicator" v-if="b2bLevel > 0">
        <span class="label">B2B</span>
        <span class="value">{{ b2bLevel }}</span>
        <div class="surge-badge" v-if="b2bCharge > 0">
          <span class="surge-icon">⚡</span>
        </div>
      </div>

      <!-- Combo 指示器 -->
      <div class="indicator-item combo-indicator" v-if="combo > 0">
        <span class="label">Combo</span>
        <span class="value">{{ combo }}</span>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch } from 'vue'

export default {
  name: 'GarbageQueue',
  props: {
    // 发送槽数据（我发给对手的）
    outgoingQueue: {
      type: Array,
      default: () => []
    },
    // 接收槽数据（对手发给我的）
    incomingQueue: {
      type: Array,
      default: () => []
    },
    // 向后兼容
    queue: {
      type: Array,
      default: () => []
    },
    pendingAmount: {
      type: Number,
      default: 0
    },
    combo: {
      type: Number,
      default: 0
    },
    b2bLevel: {
      type: Number,
      default: 0
    },
    b2bCharge: {
      type: Number,
      default: 0
    }
  },
  setup(props) {
    const cancelledBars = ref(new Set())
    const MAX_BARS = 15
    const BAR_HEIGHT_MULTIPLIER = 15 // 每行高度

    // 计算发送槽总数（我发给对手的）
    const outgoingTotal = computed(() => {
      return props.outgoingQueue.reduce((sum, a) => sum + a.amount, 0)
    })

    // 计算接收槽总数（对手发给我的）
    const incomingTotal = computed(() => {
      if (props.incomingQueue.length > 0) {
        return props.incomingQueue.reduce((sum, a) => sum + a.amount, 0)
      }
      return props.pendingAmount
    })

    // 计算发送槽显示条（右侧）
    const outgoingBars = computed(() => {
      const bars = []
      let remaining = outgoingTotal.value

      for (let i = 0; i < Math.min(props.outgoingQueue.length, MAX_BARS); i++) {
        const attack = props.outgoingQueue[i]
        const amount = Math.min(attack.amount, remaining)

        bars.push({
          amount: amount,
          height: amount * BAR_HEIGHT_MULTIPLIER
        })

        remaining -= amount
        if (remaining <= 0) break
      }

      return bars
    })

    // 计算接收槽显示条（左侧）
    const incomingBars = computed(() => {
      const bars = []
      let remaining = incomingTotal.value

      const sourceQueue = props.incomingQueue.length > 0 ? props.incomingQueue : props.queue

      for (let i = 0; i < Math.min(sourceQueue.length, MAX_BARS); i++) {
        const attack = sourceQueue[i]
        const amount = Math.min(attack.amount, remaining)

        bars.push({
          amount: amount,
          height: amount * BAR_HEIGHT_MULTIPLIER,
          status: attack.status || 'active',
          cancelled: cancelledBars.value.has(i)
        })

        remaining -= amount
        if (remaining <= 0) break
      }

      return bars
    })

    // 监听接收槽数量变化（抵消动画）
    let previousIncoming = incomingTotal.value
    watch(incomingTotal, (newTotal) => {
      if (newTotal < previousIncoming) {
        triggerCancelAnimation()
      }
      previousIncoming = newTotal
    })

    const triggerCancelAnimation = () => {
      if (incomingBars.value.length > 0) {
        cancelledBars.value.add(incomingBars.value.length - 1)
        setTimeout(() => {
          cancelledBars.value.clear()
        }, 500)
      }
    }

    return {
      outgoingTotal,
      incomingTotal,
      outgoingBars,
      incomingBars
    }
  }
}
</script>

<style scoped>
/* 包裹容器：覆盖整个游戏区域，但允许溢出到两侧 */
.garbage-queue-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 100;
}

/* 单个槽位容器 */
.queue-side {
  position: absolute;
  bottom: 0;
  width: 10px;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
}

.mine-side {
  left: -15px; /* 紧贴左侧边界 */
}

.opponent-side {
  right: -15px; /* 紧贴右侧边界 */
}

/* 容器内部的条形堆叠 */
.bars-container {
  display: flex;
  flex-direction: column-reverse; /* 从下往上堆叠 */
  gap: 2px;
  width: 100%;
}

/* 标签 */
.queue-label {
  position: absolute;
  top: -25px;
  font-size: 10px;
  font-weight: bold;
  white-space: nowrap;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  color: white;
  opacity: 0.8;
}

.mine-label {
  color: #ffaa00;
  border: 1px solid rgba(255, 170, 0, 0.4);
}

.opponent-label {
  color: #ff4444;
  border: 1px solid rgba(255, 68, 68, 0.4);
}

/* 垃圾行条基础样式 */
.garbage-bar {
  width: 100%;
  border-radius: 2px;
  border: 1px solid;
  position: relative;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  animation: slideUp 0.3s ease-out;
}

/* 我的槽（左侧）- 状态颜色 */
.mine-bar.status-queued {
  background: rgba(255, 255, 100, 0.6);
  border-color: rgba(255, 255, 100, 0.8);
  box-shadow: 0 0 5px rgba(255, 255, 100, 0.3);
}

.mine-bar.status-winding {
  background: rgba(255, 165, 0, 0.8);
  border-color: rgba(255, 165, 0, 1);
  box-shadow: 0 0 8px rgba(255, 165, 0, 0.5);
  animation: pulse 0.8s ease-in-out infinite;
}

.mine-bar.status-active {
  background: linear-gradient(to top, #ff4444, #ff6666);
  border-color: #ff8888;
  box-shadow: 0 0 10px rgba(255, 68, 68, 0.6);
  animation: pulse 0.5s ease-in-out infinite;
}

/* 对手槽（右侧）- 统一蓝色（表示我发出的攻击） */
.opponent-bar {
  background: linear-gradient(to top, #4488ff, #66aaff);
  border-color: #88ccff;
  box-shadow: 0 0 8px rgba(68, 136, 255, 0.5);
}

/* 抵消动画 */
.garbage-bar.cancelled {
  background: #ffffff !important;
  border-color: #ffffff !important;
  box-shadow: 0 0 15px #ffffff !important;
  transform: scaleX(1.5);
  opacity: 0;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

/* 状态指示器（居中） */
.status-indicators {
  position: absolute;
  left: 50%;
  bottom: -50px;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  white-space: nowrap;
}

.indicator-item {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  padding: 4px 10px;
  display: flex;
  align-items: center;
  gap: 6px;
  box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
}

.b2b-indicator { border-color: rgba(102, 170, 255, 0.4); }
.combo-indicator { border-color: rgba(102, 255, 170, 0.4); }

.indicator-item .label {
  font-size: 10px;
  font-weight: bold;
  text-transform: uppercase;
  letter-spacing: 1px;
  opacity: 0.7;
}

.indicator-item .value {
  font-size: 16px;
  font-weight: 900;
  font-style: italic;
}

.b2b-indicator .value { color: #66aaff; text-shadow: 0 0 10px rgba(102, 170, 255, 0.5); }
.combo-indicator .value { color: #66ffaa; text-shadow: 0 0 10px rgba(102, 255, 170, 0.5); }

/* 移动端适配 */
@media (max-width: 768px) {
  .mine-side { left: -8px; width: 6px; }
  .opponent-side { right: -8px; width: 6px; }
  .status-indicators { bottom: -45px; scale: 0.9; }
}
</style>
