<template>
  <div class="room-list-section">
    <div class="list-header">
      <button class="refresh-btn" @click="$emit('refresh')">
        刷新列表
      </button>
    </div>

    <div v-if="rooms.length === 0" class="empty-message">
      暂无可用房间，创建一个吧！
    </div>

    <div v-else class="room-list">
      <div
        v-for="room in rooms"
        :key="room.roomId"
        class="room-item"
        @click="$emit('join', room.roomId)"
      >
        <div class="room-name">{{ room.roomName }}</div>
        <div class="room-info">
          <span class="player-count">{{ room.playerCount }}/{{ room.maxPlayers }}</span>
          <span class="preset-tag">{{ getPresetIcon(room.preset) }} {{ getPresetName(room.preset) }}</span>
          <span class="room-status" :class="room.status">{{ getRoomStatusText(room.status) }}</span>
          <span v-if="room.maxScoreGap > 0" class="score-gap-tag">
            分差{{ room.maxScoreGap }}
          </span>
          <span v-else class="score-gap-tag disabled">无分差限制</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { CONFIG_PRESETS } from '../../game/config/garbageConfig'

defineProps({
  rooms: {
    type: Array,
    default: () => []
  }
})

defineEmits(['refresh', 'join'])

const getRoomStatusText = (status) => {
  const statusMap = {
    'waiting': '等待中',
    'playing': '游戏中',
    'full': '已满'
  }
  return statusMap[status] || '未知'
}

// 获取难度预设显示名称
const getPresetName = (presetId) => {
  const preset = CONFIG_PRESETS[presetId]
  return preset ? preset.name : '标准模式'
}

// 获取难度预设图标
const getPresetIcon = (presetId) => {
  const preset = CONFIG_PRESETS[presetId]
  return preset ? preset.icon : '⚖️'
}
</script>

<style scoped>
.room-list-section {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.list-header {
  display: flex;
  justify-content: flex-end;
}

.refresh-btn {
  padding: 8px 16px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 6px;
  color: #fff;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 6px;
}

.refresh-btn:hover {
  background: rgba(255, 255, 255, 0.15);
  transform: translateY(-1px);
}

.empty-message {
  text-align: center;
  padding: 40px 20px;
  color: #9ca3af;
  font-size: 14px;
}

.room-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 300px;
  overflow-y: auto;
  padding-right: 5px;
}

.room-list::-webkit-scrollbar {
  width: 6px;
}

.room-list::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 3px;
}

.room-list::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
}

.room-list::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.3);
}

.room-item {
  padding: 15px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}

.room-item:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.2);
  transform: translateX(5px);
}

.room-name {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  margin-bottom: 8px;
}

.room-info {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.player-count {
  color: #3b82f6;
  font-weight: 500;
}

/* 难度预设标签 */
.preset-tag {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  background: rgba(102, 126, 234, 0.2);
  color: #667eea;
  white-space: nowrap;
}

.room-status {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
}

.room-status.waiting {
  background: rgba(34, 197, 94, 0.2);
  color: #22c55e;
}

.room-status.playing {
  background: rgba(251, 191, 36, 0.2);
  color: #fbbf24;
}

.room-status.full {
  background: rgba(239, 68, 68, 0.2);
  color: #ef4444;
}

/* 分差阈值标签 */
.score-gap-tag {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  background: rgba(255, 165, 0, 0.2);
  color: #ffa500;
  white-space: nowrap;
}

.score-gap-tag.disabled {
  background: rgba(128, 128, 128, 0.15);
  color: #888;
}
</style>
