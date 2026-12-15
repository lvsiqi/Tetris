<template>
  <Teleport to="body">
    <div v-if="visible" class="theme-wall-layer" @click.self="$emit('close')">
      <section class="theme-wall" role="dialog" aria-modal="true" aria-label="主题收藏">
        <header class="theme-wall-head">
          <div>
            <span class="theme-wall-kicker">Collection · {{ unlockedCount }} / {{ themes.length }}</span>
            <h2>主题收藏</h2>
            <p>主题随最高分解锁。选择已解锁的主题，会锁定为当前偏好。</p>
          </div>
          <button class="theme-wall-close" type="button" aria-label="关闭主题收藏" @click="$emit('close')">×</button>
        </header>

        <div class="theme-wall-progress">
          <span>解锁进度</span>
          <div class="theme-wall-track"><i :style="{ width: progress + '%' }"></i></div>
          <b>{{ progress }}%</b>
        </div>

        <div class="theme-wall-grid">
          <button
            v-for="item in themes"
            :key="item.theme"
            class="theme-card"
            :class="{ 'is-locked': !isUnlocked(item), 'is-current': item.theme === currentTheme }"
            type="button"
            :disabled="!isUnlocked(item)"
            @click="select(item)"
          >
            <div class="theme-card-thumb">
              <ThemeThumb :theme="item.theme" />
              <span v-if="!isUnlocked(item)" class="theme-lock">
                <span class="theme-lock-icon">⌑</span>
                未解锁
              </span>
              <span v-else-if="item.theme === currentTheme" class="theme-current">使用中</span>
            </div>
            <div class="theme-card-info">
              <span class="theme-card-name">{{ item.label }}</span>
              <span class="theme-card-score">
                {{ item.score === 0 ? '默认' : item.score.toLocaleString() + ' 分' }}
              </span>
            </div>
            <span v-if="!isUnlocked(item)" class="theme-card-remaining">
              还差 {{ (item.score - unlockScore).toLocaleString() }} 分
            </span>
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { computed } from 'vue'
import { THEME_THRESHOLDS } from '../game/config/gameConfig'
import { THEME_META } from '../game/config/themeMeta'
import ThemeThumb from './ThemeThumb.vue'

const props = defineProps({
  visible: Boolean,
  unlockScore: {
    type: Number,
    default: 0
  },
  currentTheme: {
    type: String,
    default: 'classic'
  }
})

const emit = defineEmits(['close', 'select'])

const themes = computed(() =>
  [...THEME_THRESHOLDS]
    .sort((a, b) => a.score - b.score)
    .map((item) => ({
      ...item,
      label: THEME_META[item.theme]?.label || item.theme
    }))
)

const unlockedCount = computed(
  () => themes.value.filter((item) => props.unlockScore >= item.score).length
)

const progress = computed(() =>
  Math.round((unlockedCount.value / Math.max(1, themes.value.length)) * 100)
)

function isUnlocked(item) {
  return props.unlockScore >= item.score
}

function select(item) {
  if (!isUnlocked(item)) return
  emit('select', item.theme)
}
</script>

<style scoped>
.theme-wall-layer {
  position: fixed;
  inset: 0;
  z-index: var(--z-collection, 950);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(2, 3, 7, 0.72);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.theme-wall {
  width: min(1080px, 100%);
  max-height: 88dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--line-2);
  border-radius: var(--radius-lg);
  background: linear-gradient(180deg, rgba(20, 23, 37, 0.98), rgba(8, 10, 17, 0.99));
  box-shadow: var(--shadow-2), inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.theme-wall-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding: 22px 24px 16px;
  border-bottom: 1px solid var(--line-1);
}

.theme-wall-kicker {
  font-family: var(--font-num);
  font-size: 9px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--brand);
}

.theme-wall-head h2 {
  margin: 7px 0 4px;
  font-size: 22px;
  letter-spacing: -0.02em;
  color: var(--text-1);
}

.theme-wall-head p {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-3);
}

