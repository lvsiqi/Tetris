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

  // 鼓励系统状态
  const encouragementText = ref('')
  const showEncouragement = ref(false)
  const encouragementLevel = ref(1) // 1: 普通, 2: 进阶, 3: 高级, 4: 史诗, 5: 传说
  
  // 动态获取默认主题
  const defaultTheme = THEME_THRESHOLDS.find(t => t.score === 0)?.theme || 'classic'
  const currentThemeName = ref(defaultTheme) // 新增：当前主题名称
  
  const triggeredMilestones = new Set()
  let encouragementTimeout = null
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
    showEncouragement.value = false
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
        
        showEncouragementText(milestone.text, level)
        triggeredMilestones.add(milestone.score)
        
        callbacks.onMilestone?.()
      }
    }
  }

  function showEncouragementText(text, level = 1) {
    encouragementText.value = text
    encouragementLevel.value = level
    showEncouragement.value = true
    
    if (encouragementTimeout) clearTimeout(encouragementTimeout)
    
    encouragementTimeout = setTimeout(() => {
      showEncouragement.value = false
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
    encouragementText, showEncouragement, encouragementLevel, currentThemeName,
    pauseCountdown,
    resetGameState, updateStats, showEncouragementText, updateCombo
  }
}
