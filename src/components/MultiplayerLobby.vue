<template>
  <div v-if="visible" class="multiplayer-lobby-overlay" @click.self="$emit('close')">
    <div class="lobby-container">
      <div class="lobby-header">
        <h2>{{ title }}</h2>
        <button class="close-btn" @click="$emit('close')">&times;</button>
      </div>

      <div class="lobby-content">
        <!-- 连接面板组件 -->
        <ConnectionPanel
          :is-connected="isConnected"
          :connecting="connecting"
          :default-url="serverUrl"
          @connect="handleConnect"
        />

        <!-- 已连接状态：房间列表或创建房间 -->
        <div v-if="isConnected" class="lobby-main">
          <!-- 玩家信息 -->
          <div class="player-info">
            <div class="current-player-display">
              <span class="label">你的昵称：</span>
              <span class="name">{{ playerName }}</span>
            </div>
          </div>

          <!-- Tab切换：房间列表 / 创建房间 -->
          <div v-if="!currentRoom" class="tabs">
            <button
              class="tab-btn"
              :class="{ active: activeTab === 'list' }"
              @click="activeTab = 'list'"
            >
              房间列表
            </button>
            <button
              class="tab-btn"
              :class="{ active: activeTab === 'create' }"
              @click="activeTab = 'create'"
            >
              创建房间
            </button>
          </div>

          <!-- 房间列表组件 -->
          <RoomList
            v-if="!currentRoom && activeTab === 'list'"
            :rooms="roomList"
            @refresh="refreshRoomList"
            @join="handleJoinRoom"
          />

          <!-- 创建房间组件 -->
          <CreateRoomForm
            v-if="!currentRoom && activeTab === 'create'"
            @create="handleCreateRoom"
          />

          <!-- 当前房间信息组件 -->
          <RoomInfo
            v-if="currentRoom"
            :room="currentRoom"
            :is-ready="isReady"
            :opponent-ready="opponentReady"
            :is-game-playing="isGamePlaying"
            @leave="leaveRoom"
            @toggle-ready="$emit('toggle-ready')"
            @surrender="$emit('surrender')"
            @start-game="startGame"
          />
        </div>

        <!-- 错误提示 -->
        <div v-if="errorMessage" class="error-message">
          {{ errorMessage }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { MULTIPLAYER_CONFIG } from '../game/config/gameConfig'
import ConnectionPanel from './multiplayer/ConnectionPanel.vue'
import RoomList from './multiplayer/RoomList.vue'
import CreateRoomForm from './multiplayer/CreateRoomForm.vue'
import RoomInfo from './multiplayer/RoomInfo.vue'

const props = defineProps({
  visible: Boolean,
  title: {
    type: String,
    default: '多人对战'
  },
  isConnected: Boolean,
  connecting: Boolean,
  roomList: {
    type: Array,
    default: () => []
  },
  currentRoom: Object,
  isReady: Boolean,
  opponentReady: Boolean,
  isGamePlaying: Boolean,
  errorMessage: String,
  playerName: String
})

const emit = defineEmits([
  'close',
  'connect',
  'create-room',
  'join-room',
  'leave-room',
  'refresh-rooms',
  'toggle-ready',
  'start-game',
  'surrender'
])

// 本地状态
const serverUrl = ref(MULTIPLAYER_CONFIG.DEFAULT_SERVER_URL)
const activeTab = ref('list')

// 连接服务器
const handleConnect = (url) => {
  emit('connect', url)
}

// 创建房间
const handleCreateRoom = ({ roomName, preset, maxScoreGap }) => {
  emit('create-room', {
    roomName,
    playerName: props.playerName,
    preset,
    maxScoreGap
  })
}

// 加入房间
const handleJoinRoom = (roomId) => {
  if (!props.playerName) {
    alert('未连接到服务器')
    return
  }

  emit('join-room', {
    roomId,
    playerName: props.playerName
  })
}

// 离开房间
const leaveRoom = () => {
  emit('leave-room')
}

// 刷新房间列表
const refreshRoomList = () => {
  emit('refresh-rooms')
}

// 开始游戏
const startGame = () => {
  emit('start-game')
}

// 打开时自动刷新房间列表
watch(() => props.visible, (newVal) => {
  if (newVal && props.isConnected) {
    refreshRoomList()
  }
})
</script>

<style scoped>
.multiplayer-lobby-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  animation: fadeIn 0.2s ease-out;
}

.lobby-container {
  background: linear-gradient(135deg, #1e1e2e 0%, #2d2d44 100%);
  border-radius: 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  width: 90%;
  max-width: 600px;
  max-height: 80vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.lobby-header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.lobby-header h2 {
  margin: 0;
  font-size: 24px;
}

.close-btn {
  background: none;
  border: none;
  color: white;
  font-size: 32px;
  cursor: pointer;
  line-height: 1;
  padding: 0;
  width: 32px;
  height: 32px;
  transition: transform 0.2s;
}

.close-btn:hover {
  transform: rotate(90deg);
}

.lobby-content {
  padding: 20px;
  overflow-y: auto;
  flex: 1;
}

/* Tabs */
.tabs {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
  border-bottom: 2px solid #3d3d5c;
}

.tab-btn {
  flex: 1;
  padding: 12px;
  background: none;
  border: none;
  color: #a0a0b0;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  position: relative;
  transition: color 0.3s;
}

.tab-btn:hover {
  color: #fff;
}

.tab-btn.active {
  color: #667eea;
}

.tab-btn.active::after {
  content: '';
  position: absolute;
  bottom: -2px;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

/* 玩家信息 */
.player-info {
  margin-bottom: 20px;
}

.current-player-display {
  background: rgba(102, 126, 234, 0.1);
  padding: 12px 16px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 10px;
}

.current-player-display .label {
  color: #9ca3af;
  font-size: 14px;
}

.current-player-display .name {
  color: #fff;
  font-weight: 600;
  font-size: 15px;
}

/* 错误提示 */
.error-message {
  margin-top: 15px;
  padding: 12px 16px;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 8px;
  color: #ef4444;
  font-size: 14px;
  text-align: center;
}

/* 动画 */
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
</style>
