<template>
  <div v-if="visible" class="multiplayer-lobby-overlay" @click.self="$emit('close')">
    <div class="lobby-container">
      <div class="lobby-header">
        <h2>{{ title }}</h2>
        <button class="close-btn" @click="$emit('close')">&times;</button>
      </div>

      <div class="lobby-content">
        <!-- 连接状态 -->
        <div class="connection-status" :class="connectionStatusClass">
          <span class="status-dot"></span>
          <span>{{ connectionStatusText }}</span>
        </div>

        <!-- 未连接状态：输入服务器地址 -->
        <div v-if="!isConnected" class="connect-section">
          <div class="form-group">
            <label>服务器地址：</label>
            <input
              v-model="serverUrl"
              type="text"
              placeholder="ws://localhost:9000/tetris/game"
              @keyup.enter="connect"
            />
          </div>
          <button class="primary-btn" @click="connect" :disabled="connecting">
            {{ connecting ? '连接中...' : '连接服务器' }}
          </button>
        </div>

        <!-- 已连接状态：房间列表或创建房间 -->
        <div v-else class="lobby-main">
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

          <!-- 房间列表 -->
          <div v-if="!currentRoom && activeTab === 'list'" class="room-list-section">
            <div class="list-header">
              <button class="refresh-btn" @click="refreshRoomList">
                <span>🔄</span> 刷新
              </button>
            </div>

            <div v-if="roomList.length === 0" class="empty-message">
              暂无可用房间，创建一个吧！
            </div>

            <div v-else class="room-list">
              <div
                v-for="room in roomList"
                :key="room.roomId"
                class="room-item"
                @click="joinRoom(room.roomId)"
              >
                <div class="room-name">{{ room.roomName }}</div>
                <div class="room-info">
                  <span class="player-count">{{ room.playerCount }}/{{ room.maxPlayers }}</span>
                  <span class="room-status" :class="room.status">{{ getRoomStatusText(room.status) }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 创建房间 -->
          <div v-if="!currentRoom && activeTab === 'create'" class="create-room-section">
            <div class="form-group">
              <label>房间名称：</label>
              <input
                v-model="newRoomName"
                type="text"
                placeholder="输入房间名称"
                maxlength="30"
                @keyup.enter="createRoom"
              />
            </div>

            <!-- 难度选择器 -->
            <div class="form-group">
              <label>游戏难度：</label>
              <select v-model="selectedPreset" class="preset-selector">
                <option v-for="preset in presetOptions" :key="preset.value" :value="preset.value">
                  {{ preset.icon }} {{ preset.label }}
                </option>
              </select>
              <div class="preset-description">
                {{ selectedPresetInfo.description }}
              </div>
            </div>

            <button class="primary-btn" @click="createRoom" :disabled="!canCreateRoom">
              创建房间
            </button>
          </div>

          <!-- 当前房间信息 -->
          <div v-if="currentRoom" class="current-room">
            <div class="room-header">
              <h3>{{ currentRoom.roomName }}</h3>
              <button class="leave-btn" @click="leaveRoom">离开房间</button>
            </div>

            <div class="players">
              <!-- 房主槽位 -->
              <div class="player-slot">
                <span class="player-icon">👤</span>
                <span class="player-name">{{ currentRoom.isOwner ? currentRoom.playerName : currentRoom.opponentName }}</span>
                <span class="player-tag host">房主</span>
                <span v-if="currentRoom.isOwner ? isReady : opponentReady" class="ready-tag">已准备</span>
              </div>

              <!-- 访客槽位 -->
              <div class="player-slot" :class="{ empty: currentRoom.isOwner ? !currentRoom.opponentName : false }">
                <span class="player-icon">{{ (currentRoom.isOwner ? currentRoom.opponentName : currentRoom.playerName) ? '👤' : '⏳' }}</span>
                <span class="player-name">{{ (currentRoom.isOwner ? currentRoom.opponentName : currentRoom.playerName) || '等待玩家加入...' }}</span>
                <span v-if="currentRoom.isOwner ? opponentReady : isReady" class="ready-tag">已准备</span>
              </div>
            </div>

            <div class="action-buttons">
              <button
                v-if="!currentRoom.isOwner && currentRoom.opponentName && !isGamePlaying"
                class="primary-btn ready-btn"
                :class="{ 'is-ready': isReady }"
                @click="$emit('toggle-ready')"
              >
                {{ isReady ? '取消准备' : '准备游戏' }}
              </button>

              <button
                v-if="currentRoom.opponentName && isGamePlaying"
                class="primary-btn surrender-btn"
                @click="$emit('surrender')"
              >
                认输
              </button>

              <button
                v-if="currentRoom.isOwner && currentRoom.opponentName && !isGamePlaying"
                class="primary-btn start-game-btn"
                :disabled="!opponentReady"
                @click="startGame"
              >
                开始游戏
              </button>
            </div>

            <div v-if="isGamePlaying" class="waiting-message">
              游戏进行中...
            </div>
            <div v-else-if="currentRoom.isOwner && !currentRoom.opponentName" class="waiting-message">
              等待对手加入...
            </div>
            <div v-else-if="currentRoom.isOwner && !opponentReady" class="waiting-message">
              等待对手准备...
            </div>
            <div v-else-if="currentRoom.isOwner && opponentReady" class="waiting-message">
              对手已准备，可以开始游戏
            </div>
            <div v-else-if="!currentRoom.isOwner && !isReady" class="waiting-message">
              请点击准备按钮
            </div>
            <div v-else-if="!currentRoom.isOwner && isReady" class="waiting-message">
              已准备，等待房主开始...
            </div>
          </div>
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
import { ref, computed, watch } from 'vue'
import { MULTIPLAYER_CONFIG } from '../game/config/gameConfig'
import { getPresetList, getPresetById } from '../game/config/garbageConfig'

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

// 表单数据
const serverUrl = ref(MULTIPLAYER_CONFIG.DEFAULT_SERVER_URL)
const newRoomName = ref('')
const activeTab = ref('list')
const selectedPreset = ref('standard') // 默认标准模式

// 预设配置列表
const presetOptions = getPresetList()

// 当前选中的预设信息
const selectedPresetInfo = computed(() => {
  return getPresetById(selectedPreset.value)
})

// 连接状态显示
const connectionStatusClass = computed(() => {
  if (props.connecting) return 'connecting'
  if (props.isConnected) return 'connected'
  return 'disconnected'
})

const connectionStatusText = computed(() => {
  if (props.connecting) return '连接中...'
  if (props.isConnected) return '已连接'
  return '未连接'
})

// 是否可以创建房间
const canCreateRoom = computed(() => {
  return props.playerName && newRoomName.value.trim()
})

// 连接服务器
const connect = () => {
  if (!serverUrl.value.trim()) {
    return
  }
  emit('connect', serverUrl.value)
}

// 创建房间
const createRoom = () => {
  if (!canCreateRoom.value) return

  emit('create-room', {
    roomName: newRoomName.value.trim(),
    playerName: props.playerName,
    preset: selectedPreset.value  // 传递难度预设
  })

  newRoomName.value = ''
}

// 加入房间
const joinRoom = (roomId) => {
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

// 获取房间状态文本
const getRoomStatusText = (status) => {
  const statusMap = {
    'waiting': '等待中',
    'playing': '游戏中',
    'finished': '已结束'
  }
  return statusMap[status] || status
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

/* 连接状态 */
.connection-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 15px;
  border-radius: 8px;
  margin-bottom: 20px;
  font-size: 14px;
  font-weight: 500;
}

.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

.connection-status.connected {
  background: rgba(46, 213, 115, 0.2);
  color: #2ed573;
}

.connection-status.connected .status-dot {
  background: #2ed573;
}

.connection-status.disconnected {
  background: rgba(255, 71, 87, 0.2);
  color: #ff4757;
}

.connection-status.disconnected .status-dot {
  background: #ff4757;
}

.connection-status.connecting {
  background: rgba(255, 168, 1, 0.2);
  color: #ffa801;
}

.connection-status.connecting .status-dot {
  background: #ffa801;
}

/* 表单 */
.form-group {
  margin-bottom: 15px;
}

.form-group label {
  display: block;
  color: #a0a0b0;
  font-size: 14px;
  margin-bottom: 8px;
}

.form-group input {
  width: 100%;
  padding: 12px 15px;
  border: 2px solid #3d3d5c;
  border-radius: 8px;
  background: #2d2d44;
  color: white;
  font-size: 16px;
  transition: border-color 0.3s;
  box-sizing: border-box;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #667eea;
}

/* 难度选择器样式 */
.preset-selector {
  width: 100%;
  padding: 12px 15px;
  border: 2px solid #3d3d5c;
  border-radius: 8px;
  background: #2d2d44;
  color: white;
  font-size: 16px;
  cursor: pointer;
  transition: border-color 0.3s;
  box-sizing: border-box;
}

.preset-selector:hover {
  border-color: #667eea;
}

.preset-description {
  margin-top: 8px;
  font-size: 13px;
  color: #a0a0b0;
  line-height: 1.4;
  padding: 8px 12px;
  background: rgba(102, 126, 234, 0.1);
  border-radius: 6px;
  border-left: 3px solid #667eea;
}

.form-group input:focus {
  outline: none;
  border-color: #667eea;
}

/* 按钮 */
.primary-btn {
  width: 100%;
  padding: 12px 20px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s;
}

.primary-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.primary-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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

/* 房间列表 */
.list-header {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 15px;
}

.refresh-btn {
  padding: 8px 15px;
  background: #3d3d5c;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  transition: background 0.2s;
}

.refresh-btn:hover {
  background: #4d4d6c;
}

.room-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 300px;
  overflow-y: auto;
}

.room-item {
  background: #2d2d44;
  border: 2px solid #3d3d5c;
  border-radius: 8px;
  padding: 15px;
  cursor: pointer;
  transition: all 0.2s;
}

.room-item:hover {
  border-color: #667eea;
  transform: translateX(4px);
}

.room-name {
  font-size: 18px;
  font-weight: 600;
  color: white;
  margin-bottom: 8px;
}

.room-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
}

