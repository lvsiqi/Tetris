<template>
  <section class="home" role="dialog" aria-modal="true" aria-label="开始游戏">
    <div class="home-inner">
      <!-- 品牌 -->
      <div class="home-brand">
        <span class="brand-eyebrow">Tetris Arena</span>
        <h1 class="brand-title">TETRIS<span class="brand-accent">.</span></h1>
        <p class="brand-cn">俄罗斯方块 · 竞技场</p>
        <p class="brand-desc">
          经典规则，现代手感。选择一种节奏，然后让方块替你说话。
        </p>
        <div class="brand-blocks" aria-hidden="true">
          <i class="b b1"></i>
          <i class="b b2"></i>
          <i class="b b3"></i>
          <i class="b b4"></i>
        </div>
      </div>

      <!-- 模式与操作 -->
      <div class="home-panel">
        <div class="mode-list" role="radiogroup" aria-label="游戏模式">
          <button
            class="mode-card"
            :class="{ 'is-active': mode === 'CLASSIC' }"
            role="radio"
            :aria-checked="mode === 'CLASSIC'"
            @click="$emit('select-mode', 'CLASSIC')"
          >
            <span class="mode-copy">
              <span class="mode-name">经典模式</span>
              <span class="mode-desc">无尽下落 · 追逐最高分</span>
            </span>
            <span class="mode-best">
              <span class="best-label">最佳</span>
              <span class="best-value">{{ classicBest ? classicBest.toLocaleString() : '—' }}</span>
            </span>
          </button>

          <button
            class="mode-card"
            :class="{ 'is-active': mode === 'SPRINT' }"
            role="radio"
            :aria-checked="mode === 'SPRINT'"
            @click="$emit('select-mode', 'SPRINT')"
          >
            <span class="mode-copy">
              <span class="mode-name">40 行竞速</span>
              <span class="mode-desc">固定重力 · 越快越好</span>
            </span>
            <span class="mode-best">
              <span class="best-label">最佳</span>
              <span class="best-value">{{ sprintBest ? formatTime(sprintBest) : '—' }}</span>
            </span>
          </button>

          <button
            class="mode-card"
            :class="{ 'is-active': mode === 'TRAINING' }"
            role="radio"
            :aria-checked="mode === 'TRAINING'"
            @click="$emit('select-mode', 'TRAINING')"
          >
            <span class="mode-copy">
              <span class="mode-name">训练模式</span>
              <span class="mode-desc">全 Spin 题库 · 不计成绩</span>
            </span>
            <span class="mode-best">
              <span class="best-label">题库</span>
              <span class="best-value">SPIN</span>
            </span>
          </button>
        </div>

        <button class="home-start" @click="$emit('start')">
          <span>{{ mode === 'TRAINING' ? '进入训练' : '开始游戏' }}</span>
          <kbd>Enter</kbd>
        </button>

        <div class="home-secondary">
          <button type="button" @click="$emit('multiplayer')">多人对战</button>
          <button type="button" @click="$emit('leaderboard')">排行榜</button>
          <button type="button" @click="$emit('themes')">主题收藏</button>
        </div>

        <div class="home-keys" aria-hidden="true">
          <span><kbd>←</kbd><kbd>→</kbd> 移动</span>
          <span><kbd>↑</kbd> 旋转</span>
          <span><kbd>Space</kbd> 硬降</span>
          <span><kbd>C</kbd> 暂存</span>
          <span><kbd>P</kbd> 暂停</span>
        </div>
      </div>
    </div>
    <p class="home-version">TETRIS ARENA · V1.0</p>
  </section>
</template>

<script setup>
defineProps({
  mode: {
    type: String,
    default: 'CLASSIC'
  },
  classicBest: {
    type: Number,
    default: 0
  },
  sprintBest: {
    type: Number,
    default: 0
  }
})

defineEmits(['start', 'select-mode', 'multiplayer', 'leaderboard', 'themes'])

const formatTime = (ms) => {
  if (!ms || ms <= 0) return '—'
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const centis = Math.floor((ms % 1000) / 10)
  return `${minutes.toString().padStart(2, '0')}:${seconds
    .toString()
    .padStart(2, '0')}.${centis.toString().padStart(2, '0')}`
}
</script>
