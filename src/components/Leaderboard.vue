<template>
  <div class="leaderboard-panel" :class="{ 'mobile-show': visible }">
    <div class="mobile-header">
      <h3>🏆 英雄榜</h3>
      <span class="close-rank" @click="$emit('close')">×</span>
    </div>
    <h3 class="desktop-header">🏆 英雄榜</h3>

    <!-- Tab 切换 -->
    <div class="leaderboard-tabs">
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'classic' }"
        @click="$emit('tabChange', 'classic')"
      >
        经典模式
      </button>
      <button
        class="tab-btn"
        :class="{ active: activeTab === 'sprint' }"
        @click="$emit('tabChange', 'sprint')"
      >
        40行竞速
      </button>
    </div>

    <!-- 经典模式排行榜 -->
    <template v-if="activeTab === 'classic'">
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
    </template>

    <!-- 40行竞速排行榜 -->
    <template v-else>
      <div class="leaderboard-header sprint-header">
        <span>排名</span>
        <span>玩家</span>
        <span>留言</span>
        <span>用时</span>
      </div>
      <ul id="leaderboard-list">
        <li v-if="sprintList.length === 0" style="text-align:center; padding:10px; color:#666;">暂无记录</li>
        <li v-for="(item, index) in sprintList" :key="index" class="leaderboard-item">
          <span class="rank">{{ index + 1 }}</span>
          <div class="p-info">
            <span class="p-name">{{ item.userName }}</span>
          </div>
          <span class="p-msg-sprint">{{ item.comment }}</span>
          <span class="p-time">{{ formatTime(item.timeMillis) }}</span>
        </li>
      </ul>
    </template>
  </div>
</template>

<script setup>
import { SCORE_MILESTONES } from '../game/config/gameConfig'

defineProps({
  visible: Boolean,
  list: Array,
  sprintList: {
    type: Array,
    default: () => []
  },
  activeTab: {
    type: String,
    default: 'classic'
  }
})

defineEmits(['close', 'tabChange'])

function getRankByScore(score) {
  for (let i = SCORE_MILESTONES.length - 1; i >= 0; i--) {
    if (score >= SCORE_MILESTONES[i].score) {
      return SCORE_MILESTONES[i].text
    }
  }
  return '新手上路'
}

function formatTime(ms) {
  if (!ms) return '--:--'
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const milliseconds = Math.floor((ms % 1000) / 10)
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`
}
</script>

<style scoped>
/* ========== 基础样式 (移动端 - 科幻机甲风格) ========== */
.leaderboard-tabs {
  display: flex;
  gap: 0;
  margin: 0 15px 12px 15px;
  padding: 0;
  position: relative;
}

/* 科幻机甲风格的底部装饰线 */
.leaderboard-tabs::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(78, 204, 163, 0.3), transparent);
}

.tab-btn {
  flex: 1;
  padding: 10px 12px;
  border: 1px solid #333;
  background: rgba(0, 0, 0, 0.4);
  color: #666;
  cursor: pointer;
  font-size: 0.75rem;
  font-family: 'Courier New', monospace;
  text-transform: uppercase;
  letter-spacing: 1px;
  transition: all 0.2s ease;
  position: relative;

  /* 切角效果 */
  clip-path: polygon(
    8px 0, calc(100% - 8px) 0,
    100% 8px, 100% 100%,
    0 100%, 0 8px
  );
}

.tab-btn:first-child {
  clip-path: polygon(
    8px 0, 100% 0,
    100% 100%,
    0 100%, 0 8px
  );
}

.tab-btn:last-child {
  clip-path: polygon(
    0 0, calc(100% - 8px) 0,
    100% 8px, 100% 100%,
    0 100%
  );
}

.tab-btn:hover:not(.active) {
  background: rgba(78, 204, 163, 0.1);
  color: #888;
  border-color: rgba(78, 204, 163, 0.3);
}

.tab-btn.active {
  background: linear-gradient(180deg, rgba(78, 204, 163, 0.2) 0%, rgba(78, 204, 163, 0.05) 100%);
  border-color: rgba(78, 204, 163, 0.5);
  color: #4ecca3;
  text-shadow: 0 0 8px rgba(78, 204, 163, 0.5);
  box-shadow:
    inset 0 1px 0 rgba(78, 204, 163, 0.3),
    0 0 10px rgba(78, 204, 163, 0.15);
}

/* 激活状态顶部发光条 */
.tab-btn.active::before {
  content: '';
  position: absolute;
  top: 0;
  left: 10%;
  right: 10%;
  height: 2px;
  background: #4ecca3;
  box-shadow: 0 0 8px #4ecca3;
}

.sprint-header span:nth-child(3) {
  flex: 1.5;
}

.p-msg-sprint {
  flex: 1.5;
  font-size: 0.65rem;
  color: rgba(255, 255, 255, 0.4);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.p-time {
  font-family: 'Courier New', monospace;
  font-size: 0.85rem;
  color: #00f3ff;
  text-shadow: 0 0 8px rgba(0, 243, 255, 0.5);
  text-align: right;
}

/* ========== 桌面端 - macOS 毛玻璃风格 ========== */
@media (min-width: 769px) {
  .leaderboard-tabs {
    margin: 0 0 12px 0;
    padding: 4px;
    gap: 4px;
    background: rgba(255, 255, 255, 0.03);
    border-radius: 8px;
  }

  /* 移除科幻风格的装饰线 */
  .leaderboard-tabs::after {
    display: none;
  }

  .tab-btn {
    padding: 8px 16px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: rgba(255, 255, 255, 0.5);
    font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif;
    font-size: 0.8rem;
    font-weight: 500;
    text-transform: none;
    letter-spacing: 0;
    clip-path: none;
    transition: all 0.15s ease;
  }

  .tab-btn:first-child,
  .tab-btn:last-child {
    clip-path: none;
  }

  .tab-btn:hover:not(.active) {
    background: rgba(255, 255, 255, 0.05);
    color: rgba(255, 255, 255, 0.7);
    border-color: transparent;
  }

  .tab-btn.active {
    background: rgba(255, 255, 255, 0.1);
    border-color: transparent;
    color: rgba(255, 255, 255, 0.9);
    text-shadow: none;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  }

  /* 移除科幻风格的发光条 */
  .tab-btn.active::before {
    display: none;
  }

  .p-msg-sprint {
    font-size: 0.7rem;
    color: rgba(255, 255, 255, 0.5);
  }

  .p-time {
    font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif;
    font-size: 0.85rem;
    font-weight: 500;
    color: #007AFF;
    text-shadow: none;
    font-variant-numeric: tabular-nums;
  }
}
</style>
