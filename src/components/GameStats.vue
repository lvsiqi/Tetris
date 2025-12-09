<template>
  <div class="box stats-box">
    <div class="stat-item">
      <span class="label">分数</span>
      <span class="value">{{ score }}</span>
    </div>
    <div class="stat-item">
      <span class="label">等级</span>
      <span class="value">{{ level }}</span>
    </div>
    <div class="stat-item">
      <span class="label">消除行</span>
      <span class="value">{{ lines }}</span>
    </div>
  </div>
</template>

<script setup>
defineProps({
  score: Number,
  level: Number,
  lines: Number
})
</script>
