<template>
  <div class="leaderboard-panel" :class="{ 'mobile-show': visible }">
    <div class="mobile-header">
      <h3>🏆 英雄榜</h3>
      <span class="close-rank" @click="$emit('close')">×</span>
    </div>
    <h3 class="desktop-header">🏆 英雄榜</h3>
    <div class="leaderboard-header">
      <span>排名</span>
      <span>玩家</span>
      <span>段位</span>
      <span>分数</span>
    </div>
    <ul id="leaderboard-list">
      <li v-if="list.length === 0" style="text-align:center; padding:10px; color:#666;">暂无记录</li>
      <li v-for="(item, index) in list" :key="index" class="leaderboard-item">
        <span class="rank">{{ index + 1 }}</span>
        <div class="p-info">
          <span class="p-name">{{ item.userName }}</span>
          <span class="p-msg">{{ item.comment }}</span>
        </div>
        <span class="p-rank">{{ getRankByScore(item.score) }}</span>
        <span class="p-score">{{ item.score }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { SCORE_MILESTONES } from '../game/config/gameConfig'

defineProps({
  visible: Boolean,
  list: Array
})

defineEmits(['close'])

function getRankByScore(score) {
  for (let i = SCORE_MILESTONES.length - 1; i >= 0; i--) {
    if (score >= SCORE_MILESTONES[i].score) {
      return SCORE_MILESTONES[i].text
    }
  }
  return '新手上路'
}
</script>
