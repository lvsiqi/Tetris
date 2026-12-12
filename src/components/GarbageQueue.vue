<template>
  <div class="garbage-queue-wrapper" :style="{ '--attack-color': outgoingColor }">
    <!-- 40行竞速模式：左侧显示进度条 -->
    <div
      v-if="gameMode === 'SPRINT'"
      class="queue-side mine-side sprint-progress"
    >
      <div class="energy-tank">
        <div class="tank-frame"></div>
        <div class="tank-glass"></div>
        <div
          class="energy-fill sprint-fill"
          :style="sprintFillStyle"
        >
          <div class="energy-glow"></div>
        </div>
        <div class="tank-markers">
          <div v-for="i in 4" :key="i" class="marker"></div>
        </div>
      </div>
      <div class="queue-label sprint-label sprint-label-bottom">
        <span class="label-value">{{ lines }}</span>
        <span class="label-text">/40</span>
      </div>
    </div>

    <!-- 非竞速模式：我的垃圾行槽（左侧，接收对手的攻击） -->
    <div
      v-else
      ref="incomingTankRef"
      class="queue-side mine-side"
      :class="{ 'danger': incomingTotal >= 12, 'warning': incomingTotal >= 6 }"
    >
      <div class="energy-tank">
        <div class="tank-frame"></div>
        <div class="tank-glass"></div>

        <!-- 接收槽分段显示 -->
        <div class="energy-segments">
          <div
            v-for="(garbage, index) in sortedIncomingQueue"
            :key="index"
            class="energy-segment"
            :class="garbage.status"
            :style="getSegmentStyle(garbage)"
          >
            <div v-if="garbage.status === 'active'" class="pulse-glow"></div>
          </div>
        </div>

        <div class="tank-markers">
          <div v-for="i in 4" :key="i" class="marker"></div>
        </div>
      </div>
      <div class="queue-label mine-label" v-if="incomingTotal > 0">
        <span class="label-text">INCOMING</span>
        <span class="label-value">{{ incomingTotal }}</span>
      </div>
    </div>

    <!-- 我的攻击槽（右侧，所有模式都显示，包括竞速模式） -->
    <div
      ref="outgoingTankRef"
      class="queue-side opponent-side"
      :class="{ 'active': outgoingTotal > 0 }"
      :style="{ color: outgoingColor }"
    >
      <div class="energy-tank">
        <div class="tank-frame"></div>
        <div class="tank-glass"></div>
        <div
          class="energy-fill"
          :style="outgoingFillStyle"
        >
          <div class="energy-glow"></div>
        </div>
        <div class="tank-markers">
          <div v-for="i in 4" :key="i" class="marker"></div>
        </div>
      </div>
      <div class="queue-label opponent-label" v-if="outgoingTotal > 0">
        <span class="label-text">OUTGOING</span>
        <span class="label-value">{{ outgoingTotal }}</span>
      </div>
    </div>

    <!-- 攻击特效层 -->
    <div class="attack-effects-layer">
      <div
        v-for="effect in attackEffects"
        :key="effect.id"
        class="attack-effect"
        :style="effect.style"
      >
        <div class="attack-number">{{ effect.amount }}</div>
        <div class="meteor-trail"></div>
      </div>
    </div>
  </div>
</template>