.player-count {
  color: #a0a0b0;
}

.room-status {
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
}

.room-status.waiting {
  background: rgba(46, 213, 115, 0.2);
  color: #2ed573;
}

.room-status.playing {
  background: rgba(255, 168, 1, 0.2);
  color: #ffa801;
}

.room-status.finished {
  background: rgba(255, 71, 87, 0.2);
  color: #ff4757;
}

.empty-message {
  text-align: center;
  color: #a0a0b0;
  padding: 40px 20px;
  font-size: 16px;
}

/* 当前房间 */
.current-room {
  background: #2d2d44;
  border: 2px solid #667eea;
  border-radius: 12px;
  padding: 20px;
  margin-top: 20px;
}

.room-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.room-header h3 {
  margin: 0;
  color: white;
  font-size: 20px;
}

.leave-btn {
  padding: 8px 15px;
  background: #ff4757;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.2s;
}

.leave-btn:hover {
  background: #ff3838;
}

.players {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 20px;
}

.player-slot {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #1e1e2e;
  border-radius: 8px;
}

.player-slot.empty {
  opacity: 0.5;
}

.player-icon {
  font-size: 24px;
}

.player-name {
  flex: 1;
  color: white;
  font-size: 16px;
  font-weight: 500;
}

.player-tag {
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.player-tag.host {
  background: rgba(102, 126, 234, 0.3);
  color: #667eea;
}

.ready-tag {
  background: rgba(46, 213, 115, 0.2);
  color: #2ed573;
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.action-buttons {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
}

.ready-btn {
  background: #2ed573;
}

.ready-btn:hover {
  background: #26af5a;
}

.ready-btn.is-ready {
  background: #ffa801;
}

.ready-btn.is-ready:hover {
  background: #e69500;
}

.surrender-btn {
  background: #ff4757;
  margin-top: 10px;
}

.surrender-btn:hover {
  background: #ff6b81;
}

.start-game-btn {
  margin-top: 10px;
}

.start-game-btn:disabled {
  background: #4b4b4b;
  cursor: not-allowed;
  opacity: 0.7;
}

.waiting-message {
  text-align: center;
  color: #ffa801;
  padding: 15px;
  background: rgba(255, 168, 1, 0.1);
  border-radius: 8px;
  margin-top: 10px;
}

/* 错误提示 */
.error-message {
  background: rgba(255, 71, 87, 0.2);
  color: #ff4757;
  padding: 12px 15px;
  border-radius: 8px;
  margin-top: 15px;
  text-align: center;
  font-size: 14px;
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

@keyframes pulse {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

/* 滚动条样式 */
.lobby-content::-webkit-scrollbar,
.room-list::-webkit-scrollbar {
  width: 8px;
}

.lobby-content::-webkit-scrollbar-track,
.room-list::-webkit-scrollbar-track {
  background: #1e1e2e;
  border-radius: 4px;
}

.lobby-content::-webkit-scrollbar-thumb,
.room-list::-webkit-scrollbar-thumb {
  background: #3d3d5c;
  border-radius: 4px;
}

.lobby-content::-webkit-scrollbar-thumb:hover,
.room-list::-webkit-scrollbar-thumb:hover {
  background: #4d4d6c;
}
</style>
