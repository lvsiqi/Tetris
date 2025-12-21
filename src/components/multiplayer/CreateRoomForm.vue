<template>
  <div class="create-room-section">
    <div class="form-group">
      <label>房间名称：</label>
      <input
        v-model="localRoomName"
        type="text"
        placeholder="输入房间名称"
        maxlength="30"
        @keyup.enter="handleCreate"
      />
    </div>

    <!-- 难度选择器 -->
    <div class="form-group">
      <label>游戏难度：</label>
      <select v-model="localPreset" class="preset-selector">
        <option v-for="preset in presetOptions" :key="preset.value" :value="preset.value">
          {{ preset.icon }} {{ preset.label }}
        </option>
      </select>
      <div class="preset-description">
        {{ selectedPresetInfo.description }}
      </div>
    </div>

    <!-- 分差阈值设置 -->
    <div class="form-group">
      <label>分差判负：</label>
      <div class="score-gap-input">
        <input
          v-model.number="localMaxScoreGap"
          type="number"
          placeholder="10000"
          min="0"
          max="100000"
          step="1000"
        />
        <span class="input-suffix">分</span>
      </div>
      <div class="preset-description">
        {{ scoreGapDescription }}
      </div>
    </div>

    <button class="primary-btn" @click="handleCreate" :disabled="!canCreate">
      创建房间
    </button>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { getPresetList, getPresetById } from '../../game/config/garbageConfig'
import { MULTIPLAYER_CONFIG } from '../../game/config/gameConfig'

const emit = defineEmits(['create'])

// 表单数据
const localRoomName = ref('')
const localPreset = ref('standard')
const localMaxScoreGap = ref(MULTIPLAYER_CONFIG.MAX_SCORE_GAP) // 默认使用全局配置

// 预设配置列表
const presetOptions = getPresetList()

// 当前选中的预设信息
const selectedPresetInfo = computed(() => {
  return getPresetById(localPreset.value)
})

// 分差阈值说明
const scoreGapDescription = computed(() => {
  if (!localMaxScoreGap.value || localMaxScoreGap.value <= 0) {
    return '设为 0 表示禁用分差判负功能'
  }
  return `分差超过 ${localMaxScoreGap.value} 分时，落后方自动判负`
})

// 是否可以创建房间
const canCreate = computed(() => {
  return localRoomName.value.trim().length > 0
})

// 创建房间
const handleCreate = () => {
  if (!canCreate.value) return

  emit('create', {
    roomName: localRoomName.value.trim(),
    preset: localPreset.value,
    maxScoreGap: localMaxScoreGap.value || 0  // 传递分差阈值
  })

  // 创建后清空表单
  localRoomName.value = ''
  localMaxScoreGap.value = MULTIPLAYER_CONFIG.MAX_SCORE_GAP // 重置为默认值
}
</script>

<style scoped>
.create-room-section {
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

.form-group input,
.preset-selector {
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.3);
  color: #fff;
  font-size: 14px;
  transition: all 0.2s;
}

.form-group input:focus,
.preset-selector:focus {
  outline: none;
  border-color: #3b82f6;
  background: rgba(0, 0, 0, 0.4);
}

.preset-selector {
  cursor: pointer;
}

.preset-selector option {
  background: #1f2937;
  color: #fff;
}

.preset-description {
  font-size: 12px;
  color: #6b7280;
  padding: 8px;
  background: rgba(59, 130, 246, 0.1);
  border-radius: 4px;
  border-left: 3px solid #3b82f6;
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

/* 分差输入框样式 */
.score-gap-input {
  display: flex;
  align-items: center;
  gap: 8px;
}

.score-gap-input input {
  flex: 1;
  padding: 10px 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.3);
  color: #fff;
  font-size: 14px;
  transition: all 0.2s;
}

.score-gap-input input:focus {
  outline: none;
  border-color: #3b82f6;
  background: rgba(0, 0, 0, 0.4);
}

.input-suffix {
  font-size: 14px;
  color: #9ca3af;
  white-space: nowrap;
}
</style>
