<template>
  <div class="garbage-queue-container" :class="{ 'has-garbage': pendingAmount > 0 }">
    <!-- 垃圾行指示器 -->
    <div class="garbage-bars" v-if="pendingAmount > 0">
      <div class="garbage-label">垃圾行</div>
      <div class="bars-wrapper">
        <!-- 显示垃圾行条 -->
        <div
          v-for="(bar, index) in displayBars"
          :key="index"
          class="garbage-bar"
          :class="{ 'cancelled': bar.cancelled }"
          :style="{ height: `${bar.height}px`, animationDelay: `${index * 50}ms` }"
        >
          <span class="bar-amount" v-if="bar.amount > 1">{{ bar.amount }}</span>
        </div>

        <!-- 总数显示（超过10行时） -->
        <div class="total-amount" v-if="pendingAmount > 10">
          {{ pendingAmount }}
        </div>
      </div>
    </div>

    <!-- B2B Charge 指示器 -->
    <div class="b2b-charge" v-if="b2bLevel > 0">
      <div class="b2b-info">
        <span class="b2b-label">B2B</span>
        <span class="b2b-level">{{ b2bLevel }}</span>
      </div>

      <!-- Surge 充能指示 -->
      <div class="surge-indicator" v-if="b2bCharge > 0">
        <span class="surge-icon">⚡</span>
        <span class="surge-text">Surge</span>
      </div>
    </div>

    <!-- Combo 指示器 -->
    <div class="combo-indicator" v-if="combo > 0">
      <span class="combo-label">Combo</span>
      <span class="combo-value">{{ combo }}</span>
    </div>
  </div>
</template>

<script>
import { ref, computed, watch } from 'vue'

export default {
  name: 'GarbageQueue',
  props: {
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

    // 计算显示的垃圾行条
    const displayBars = computed(() => {
      const bars = []
      const maxBars = 10 // 最多显示 10 条

      // 将队列中的垃圾行转换为显示条
      let remaining = props.pendingAmount
      let barIndex = 0

      for (const garbage of props.queue) {
        if (barIndex >= maxBars) break

        const amount = Math.min(garbage.amount, remaining)
        bars.push({
          amount: amount,
          height: Math.min(amount * 20, 200), // 每行 20px，最高 200px
          cancelled: cancelledBars.value.has(barIndex)
        })

        remaining -= amount
        barIndex++

        if (remaining <= 0) break
      }

      return bars
    })

    // 监听垃圾行数量变化（用于抵消动画）
    let previousAmount = props.pendingAmount
    watch(() => props.pendingAmount, (newAmount) => {
      if (newAmount < previousAmount) {
        // 垃圾行减少，触发抵消动画
        triggerCancelAnimation()
      }
      previousAmount = newAmount
    })

    // 触发抵消动画
    const triggerCancelAnimation = () => {
      // 标记最后一个条为已抵消
      if (displayBars.value.length > 0) {
        cancelledBars.value.add(displayBars.value.length - 1)

        // 500ms 后清除标记
        setTimeout(() => {
          cancelledBars.value.clear()
        }, 500)
      }
    }

    return {
      displayBars,
      cancelledBars
    }
  }
}
</script>

<style scoped>
.garbage-queue-container {
  position: fixed;
  left: 20px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  gap: 15px;
  z-index: 100;
  pointer-events: none;
}

/* 垃圾行条容器 */
.garbage-bars {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.garbage-label {
  font-size: 12px;
  font-weight: bold;
  color: #ff4444;
  text-shadow: 0 0 5px rgba(255, 68, 68, 0.5);
  animation: pulse 1s ease-in-out infinite;
}

.bars-wrapper {
  display: flex;
  flex-direction: column;
  gap: 4px;
  position: relative;
}

/* 单个垃圾行条 */
.garbage-bar {
  width: 30px;
  background: linear-gradient(135deg, #ff4444 0%, #cc0000 100%);
  border-radius: 4px;
  border: 2px solid #ff6666;
  box-shadow:
    0 0 10px rgba(255, 68, 68, 0.5),
    inset 0 0 5px rgba(255, 255, 255, 0.2);
  position: relative;
  animation: slideIn 0.3s ease-out;
  transition: all 0.3s ease;
}

.garbage-bar.cancelled {
  background: linear-gradient(135deg, #ffff00 0%, #ffaa00 100%);
  animation: flash 0.5s ease-out;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateX(-20px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

@keyframes flash {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.3;
    box-shadow: 0 0 20px rgba(255, 255, 0, 0.8);
  }
}

.bar-amount {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 10px;
  font-weight: bold;
  color: white;
  text-shadow: 0 0 3px black;
}

/* 总数显示 */
.total-amount {
  position: absolute;
  top: -10px;
  right: -25px;
  background: rgba(255, 68, 68, 0.9);
  color: white;
  font-size: 14px;
  font-weight: bold;
  padding: 4px 8px;
  border-radius: 12px;
  border: 2px solid #ff6666;
  box-shadow: 0 0 10px rgba(255, 68, 68, 0.5);
}

/* B2B Charge 指示器 */
.b2b-charge {
  background: rgba(0, 100, 255, 0.1);
  backdrop-filter: blur(10px);
  border: 2px solid rgba(0, 100, 255, 0.5);
  border-radius: 8px;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  animation: fadeIn 0.3s ease-out;
}

.b2b-info {
  display: flex;
  align-items: center;
  gap: 6px;
}

.b2b-label {
  font-size: 12px;
  font-weight: bold;
  color: #66aaff;
}

.b2b-level {
  font-size: 16px;
  font-weight: bold;
  color: #0066ff;
  text-shadow: 0 0 5px rgba(0, 102, 255, 0.5);
}

/* Surge 充能指示 */
.surge-indicator {
  display: flex;
  align-items: center;
  gap: 4px;
  background: linear-gradient(135deg, #ffdd00 0%, #ff8800 100%);
  border-radius: 6px;
  padding: 4px 8px;
  animation: surge-pulse 0.8s ease-in-out infinite;
}

.surge-icon {
  font-size: 16px;
  animation: rotate 2s linear infinite;
}

.surge-text {
  font-size: 11px;
  font-weight: bold;
  color: #663300;
}

@keyframes surge-pulse {
  0%, 100% {
    transform: scale(1);
    box-shadow: 0 0 10px rgba(255, 221, 0, 0.5);
  }
  50% {
    transform: scale(1.05);
    box-shadow: 0 0 20px rgba(255, 221, 0, 0.8);
  }
}

@keyframes rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

/* Combo 指示器 */
.combo-indicator {
  background: rgba(0, 255, 100, 0.1);
  backdrop-filter: blur(10px);
  border: 2px solid rgba(0, 255, 100, 0.5);
  border-radius: 8px;
  padding: 6px 10px;
  display: flex;
  align-items: center;
  gap: 6px;
  animation: fadeIn 0.3s ease-out;
}

.combo-label {
  font-size: 11px;
  font-weight: bold;
  color: #66ffaa;
}

.combo-value {
  font-size: 14px;
  font-weight: bold;
  color: #00ff66;
  text-shadow: 0 0 5px rgba(0, 255, 102, 0.5);
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: scale(0.8);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.6;
  }
}

/* 移动端适配 */
@media (max-width: 768px) {
  .garbage-queue-container {
    left: 10px;
    scale: 0.9;
  }

  .garbage-bar {
    width: 25px;
  }

  .b2b-charge,
  .combo-indicator {
    padding: 6px 8px;
  }
}
</style>
