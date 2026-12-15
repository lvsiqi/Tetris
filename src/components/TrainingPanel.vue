<template>
  <Teleport to="body">
    <div v-if="visible" class="training-layer" @click.self="$emit('close')">
      <section class="training-panel" role="dialog" aria-modal="true" aria-label="训练模式">
        <header class="training-head">
          <div>
            <span class="training-kicker">Spin Trainer</span>
            <h2>训练模式</h2>
            <p>全 Spin 练习场。训练成绩不计入排行榜，也不影响主题解锁。</p>
          </div>
          <button class="training-close" type="button" aria-label="关闭训练模式" @click="$emit('close')">×</button>
        </header>

        <div class="training-list">
          <button
            v-for="drill in drills"
            :key="drill.id"
            class="training-card"
            type="button"
            @click="$emit('select', drill)"
          >
            <span class="training-card-kicker">{{ drill.kicker }}</span>
            <span class="training-card-name">{{ drill.name }}</span>
            <span class="training-card-desc">{{ drill.description }}</span>
            <span class="training-card-goal">{{ drill.goalText }}</span>
          </button>

          <button class="training-card" type="button" @click="$emit('custom')">
            <span class="training-card-kicker">CUSTOM</span>
            <span class="training-card-name">自定义题面</span>
            <span class="training-card-desc">自己摆墙、屋檐和起始方块，练习任何 T-Spin / All-Spin。</span>
            <span class="training-card-goal">无目标 · 观察 Spin 判定</span>
          </button>
        </div>

        <footer class="training-foot">
          <span>目标完成后可点击「重置」反复练习</span>
          <button type="button" @click="$emit('close')">返回</button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { TRAINING_DRILLS } from '../game/config/trainingDrills'

defineProps({
  visible: Boolean
})

defineEmits(['close', 'select', 'custom'])

const drills = TRAINING_DRILLS
</script>

<style scoped>
.training-layer {
  position: fixed;
  inset: 0;
  z-index: 960;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(2, 3, 7, 0.72);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.training-panel {
  width: min(860px, 100%);
  max-height: 88dvh;
  overflow-y: auto;
  padding: 22px;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-lg);
  background: linear-gradient(180deg, rgba(20, 23, 37, 0.98), rgba(8, 10, 17, 0.99));
  box-shadow: var(--shadow-2), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.training-head {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 18px;
}

.training-kicker {
  font-family: var(--font-num);
  font-size: 9px;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--brand);
}

.training-head h2 {
  margin: 6px 0 5px;
  font-size: 24px;
  color: var(--text-1);
}

.training-head p {
  margin: 0;
  color: var(--text-3);
  font-size: 12px;
  line-height: 1.6;
}

.training-close {
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  border-radius: 8px;
  border: 1px solid var(--line-1);
  background: var(--surface-1);
  color: var(--text-2);
  font-size: 19px;
  cursor: pointer;
}

.training-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.training-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 7px;
  padding: 16px;
  min-height: 170px;
  text-align: left;
  border: 1px solid var(--line-1);
  border-radius: var(--radius-md);
  background: var(--surface-1);
  color: var(--text-2);
  cursor: pointer;
  transition: 0.16s var(--ease-out);
}

.training-card:hover {
  transform: translateY(-2px);
  border-color: rgba(53, 226, 255, 0.4);
  background: rgba(53, 226, 255, 0.07);
}

.training-card-kicker {
  font-family: var(--font-num);
  font-size: 8px;
  letter-spacing: 0.2em;
  color: var(--brand);
}

.training-card-name {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-1);
}

.training-card-desc {
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-3);
}

.training-card-goal {
  margin-top: auto;
  padding-top: 8px;
  font-family: var(--font-num);
  font-size: 9px;
  letter-spacing: 0.06em;
  color: var(--fx-gold);
}

.training-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 18px;
  padding-top: 12px;
  border-top: 1px solid var(--line-1);
  font-size: 10px;
  color: var(--text-3);
}

.training-foot button {
  height: 30px;
  padding: 0 12px;
  border-radius: 7px;
  border: 1px solid var(--line-1);
  background: var(--surface-1);
  color: var(--text-2);
  cursor: pointer;
}

@media (max-width: 899px), (pointer: coarse) {
  .training-layer {
    padding: 10px;
    background: rgba(0, 5, 4, 0.74);
  }

  .training-panel {
    padding: 16px;
    max-height: 92dvh;
    border-color: rgba(78, 204, 163, 0.26);
    background: linear-gradient(180deg, rgba(10, 21, 19, 0.98), rgba(3, 8, 7, 0.99));
  }

  .training-kicker {
    color: #4ecca3;
  }

  .training-head h2 {
    font-size: 21px;
  }

  .training-list {
    grid-template-columns: 1fr;
  }

  .training-card {
    min-height: 0;
    padding: 13px;
  }

  .training-card-name {
    font-size: 15px;
  }

  .training-card-desc {
    font-size: 11px;
  }

  .training-close {
    border-color: rgba(78, 204, 163, 0.22);
    color: #a9d8c8;
    background: rgba(78, 204, 163, 0.06);
  }
}
</style>
