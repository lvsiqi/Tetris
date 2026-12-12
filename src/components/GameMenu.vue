<template>
  <div class="menu-layer" @click.self="$emit('close')">
    <div class="menu-sheet" role="dialog" aria-modal="true" aria-label="游戏菜单">
      <header class="menu-head">
        <div>
          <span class="menu-kicker">
            {{ paused ? 'Paused' : 'Menu' }} · {{ mode === 'CLASSIC' ? 'Classic' : mode === 'TRAINING' ? 'Training' : 'Sprint' }}
          </span>
          <h2>{{ paused ? '已暂停' : '游戏菜单' }}</h2>
        </div>
        <button class="menu-close" type="button" aria-label="关闭菜单" @click="$emit('close')">
          ×
        </button>
      </header>

      <div class="menu-grid">
        <button class="menu-item is-primary" type="button" @click="$emit('resume')">
          <span>{{ paused ? '继续游戏' : '返回游戏' }}</span>
          <em>{{ paused ? 'Resume' : 'Close' }}</em>
        </button>

        <button class="menu-item" type="button" @click="$emit('theme')">
          <span>切换主题</span>
          <em>{{ theme ? theme.toUpperCase() : 'CLASSIC' }}</em>
        </button>

        <button class="menu-item" type="button" @click="$emit('ai')">
          <span>AI 托管</span>
          <em>{{ aiEnabled ? '已开启' : '已关闭' }}</em>
        </button>

        <button class="menu-item" type="button" @click="$emit('multiplayer')">
          <span>多人对战</span>
          <em>{{ inRoom ? '房间中' : '大厅' }}</em>
        </button>

        <button class="menu-item" type="button" @click="$emit('leaderboard')">
          <span>排行榜</span>
          <em>英雄榜</em>
        </button>

        <button class="menu-item" type="button" @click="$emit('themes')">
          <span>主题收藏</span>
          <em>Gallery</em>
        </button>

        <button class="menu-item" type="button" @click="$emit('restart')">
          <span>重新开始</span>
          <em>Restart</em>
        </button>

        <button class="menu-item is-danger" type="button" @click="$emit('home')">
          <span>返回首页</span>
          <em>Home</em>
        </button>
      </div>

      <div class="menu-audio">
        <div class="menu-audio-head">
          <span>音效</span>
          <button type="button" class="menu-audio-toggle" @click="$emit('toggle-sound')">
            {{ soundMuted ? '已静音' : '开启' }}
          </button>
        </div>
        <input
          class="menu-audio-range"
          type="range"
          min="0"
          max="100"
          step="1"
          :value="Math.round(soundVolume * 100)"
          @input="$emit('sound-volume', Number($event.target.value) / 100)"
        />
        <span class="menu-audio-hint">主音量 {{ Math.round(soundVolume * 100) }}%</span>
      </div>

      <p class="menu-foot">
        快捷键：P / Esc 暂停 · U 托管 · [ ] 切换主题 · C 暂存
      </p>
    </div>
  </div>
</template>

<script setup>
defineProps({
  mode: {
    type: String,
    default: 'CLASSIC'
  },
  theme: {
    type: String,
    default: 'classic'
  },
  aiEnabled: {
    type: Boolean,
    default: false
  },
  paused: {
    type: Boolean,
    default: false
  },
  inRoom: {
    type: Boolean,
    default: false
  },
  soundVolume: {
    type: Number,
    default: 0.8
  },
  soundMuted: {
    type: Boolean,
    default: false
  }
})

defineEmits([
  'close',
  'resume',
  'restart',
  'home',
  'theme',
  'ai',
  'multiplayer',
  'leaderboard',
  'themes',
  'sound-volume',
  'toggle-sound'
])
</script>
