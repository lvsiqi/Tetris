<template>
  <div class="current-room">
    <div class="room-header">
      <h3>{{ room.roomName }}</h3>
      <button class="leave-btn" @click="$emit('leave')">离开房间</button>
    </div>

    <!-- 房间设置信息 -->
    <div class="room-settings">
      <span class="setting-item preset">
        {{ presetIcon }} {{ presetName }}
      </span>
      <span v-if="room.maxScoreGap > 0" class="setting-item score-gap">
        分差阈值: {{ room.maxScoreGap }}
      </span>
      <span v-else class="setting-item score-gap disabled">
        无分差限制
      </span>
    </div>

    <div class="players">
      <!-- 房主槽位 -->
      <div class="player-slot">
        <span class="player-icon">👤</span>
        <span class="player-name">{{ hostPlayerName }}</span>
        <span class="player-tag host">房主</span>
        <span v-if="isHostReady" class="ready-tag">已准备</span>
      </div>

      <!-- 访客槽位 -->
      <div class="player-slot" :class="{ empty: !guestPlayerName }">
        <span class="player-icon">{{ guestPlayerName ? '👤' : '⏳' }}</span>
        <span class="player-name">{{ guestPlayerName || '等待玩家加入...' }}</span>
        <span v-if="guestPlayerName && isGuestReady" class="ready-tag">已准备</span>
      </div>
    </div>

    <div class="action-buttons">
      <!-- 访客准备按钮 -->
      <button
        v-if="!room.isOwner && guestPlayerName && !isGamePlaying"
        class="primary-btn ready-btn"
        :class="{ 'is-ready': isReady }"
        @click="$emit('toggle-ready')"
      >
        {{ isReady ? '取消准备' : '准备游戏' }}
      </button>

      <!-- 认输按钮（游戏中） -->
      <button
        v-if="guestPlayerName && isGamePlaying"
        class="primary-btn surrender-btn"
        @click="$emit('surrender')"
      >
        认输
      </button>

      <!-- 房主开始游戏按钮 -->
      <button
        v-if="room.isOwner && guestPlayerName && !isGamePlaying"
        class="primary-btn start-game-btn"
        :disabled="!opponentReady"
        @click="$emit('start-game')"
      >
        开始游戏
      </button>
    </div>

    <!-- 状态提示 -->
    <div v-if="statusMessage" class="waiting-message">
      {{ statusMessage }}
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { CONFIG_PRESETS } from '../../game/config/garbageConfig'

const props = defineProps({
  room: {
    type: Object,
    required: true
  },
  isReady: {
    type: Boolean,
    default: false
  },
  opponentReady: {
    type: Boolean,
    default: false
  },
  isGamePlaying: {
    type: Boolean,
    default: false
  }
})

defineEmits(['leave', 'toggle-ready', 'surrender', 'start-game'])

// 获取难度预设信息
const presetName = computed(() => {
  const preset = CONFIG_PRESETS[props.room.preset]
  return preset ? preset.name : '标准模式'
})

const presetIcon = computed(() => {
  const preset = CONFIG_PRESETS[props.room.preset]
  return preset ? preset.icon : '⚖️'
})

// 房主玩家名称
const hostPlayerName = computed(() => {
  return props.room.isOwner ? props.room.playerName : props.room.opponentName
})

// 访客玩家名称
const guestPlayerName = computed(() => {
  return props.room.isOwner ? props.room.opponentName : props.room.playerName
})

// 房主是否准备
const isHostReady = computed(() => {
  return props.room.isOwner ? props.isReady : props.opponentReady
})

// 访客是否准备
const isGuestReady = computed(() => {
  return props.room.isOwner ? props.opponentReady : props.isReady
})

// 状态提示消息
const statusMessage = computed(() => {
  if (props.isGamePlaying) {
    return '游戏进行中...'
  }

  if (props.room.isOwner) {
    if (!props.room.opponentName) {
      return '等待对手加入...'
    }
    if (!props.opponentReady) {
      return '等待对手准备...'
    }
    return '对手已准备，可以开始游戏'
  } else {
    if (!props.isReady) {
      return '请点击准备按钮'
    }
    return '已准备，等待房主开始...'
  }
})
</script>

<style scoped>
.current-room {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.room-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 15px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.room-header h3 {
  font-size: 18px;
  color: #fff;
  margin: 0;
}

/* 房间设置信息 */
.room-settings {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.setting-item {
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 500;
}

.setting-item.preset {
  background: rgba(102, 126, 234, 0.15);
  color: #667eea;
  border: 1px solid rgba(102, 126, 234, 0.3);
}

.setting-item.score-gap {
  background: rgba(255, 165, 0, 0.15);
  color: #ffa500;
  border: 1px solid rgba(255, 165, 0, 0.3);
}

.setting-item.score-gap.disabled {
  background: rgba(128, 128, 128, 0.1);
  color: #888;
  border: 1px solid rgba(128, 128, 128, 0.2);
}

.leave-btn {
  padding: 8px 16px;
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid rgba(239, 68, 68, 0.5);
  border-radius: 6px;
  color: #ef4444;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.leave-btn:hover {
  background: rgba(239, 68, 68, 0.3);
  transform: translateY(-1px);
}

.players {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.player-slot {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
}

.player-slot.empty {
  opacity: 0.6;
}

.player-icon {
  font-size: 24px;
}

.player-name {
  flex: 1;
  font-size: 15px;
  color: #fff;
  font-weight: 500;
}

.player-tag {
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.player-tag.host {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.ready-tag {
  padding: 4px 10px;
  background: rgba(34, 197, 94, 0.2);
  border-radius: 4px;
  color: #22c55e;
  font-size: 12px;
  font-weight: 600;
}

.action-buttons {
  display: flex;
  gap: 12px;
}

.primary-btn {
  flex: 1;
  padding: 12px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s;
}

.primary-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 10px 20px rgba(102, 126, 234, 0.4);
}

.primary-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ready-btn.is-ready {
  background: rgba(239, 68, 68, 0.8);
}

.surrender-btn {
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
}

.start-game-btn {
  background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
}

.waiting-message {
  text-align: center;
  padding: 15px;
  background: rgba(59, 130, 246, 0.1);
  border-radius: 8px;
  color: #3b82f6;
  font-size: 14px;
}
</style>
