<template>
  <!-- 连接状态显示 -->
  <div class="connection-status" :class="statusClass">
    <span class="status-dot"></span>
    <span>{{ statusText }}</span>
  </div>

  <!-- 未连接状态：输入服务器地址 -->
  <div v-if="!isConnected" class="connect-section">
    <div class="form-group">
      <label>服务器地址：</label>
      <input
        v-model="localServerUrl"
        type="text"
        placeholder="ws://localhost:9000/tetris/game"
        @keyup.enter="handleConnect"
      />
    </div>
    <button class="primary-btn" @click="handleConnect" :disabled="connecting">
      {{ connecting ? '连接中...' : '连接服务器' }}
    </button>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  isConnected: {
    type: Boolean,
    default: false
  },
  connecting: {
    type: Boolean,
    default: false
  },
  defaultUrl: {
    type: String,
    default: 'ws://localhost:9000/tetris/game'
  }
})

const emit = defineEmits(['connect'])

const localServerUrl = ref(props.defaultUrl)

const statusClass = computed(() => {
  if (props.isConnected) return 'connected'
  if (props.connecting) return 'connecting'
  return 'disconnected'
})

const statusText = computed(() => {
  if (props.isConnected) return '已连接'
  if (props.connecting) return '连接中...'
  return '未连接'
})

const handleConnect = () => {
  emit('connect', localServerUrl.value)
}
</script>

<style scoped>
.connection-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: 8px;
  margin-bottom: 20px;
  font-size: 14px;
}

.connection-status.connected {
  background: rgba(34, 197, 94, 0.1);
  color: #22c55e;
}

.connection-status.connecting {
  background: rgba(251, 191, 36, 0.1);
  color: #fbbf24;
}

.connection-status.disconnected {
  background: rgba(239, 68, 68, 0.1);
  color: #ef4444;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  animation: pulse 2s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.connect-section {
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-group label {
  font-size: 14px;
  color: #9ca3af;
}

.form-group input {
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.3);
  color: #fff;
  font-size: 14px;
  transition: all 0.2s;
}

.form-group input:focus {
  outline: none;
  border-color: #3b82f6;
  background: rgba(0, 0, 0, 0.4);
}

.primary-btn {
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
</style>