<script>
import { computed, ref } from 'vue'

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
    // 发送槽颜色（TETR.IO 风格）
    outgoingColor: {
      type: String,
      default: '#00f2ff'
    },
    // 游戏模式
    gameMode: {
      type: String,
      default: 'CLASSIC'
    },
    // 当前消除行数（40行竞速用）
    lines: {
      type: Number,
      default: 0
    }
  },
  setup(props) {
    const MAX_CAPACITY = 20 // 最大容量（对应游戏区高度）
    const SPRINT_TARGET = 40 // 40行竞速目标
    const attackEffects = ref([])
    const outgoingTankRef = ref(null)
    const incomingTankRef = ref(null)
    let effectId = 0

    // 触发攻击特效
    const triggerAttack = (amount) => {
      if (amount <= 0) return

      const id = effectId++
      const effect = {
        id,
        amount,
        style: {
          top: `${Math.random() * 40 + 30}%`, // 随机高度
        }
      }

      attackEffects.value.push(effect)

      // 动画结束后移除
      setTimeout(() => {
        attackEffects.value = attackEffects.value.filter(e => e.id !== id)
      }, 1000)
    }

    // 计算接收槽总数
    const incomingTotal = computed(() => {
      if (!props.incomingQueue) return 0
      return props.incomingQueue.reduce((sum, a) => sum + a.amount, 0)
    })

    // 计算发送槽总数
    const outgoingTotal = computed(() => {
      return props.outgoingQueue.reduce((sum, a) => sum + a.amount, 0)
    })

    // 排序后的接收队列（确保 active 在最下方）
    const sortedIncomingQueue = computed(() => {
      if (!props.incomingQueue) return []
      // 复制一份并反转，因为 template 中是从下往上堆叠，或者我们直接用 flex-direction: column-reverse
      // 这里我们保持原序，但在样式中处理位置，或者直接反转数组
      return [...props.incomingQueue].reverse()
    })

    // 获取分段样式
    const getSegmentStyle = (garbage) => {
      const height = (garbage.amount / MAX_CAPACITY) * 100
      // 两阶段状态机：pending(待激活/缓冲中) → active(已激活/红色)
      let color = '#ffaa00' // 待激活 (Pending) - 橙黄色

      if (garbage.status === 'active') {
        color = '#ff0044' // 已激活 (Active) - 红色
      }

      return {
        height: `${height}%`,
        '--segment-color': color,
        background: `linear-gradient(to top, ${color}66, ${color}aa)`
      }
    }

    // 对手槽位样式
    const outgoingFillStyle = computed(() => {
      const percentage = Math.min((outgoingTotal.value / MAX_CAPACITY) * 100, 100)
      const color = props.outgoingColor // 使用传入的动态颜色
      return {
        height: `${percentage}%`,
        background: `linear-gradient(to top, ${color}88, ${color})`,
        boxShadow: `0 0 15px ${color}88, inset 0 0 10px ${color}`
      }
    })

    // 40行竞速进度条样式
    const sprintFillStyle = computed(() => {
      const percentage = Math.min((props.lines / SPRINT_TARGET) * 100, 100)
      // 颜色随进度变化：蓝色 → 青色 → 绿色 → 黄绿 → 金色 → 橙色 → 红色
      let color
      if (percentage < 15) {
        color = '#4169e1' // 蓝色 (0-6行)
      } else if (percentage < 30) {
        color = '#00bfff' // 深天蓝 (6-12行)
      } else if (percentage < 45) {
        color = '#00f2ff' // 青色 (12-18行)
      } else if (percentage < 60) {
        color = '#4ecca3' // 绿色 (18-24行)
      } else if (percentage < 75) {
        color = '#7ed321' // 黄绿色 (24-30行)
      } else if (percentage < 85) {
        color = '#ffd700' // 金色 (30-34行)
      } else if (percentage < 95) {
        color = '#ff8c00' // 橙色 (34-38行)
      } else if (percentage < 100) {
        color = '#ff6347' // 番茄红 (38-39行)
      } else {
        color = '#ff1744' // 完成时亮红色 (40行)
      }

      return {
        height: `${percentage}%`,
        background: `linear-gradient(to top, ${color}88, ${color})`,
        boxShadow: `0 0 15px ${color}88, inset 0 0 10px ${color}`,
        '--glow-color': color
      }
    })

    return {
      incomingTotal,
      outgoingTotal,
      outgoingFillStyle,
      sprintFillStyle,
      sortedIncomingQueue,
      getSegmentStyle,
      attackEffects,
      triggerAttack,
      outgoingTankRef,
      incomingTankRef
    }
  }
}
</script>

<style scoped>
.garbage-queue-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: var(--z-board-fx, 100);
}

