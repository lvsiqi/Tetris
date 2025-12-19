<template>
  <div v-if="visible" class="modal">
    <div class="modal-content">
      <span class="close-btn" @click="$emit('cancel')">×</span>

      <!-- Multiplayer Result (with styled text) -->
      <div v-if="isMultiplayer && result" class="multiplayer-result-container">
        <p class="multiplayer-result" :class="result">
          {{ result === 'win' ? '恭喜你赢了！' : '很遗憾你输了' }}
        </p>
      </div>

      <!-- Single Player Title -->
      <h2 v-else>{{ title }}</h2>

      <!-- Score (Always Show) -->
      <p class="final-score-display">最终得分: {{ score }}</p>

      <div v-if="showForm && !isMultiplayer" id="high-score-form">
        <p class="highlight">恭喜！你进入了前十名！</p>
        <div class="form-group">
          <label for="player-name">你的名字 (10汉字/20字符):</label>
          <input
            :value="playerName"
            @input="$emit('update:playerName', $event.target.value)"
            type="text"
            placeholder="输入名字"
            maxlength="20"
          >
        </div>
        <div class="form-group">
          <label for="player-msg">留下一句话:</label>
          <input
            :value="playerMsg"
            @input="$emit('update:playerMsg', $event.target.value)"
            type="text"
            placeholder="例如：无敌是多么寂寞"
          >
        </div>
      </div>

      <div class="modal-buttons">
        <button
          v-if="showSubmitBtn"
          @click="$emit('submit')"
          :disabled="isSubmitting"
        >
          {{ submitBtnText }}
        </button>
        <button
          v-if="showRestartBtn"
          @click="$emit('restart')"
        >
          重新开始
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  visible: Boolean,
  title: String,
  score: Number,
  showForm: Boolean,
  showSubmitBtn: Boolean,
  showRestartBtn: Boolean,
  isSubmitting: Boolean,
  submitBtnText: String,
  playerName: String,
  playerMsg: String,
  isMultiplayer: Boolean,
  result: String // 'win' | 'lose'
})

defineEmits(['cancel', 'submit', 'restart', 'update:playerName', 'update:playerMsg'])
</script>

<style scoped>
.close-btn {
  position: absolute;
  top: 10px;
  right: 15px;
  font-size: 28px;
  cursor: pointer;
  color: #aaa;
  line-height: 1;
  z-index: 10;
}
.close-btn:hover {
  color: #fff;
}
</style>