.theme-wall-close {
  width: 30px;
  height: 30px;
  flex: 0 0 30px;
  border-radius: 8px;
  border: 1px solid var(--line-1);
  background: var(--surface-1);
  color: var(--text-2);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.theme-wall-close:hover {
  color: var(--text-1);
  border-color: var(--line-2);
}

.theme-wall-progress {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 24px;
  border-bottom: 1px solid var(--line-1);
  font-family: var(--font-num);
  font-size: 9px;
  letter-spacing: 0.1em;
  color: var(--text-3);
}

.theme-wall-track {
  flex: 1;
  height: 4px;
  overflow: hidden;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
}

.theme-wall-track i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--brand), var(--brand-2));
  box-shadow: 0 0 12px rgba(53, 226, 255, 0.4);
}

.theme-wall-progress b {
  color: var(--text-1);
  font-weight: 600;
}

.theme-wall-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  gap: 10px;
  padding: 16px 24px 24px;
  overflow-y: auto;
}

.theme-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  padding: 8px;
  border-radius: 12px;
  border: 1px solid var(--line-1);
  background: var(--surface-1);
  color: var(--text-2);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s var(--ease-out), background 0.16s var(--ease-out), transform 0.16s var(--ease-out);
}

.theme-card:hover:not(:disabled) {
  border-color: rgba(53, 226, 255, 0.4);
  background: rgba(53, 226, 255, 0.07);
  transform: translateY(-2px);
}

.theme-card.is-current {
  border-color: rgba(53, 226, 255, 0.55);
  background: rgba(53, 226, 255, 0.08);
  box-shadow: inset 0 0 0 1px rgba(53, 226, 255, 0.15);
}

.theme-card.is-locked {
  cursor: default;
}

.theme-card-thumb {
  position: relative;
  overflow: hidden;
  border-radius: 8px;
  border: 1px solid var(--line-1);
  background: #07080f;
}

.theme-card.is-locked .theme-card-thumb {
  filter: grayscale(0.9) brightness(0.55);
}

.theme-lock,
.theme-current {
  position: absolute;
  right: 6px;
  bottom: 6px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 6px;
  border-radius: 5px;
  font-family: var(--font-num);
  font-size: 7px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  background: rgba(2, 3, 7, 0.78);
  border: 1px solid var(--line-1);
  color: var(--text-2);
}

.theme-current {
  color: var(--brand);
  border-color: rgba(53, 226, 255, 0.35);
}

.theme-lock-icon {
  font-size: 9px;
  line-height: 1;
}

.theme-card-info {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}

.theme-card-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-1);
}

.theme-card-score {
  flex: 0 0 auto;
  font-family: var(--font-num);
  font-size: 8px;
  color: var(--text-3);
}

.theme-card-remaining {
  margin-top: -2px;
  font-family: var(--font-num);
  font-size: 8px;
  letter-spacing: 0.04em;
  color: var(--text-3);
}

@media (max-width: 899px), (pointer: coarse) {
  .theme-wall-layer {
    padding: 10px;
    background: rgba(0, 5, 4, 0.74);
  }

  .theme-wall {
    max-height: 92dvh;
    border-color: rgba(78, 204, 163, 0.26);
    background: linear-gradient(180deg, rgba(10, 21, 19, 0.98), rgba(3, 8, 7, 0.99));
  }

  .theme-wall-kicker {
    color: #4ecca3;
  }

  .theme-wall-track i {
    background: linear-gradient(90deg, #4ecca3, #35e2ff);
  }

  .theme-wall-close {
    border-color: rgba(78, 204, 163, 0.22);
    color: #a9d8c8;
    background: rgba(78, 204, 163, 0.06);
  }

  .theme-card.is-current {
    border-color: rgba(78, 204, 163, 0.55);
    background: rgba(78, 204, 163, 0.07);
  }

  .theme-current {
    color: #4ecca3;
    border-color: rgba(78, 204, 163, 0.35);
  }

  .theme-wall-head {
    padding: 16px 16px 12px;
  }

  .theme-wall-head h2 {
    font-size: 19px;
  }

  .theme-wall-head p {
    font-size: 11px;
  }

  .theme-wall-progress {
    padding: 10px 16px;
  }

  .theme-wall-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    padding: 12px 14px 18px;
  }

  .theme-card {
    padding: 6px;
    gap: 6px;
    border-radius: 10px;
  }

  .theme-card-name {
    font-size: 11px;
  }

  .theme-card-score {
    font-size: 7px;
  }

  .theme-card-remaining {
    font-size: 7px;
  }
}
</style>