/* 攻击特效 */
.attack-effects-layer {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.attack-effect {
  position: absolute;
  left: -50px;
  display: flex;
  align-items: center;
  animation: meteor-fly 0.8s cubic-bezier(0.4, 0, 0.2, 1) forwards;
  z-index: 10;
}

.attack-number {
  color: #fff;
  font-family: var(--font-num), var(--font-ui);
  font-weight: 700;
  font-size: 20px;
  letter-spacing: 0.03em;
  text-shadow: 0 0 12px var(--attack-color, var(--fx-cyan)), 0 0 26px var(--attack-color, var(--fx-cyan));
  margin-right: 10px;
  font-style: italic;
}

.meteor-trail {
  width: 60px;
  height: 4px;
  background: linear-gradient(to right, transparent, var(--attack-color, var(--fx-cyan)), #fff);
  border-radius: 2px;
  box-shadow: 0 0 15px var(--attack-color, var(--fx-cyan));
  position: relative;
}

.meteor-trail::after {
  content: '';
  position: absolute;
  right: -2px;
  top: 50%;
  transform: translateY(-50%);
  width: 8px;
  height: 8px;
  background: #fff;
  border-radius: 50%;
  box-shadow: 0 0 10px #fff, 0 0 20px var(--attack-color, var(--fx-cyan));
}

@keyframes meteor-fly {
  0% {
    transform: translateX(0) scale(0.5);
    opacity: 0;
  }
  20% {
    opacity: 1;
    transform: translateX(50px) scale(1.2);
  }
  100% {
    transform: translateX(350px) scale(0.8);
    opacity: 0;
  }
}

.queue-side {
  position: absolute;
  bottom: 0;
  width: 12px;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  transition: all 0.3s ease;
}

.mine-side {
  left: -18px;
}

.opponent-side {
  right: -18px;
}

/* 能量槽容器 */
.energy-tank {
  position: relative;
  width: 100%;
  height: 100%;
  background: rgba(0, 20, 40, 0.4);
  border: 1px solid rgba(0, 242, 255, 0.2);
  overflow: hidden;
  box-shadow: inset 0 0 10px rgba(0, 0, 0, 0.5);
}

/* 机甲风格外框 */
.tank-frame {
  position: absolute;
  inset: -1px;
  border: 1px solid rgba(0, 242, 255, 0.3);
  pointer-events: none;
}

.tank-frame::before,
.tank-frame::after {
  content: '';
  position: absolute;
  width: 4px;
  height: 4px;
  border: 1px solid #00f2ff;
}

.mine-side .tank-frame::before { top: 0; left: 0; border-right: none; border-bottom: none; }
.mine-side .tank-frame::after { bottom: 0; left: 0; border-right: none; border-top: none; }
.opponent-side .tank-frame::before { top: 0; right: 0; border-left: none; border-bottom: none; }
.opponent-side .tank-frame::after { bottom: 0; right: 0; border-left: none; border-top: none; }

/* 玻璃质感 */
.tank-glass {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    90deg,
    rgba(255, 255, 255, 0.05) 0%,
    rgba(255, 255, 255, 0) 50%,
    rgba(255, 255, 255, 0.05) 100%
  );
  pointer-events: none;
}

/* 能量填充 */
.energy-fill {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  transition: height 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275), background 0.3s ease;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 接收槽分段容器 */
.energy-segments {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column-reverse; /* 从下往上堆叠 */
  justify-content: flex-start;
}

.energy-segment {
  width: 100%;
  position: relative;
  transition: height 0.3s ease, background 0.5s ease, box-shadow 0.5s ease;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  box-sizing: border-box;
}

/* 不同状态的样式（两阶段状态机） */
.energy-segment.active {
  z-index: 3;
  animation: active-glow-pulse 1.5s ease-in-out infinite;
}

.energy-segment.pending {
  opacity: 0.8;
}

/* 呼吸发光动画 */
.pulse-glow {
  position: absolute;
  inset: 0;
  background: var(--segment-color);
  opacity: 0;
  animation: pulse-opacity 1.5s ease-in-out infinite;
  filter: blur(4px);
}

@keyframes active-glow-pulse {
  0% { box-shadow: 0 0 8px var(--segment-color), inset 0 0 4px var(--segment-color); }
  50% { box-shadow: 0 0 20px var(--segment-color), inset 0 0 10px var(--segment-color); }
  100% { box-shadow: 0 0 8px var(--segment-color), inset 0 0 4px var(--segment-color); }
}

@keyframes pulse-opacity {
  0% { opacity: 0.1; }
  50% { opacity: 0.4; }
  100% { opacity: 0.1; }
}

/* 能量顶部发光 */
.energy-glow {
  position: absolute;
  top: -2px;
  left: 0;
  width: 100%;
  height: 4px;
  background: #fff;
  box-shadow: 0 0 15px #fff, 0 0 30px currentColor;
  z-index: 2;
}

/* 能量内部扫描线效果 */
.energy-fill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    rgba(0, 0, 0, 0.1) 0px,
    rgba(0, 0, 0, 0.1) 1px,
    transparent 1px,
    transparent 4px
  );
  animation: scanline 2s linear infinite;
}

@keyframes scanline {
  from { background-position: 0 0; }
  to { background-position: 0 100px; }
}

/* 刻度线 */
.tank-markers {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  padding: 10% 0;
  pointer-events: none;
}

.marker {
  width: 100%;
  height: 1px;
  background: rgba(255, 255, 255, 0.1);
}

/* 标签样式 */
.queue-label {
  position: absolute;
  top: -35px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-family: 'Orbitron', sans-serif; /* 假设有科幻字体，没有则回退 */
  text-shadow: 0 0 5px currentColor;
}

.label-text {
  font-size: 8px;
  letter-spacing: 1px;
  opacity: 0.8;
}

.label-value {
  font-size: 14px;
  font-weight: 900;
}

.mine-label { color: #00f2ff; }
.opponent-label { color: currentColor; }

/* 40行竞速进度条样式 */
.sprint-progress .energy-tank {
  border-color: rgba(78, 204, 163, 0.3);
}

.sprint-progress .tank-frame {
  border-color: rgba(78, 204, 163, 0.4);
}

.sprint-progress .tank-frame::before,
.sprint-progress .tank-frame::after {
  border-color: #4ecca3;
}

.sprint-fill .energy-glow {
  box-shadow: 0 0 15px #fff, 0 0 30px var(--glow-color, #4ecca3);
}

.sprint-label {
  color: #4ecca3;
  flex-direction: row;
  gap: 0;
}

/* 竞速标签放在底部，避免移动端被遮挡 */
.sprint-label-bottom {
  top: auto;
  bottom: -20px;
}

.sprint-label .label-value {
  font-size: 16px;
  color: #fff;
  text-shadow: 0 0 8px currentColor;
}

.sprint-label .label-text {
  font-size: 12px;
  opacity: 0.7;
}

/* 危险状态动画 */
.mine-side.danger .energy-fill {
  animation: danger-pulse 0.5s ease-in-out infinite alternate;
}

@keyframes danger-pulse {
  from { filter: brightness(1); }
  to { filter: brightness(1.5) saturate(1.5); }
}

/* 移动端适配 */
@media (max-width: 768px) {
  .mine-side { left: -10px; width: 8px; }
  .opponent-side { right: -10px; width: 8px; }
  .label-value { font-size: 12px; }
}
</style>

