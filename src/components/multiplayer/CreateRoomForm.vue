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

    <button class="primary-btn" @click="handleCreate" :disabled="!canCreate">
      创建房间
    </button>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { getPresetList, getPresetById } from '../../game/config/garbageConfig'

const emit = defineEmits(['create'])

// 表单数据
const localRoomName = ref('')
const localPreset = ref('standard')

// 预设配置列表
const presetOptions = getPresetList()

// 当前选中的预设信息
const selectedPresetInfo = computed(() => {
  return getPresetById(localPreset.value)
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
    preset: localPreset.value
  })

  // 创建后清空表单
  localRoomName.value = ''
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
</style>
