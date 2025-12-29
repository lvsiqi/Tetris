import { ref } from 'vue'
import { SCORE_MILESTONES, THEME_THRESHOLDS } from '../game/config/gameConfig'
import { GAME_MODES } from '../game/config/constants'

export function useGameState() {
  // 游戏基础状态
  const score = ref(0)
  const lines = ref(0)
  const level = ref(1)
  const combo = ref(0)
  const isPaused = ref(false)
  const startBtnText = ref('开始游戏')
  const pauseCountdown = ref(0) // 暂停/开始倒计时
  const gameMode = ref(GAME_MODES.CLASSIC)
  const gameTimer = ref(0) // 毫秒
  const state = ref('READY') // 游戏状态: READY, PLAYING, PAUSED, GAMEOVER

  // 技术特效状态 (T-Spin、Tetris、Perfect Clear等)
  const skillText = ref('')
  const showSkill = ref(false)
  const skillLevel = ref(1) // 1: 普通, 2: 进阶, 3: 高级, 4: 史诗, 5: 传说

  // 里程碑成就状态 (分数成就)
  const milestoneText = ref('')
  const showMilestone = ref(false)
  const milestoneLevel = ref(1) // 1: 普通, 2: 进阶, 3: 高级, 4: 史诗, 5: 传说

  // 动态获取默认主题
  const defaultTheme = THEME_THRESHOLDS.find(t => t.score === 0)?.theme || 'classic'
  const currentThemeName = ref(defaultTheme) // 当前主题名称

  const triggeredMilestones = new Set()
  let skillTimeout = null
  let milestoneTimeout = null
  let comboTimeout = null

  function resetGameState() {
    score.value = 0
    lines.value = 0
    level.value = 1
    combo.value = 0
    isPaused.value = false
    startBtnText.value = '暂停游戏'
    gameTimer.value = 0
    
    // 游戏重置时，将主题重置为默认主题 (classic)
    // 这样可以确保分数归零后，主题与分数匹配
    currentThemeName.value = defaultTheme 
    
    triggeredMilestones.clear()
    showSkill.value = false
    showMilestone.value = false
  }

  function updateStats(stats, callbacks = {}) {
    score.value = stats.score
    lines.value = stats.lines
    level.value = stats.level
    if (stats.timer !== undefined) {
        gameTimer.value = stats.timer
    }
    
    // 更新主题名
    if (stats.theme) {
        currentThemeName.value = stats.theme
    }
    
    checkMilestones(score.value, callbacks)
  }

  function checkMilestones(currentScore, callbacks = {}) {
    for (let i = 0; i < SCORE_MILESTONES.length; i++) {
      const milestone = SCORE_MILESTONES[i]
      if (currentScore >= milestone.score && !triggeredMilestones.has(milestone.score)) {
        let level = 1
        if (i >= 16) level = 5
        else if (i >= 12) level = 4
        else if (i >= 8) level = 3
        else if (i >= 4) level = 2

        showMilestoneText(milestone.text, level)
        triggeredMilestones.add(milestone.score)

        callbacks.onMilestone?.()
      }
    }
  }

  // 显示技术特效文字 (T-Spin、Tetris等)
  function showSkillText(text, level = 1) {
    // 强制重置显示状态，触发 Vue 的重新渲染（特别是对于 key 绑定的动画）
    showSkill.value = false
    
    // 使用 nextTick 或者微小的延迟来确保状态变化被 Vue 捕获
    setTimeout(() => {
        skillText.value = text
        skillLevel.value = level
        showSkill.value = true

        if (skillTimeout) clearTimeout(skillTimeout)

        skillTimeout = setTimeout(() => {
            showSkill.value = false
        }, 3000)
    }, 10)
  }

  // 显示里程碑成就文字 (分数成就)
  function showMilestoneText(text, level = 1) {
    milestoneText.value = text
    milestoneLevel.value = level
    showMilestone.value = true

    if (milestoneTimeout) clearTimeout(milestoneTimeout)

    milestoneTimeout = setTimeout(() => {
      showMilestone.value = false
    }, 3000)
  }

  function updateCombo(newCombo) {
    combo.value = newCombo
    
    if (comboTimeout) {
      clearTimeout(comboTimeout)
      comboTimeout = null
    }

    if (newCombo > 0) {
      comboTimeout = setTimeout(() => {
        combo.value = 0
      }, 2000)
    }
  }

  return {
    score, lines, level, combo, isPaused, startBtnText,
    gameMode, gameTimer, state,
    skillText, showSkill, skillLevel,
    milestoneText, showMilestone, milestoneLevel,
    currentThemeName,
    pauseCountdown,
    resetGameState, updateStats, showSkillText, showMilestoneText, updateCombo
  }
}
