import { ref, onMounted, onUnmounted } from 'vue'
import { TetrisEngine } from '../game/core/TetrisEngine'
import { InputManager } from '../game/core/InputManager'
import { initUser } from '../api/userScore'
import { useGameState } from './useGameState'
import { useLeaderboard } from './useLeaderboard'
import { useTouchControls } from './useTouchControls'

export function useGameLogic(gameCanvas, nextCanvas, holdCanvas) {
  let engine = null
  const inputManager = ref(null)

  // 1. 游戏状态管理
  const gameState = useGameState()
  
  // 2. 排行榜与模态框管理
  const leaderboardState = useLeaderboard()

  // 3. 触摸控制管理
  const touchControls = useTouchControls(inputManager)

  // 初始化
  onMounted(() => {
    initUser()
    leaderboardState.refreshLeaderboard()

    engine = new TetrisEngine(gameCanvas.value, nextCanvas.value, holdCanvas.value, {
      onScore: (stats) => {
        gameState.updateStats(stats, {
            onMilestone: () => {
                if (engine && engine.sound) engine.sound.milestone()
                if (engine && engine.particleSystem) engine.particleSystem.createConfetti()
            }
        })

        // 处理特殊事件显示的文字
        if (stats.event) {
          let text = ''
          let evtLevel = 2

          if (stats.event.includes('b2b')) {
            text += 'B2B '
            evtLevel = 4
          }
          
          if (stats.event.includes('tetris')) {
            text += 'TETRIS!'
            evtLevel = Math.max(evtLevel, 3)
          }
          else if (stats.event.includes('perfect')) {
            text += 'PERFECT CLEAR!'
            evtLevel = 5
          }
          else if (stats.event.includes('t-spin-mini')) {
            text += 'T-SPIN MINI!'
            evtLevel = Math.max(evtLevel, 2)
          }
          else if (stats.event.includes('t-spin')) {
            text += 'T-SPIN!'
            evtLevel = Math.max(evtLevel, 3)
          }
          else if (stats.event.includes('-spin')) {
             const spinName = stats.event.split(' ').find(s => s.endsWith('-spin'))
             if (spinName) {
               text += spinName.toUpperCase() + '!'
               evtLevel = Math.max(evtLevel, 3)
             }
          }
          
          if (text) gameState.showEncouragementText(text, evtLevel)
        }
      },
      onGameOver: (final) => {
        leaderboardState.handleGameOver(final)
        gameState.startBtnText.value = '重新开始'
        gameState.isPaused.value = false
      },
      onThemeLockChange: (locked) => {
        gameState.showEncouragementText(locked ? '特效已锁定' : '特效已解锁', 1)
      }
    })

    inputManager.value = new InputManager(engine, {
      onPause: () => {
        if (engine.isGameOver) return
        gameState.isPaused.value = engine.pause()
        gameState.startBtnText.value = gameState.isPaused.value ? '继续游戏' : '暂停游戏'
      }
    })
    inputManager.value.attach()
  })

  onUnmounted(() => {
    if (inputManager.value) inputManager.value.detach()
  })

  function handleStartBtn() {
    if (engine.isGameOver) {
      startGame()
    } else if (!engine.animationId && !engine.isPaused) {
      startGame()
    } else {
      gameState.isPaused.value = engine.pause()
      gameState.startBtnText.value = gameState.isPaused.value ? '继续游戏' : '暂停游戏'
      document.activeElement.blur()
    }
  }

  function startGame() {
    if (engine.sound) engine.sound.init()
    engine.start()
    gameState.resetGameState()
    document.activeElement.blur()
  }

  function handleRestart() {
    leaderboardState.showModal.value = false
    startGame()
  }

  function handleCancelSaveWrapper() {
    leaderboardState.handleCancelSave()
  }

  function toggleThemeLock() {
    if (engine) {
      return engine.toggleThemeLock()
    }
    return false
  }

  function cycleTheme() {
    if (engine) {
      engine.cycleTheme()
    }
  }

  return {
    ...gameState,
    ...leaderboardState,
    ...touchControls,
    handleStartBtn,
    handleRestart,
    handleCancelSave: handleCancelSaveWrapper,
    toggleThemeLock,
    cycleTheme
  }
}
