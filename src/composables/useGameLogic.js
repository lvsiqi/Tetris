import { ref, onMounted, onUnmounted, watch } from 'vue'
import { TetrisEngine } from '../game/core/TetrisEngine'
import { InputManager } from '../game/core/InputManager'
import { initUser } from '../api/userScore'
import { useGameState } from './useGameState'
import { useLeaderboard } from './useLeaderboard'
import { useTouchControls } from './useTouchControls'
import { THEME_THRESHOLDS, MULTIPLAYER_CONFIG } from '../game/config/gameConfig'
import { GAME_STATES } from '../game/config/constants'
import { getPresetById } from '../game/config/garbageConfig'

export function useGameLogic(gameCanvas, nextCanvas, holdCanvas, multiplayerInstance = null) {
  let engine = null
  const inputManager = ref(null)
  const isThemeLocked = ref(false)
  const inputType = ref('keyboard')
  const isAIEnabled = ref(false)

  // 主题切换防抖
  let lastThemeChangeTime = 0
  const THEME_CHANGE_DEBOUNCE = 500 // ms

  // 预览队列状态（桌面端专用）
  const previewQueue = ref([])
  // 当前 Bag 结束索引（用于显示分隔线）
  const bagEndIndex = ref(-1)

  // 垃圾行系统状态（双槽位）
  const outgoingQueue = ref([])  // 新：发送槽
  const incomingQueue = ref([])  // 新：接收槽
  const b2bLevel = ref(0)
  const b2bCharge = ref(0)
  const outgoingColor = ref('#00f2ff') // 新增：发送槽颜色
  const lastAttackAmount = ref(0)
  const attackTrigger = ref(0)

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

    // NEW: 根据联机模式和难度预设选择配置
    let garbageOptions = null
    if (multiplayerInstance && multiplayerInstance.roomPreset) {
      // 联机模式：使用房间选择的难度预设
      const preset = getPresetById(multiplayerInstance.roomPreset.value)
      garbageOptions = preset.options
      console.log('[GameLogic] Using multiplayer preset:', preset.name, preset.icon)
    }
    // 如果没有指定配置，引擎会根据 garbageMode 自动选择

    // AI 模式下 UI 更新节流时间 (ms)
    let lastScoreUpdateTime = 0
    let lastGarbageUpdateTime = 0
    const UI_UPDATE_THROTTLE = 60

    engine = new TetrisEngine(gameCanvas.value, nextCanvas.value, holdCanvas.value, {
      onScore: (stats) => {
        // AI 模式下节流 UI 更新，减少 Vue 响应式压力
        if (engine && engine.isAutoPlay) {
          const now = Date.now()
          // 如果没有消行且距离上次更新时间太短，则跳过
          if (stats.roundScore === 0 && now - lastScoreUpdateTime < UI_UPDATE_THROTTLE) {
            return 
          }
          lastScoreUpdateTime = now
        }

        // 主题自动更新逻辑（带防抖）
        if (!isThemeLocked.value) {
            const now = Date.now()
            // 防抖：避免快速连续消行时频繁切换主题
            if (now - lastThemeChangeTime >= THEME_CHANGE_DEBOUNCE) {
                const targetTheme = [...THEME_THRESHOLDS]
                    .reverse()
                    .find(t => stats.score >= t.score)
                    ?.theme || 'classic'

                if (gameState.currentThemeName.value !== targetTheme) {
                    engine.setTheme(targetTheme)
                    // 更新 gameState 中的主题名
                    gameState.currentThemeName.value = targetTheme
                    lastThemeChangeTime = now
                }
            }
        }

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
          else if (stats.event.includes('triple')) {
            text += 'TRIPLE!'
            evtLevel = Math.max(evtLevel, 2)
          }
          else if (stats.event.includes('double')) {
            text += 'DOUBLE!'
            evtLevel = Math.max(evtLevel, 2)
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
      onGameOver: async (final) => {
        // 延迟显示结算弹窗，让玩家看清最后的场地状态
        setTimeout(async () => {
          await leaderboardState.handleGameOver(final)

          // 如果是多人对战且还在房间内，覆盖标题显示输赢，并隐藏保存记录按钮
          if (multiplayerInstance && multiplayerInstance.isInRoom.value && multiplayerInstance.gameResult.value) {
            const result = multiplayerInstance.gameResult.value
            leaderboardState.modalTitle.value = result === 'win' ? '恭喜！你赢了！' : '遗憾！你输了！'
            // 多人模式不允许保存到排行榜
            leaderboardState.showSubmitBtn.value = false
            leaderboardState.showForm.value = false
            leaderboardState.showRestartBtn.value = true
          }
        }, 500)

        gameState.startBtnText.value = '重新开始'
        gameState.isPaused.value = false
        // 游戏结束，停止输入循环
        if (inputManager.value) inputManager.value.stopLoop()
      },
      onQueueUpdate: (queue) => {
        // 队列更新回调（Hold/消行后触发）
        previewQueue.value = queue
        if (engine) {
          bagEndIndex.value = engine.getBagEndIndex()
        }
      },
      onGarbageUpdate: (state) => {
        // AI 模式下节流 UI 更新
        // 注意：这里使用 engine 变量是安全的，因为回调触发时 engine 已经完成初始化
        if (typeof engine !== 'undefined' && engine && engine.isAutoPlay) {
          const now = Date.now()
          if (now - lastGarbageUpdateTime < UI_UPDATE_THROTTLE) return
          lastGarbageUpdateTime = now
        }

        // 强制创建新数组引用以触发 Vue 响应式更新
        outgoingQueue.value = state.outgoingQueue ? [...state.outgoingQueue] : []
        incomingQueue.value = state.incomingQueue ? [...state.incomingQueue] : []

        // 使用 gameState 的 updateCombo 方法（统一管理 combo 及其自动消失逻辑）
        gameState.updateCombo(state.combo || 0)
        
        b2bLevel.value = state.b2bLevel || 0
        b2bCharge.value = state.b2bCharge || 0
        if (state.outgoingColor) {
          outgoingColor.value = state.outgoingColor
        }
      },
      onAttack: (attack) => {
        // 1. 坦克释放事件：仅用于清空 UI 队列（单机模式）
        // 联机模式下，网络发送由 useMultiplayer 处理
        if (attack.isTankRelease) {
          // 坦克释放时，GarbageSystem 已经清空了队列
          // 我们只需要确保 UI 同步更新即可（onGarbageUpdate 会处理，这里无需额外操作）
          // 但为了保险起见，如果单机模式下 onGarbageUpdate 没及时触发，这里可以强制刷新
          if (!multiplayerInstance || !multiplayerInstance.isInRoom.value) {
             outgoingQueue.value = []
          }
          return
        }

        // 2. 攻击产生事件：触发 UI 特效
        lastAttackAmount.value = attack.damage
        attackTrigger.value++
      }
    }, {
      // NEW: 传递自定义垃圾行配置
      garbageOptions: garbageOptions,
      // 向后兼容：如果没有自定义配置，使用模式配置
      garbageMode: garbageOptions ? undefined : (multiplayerInstance ? 'multiplayer' : 'solo')
    })

    // 绑定多人游戏
    if (multiplayerInstance) {
      multiplayerInstance.bindGameEngine(engine)

      // 绑定统一的启动逻辑
      multiplayerInstance.setOnExecuteGameStart((options) => {
        console.log('[GameLogic] Executing unified game start for multiplayer')
        startGame(options)
      })

      // 监听多人游戏结果，更新结算弹窗标题
      watch(() => multiplayerInstance.gameResult.value, (result) => {
        if (result && leaderboardState.showModal.value) {
          leaderboardState.modalTitle.value = result === 'win' ? '恭喜！你赢了！' : '遗憾！你输了！'
        }
      })
    }

    // 暴露引擎到全局，方便控制台调试
    window.gameEngine = engine

    // 初始化默认主题
    const defaultTheme = THEME_THRESHOLDS.find(t => t.score === 0)?.theme || 'classic'
    if (defaultTheme !== 'classic') {
        engine.setTheme(defaultTheme)
        gameState.currentThemeName.value = defaultTheme
    }

    // 绑定多人游戏回调
    if (multiplayerInstance) {
      // 进入房间时根据配置决定是否自动关闭 AI
      watch(() => multiplayerInstance.isInRoom.value, (inRoom) => {
        if (inRoom && MULTIPLAYER_CONFIG.AUTO_DISABLE_AI_IN_ROOM) {
          // 如果 AI 开启，则强制关闭
          if (isAIEnabled.value) {
            toggleAI()
          }
        }
      })

      multiplayerInstance.setOnGamePauseSync((isPaused, countdown = 0) => {
        // 同步暂停状态
        gameState.isPaused.value = isPaused
        gameState.startBtnText.value = isPaused ? '继续游戏' : '暂停游戏'

        // 同步输入循环状态
        if (isPaused) {
          if (inputManager.value) inputManager.value.stopLoop()
        } else {
          if (inputManager.value) inputManager.value.startLoop()
        }

        if (countdown > 0) {
          // 显示倒计时
          gameState.pauseCountdown.value = countdown
          const timer = setInterval(() => {
            gameState.pauseCountdown.value--
            if (gameState.pauseCountdown.value <= 0) {
              clearInterval(timer)
            }
          }, 1000)
        } else {
          gameState.pauseCountdown.value = 0
        }
      })
    }

    // 初始化输入管理器
    inputManager.value = new InputManager(engine, {
      onPause: () => {
        // 多人模式下禁止手动暂停/继续
        if (multiplayerInstance && multiplayerInstance.isInRoom.value) {
          gameState.showEncouragementText('多人模式下请在对战大厅操作', 2)
          return
        }
        
        if (engine.isGameOver) {
            startGame()
            return
        }
        
        // 如果游戏未开始（READY状态），则开始游戏
        if (!engine.animationId && !engine.isPaused) {
            startGame()
            return
        }

        gameState.isPaused.value = engine.pause()
        gameState.startBtnText.value = gameState.isPaused.value ? '继续游戏' : '暂停游戏'
        
        // 多人对战同步暂停状态
        if (multiplayerInstance && multiplayerInstance.isInRoom.value && !engine._remotePause) {
          multiplayerInstance.sendPause(gameState.isPaused.value)
        }

        // 暂停时停止输入循环，恢复时启动
        if (gameState.isPaused.value) {
            inputManager.value.stopLoop()
        } else {
            inputManager.value.startLoop()
        }
      },
      onThemeLock: toggleThemeLock,
      onThemeSwitch: cycleTheme,
      onToggleAI: toggleAI,
      onDebugGarbage: () => testGarbage(4),
      onDebugAttack: () => testAttack(4),
      onInputTypeChange: (type) => {
        inputType.value = type
      }
    })
    inputManager.value.attach()
  })

  onUnmounted(() => {
    if (engine) {
      engine.destroy()
    }
    if (inputManager.value) inputManager.value.detach()

    // 解绑多人游戏
    if (multiplayerInstance) {
      multiplayerInstance.unbindGameEngine()
    }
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
      
      // 多人对战同步暂停状态
      if (multiplayerInstance && multiplayerInstance.isInRoom.value && !engine._remotePause) {
        multiplayerInstance.sendPause(gameState.isPaused.value)
      }

      // 暂停时停止输入循环，恢复时启动
      if (gameState.isPaused.value) {
          inputManager.value.stopLoop()
      } else {
          inputManager.value.startLoop()
      }
    }
  }

  function startGame(options = {}) {
    if (engine.sound) engine.sound.init()

    // 准备启动配置
    const startOptions = { ...options }

    // 联机模式：如果没有传入配置，则尝试从房间预设获取
    if (!startOptions.garbageOptions && multiplayerInstance && multiplayerInstance.roomPreset) {
      const preset = getPresetById(multiplayerInstance.roomPreset.value)
      if (preset && preset.options) {
        startOptions.garbageOptions = preset.options
        console.log('[GameLogic] Starting with room preset:', preset.name, preset.icon)
      }
    }

    // 1. 重置 Vue 状态 (包括主题名)
    gameState.resetGameState()

    // 重置垃圾行系统
    if (engine.resetGarbageSystem) {
      engine.resetGarbageSystem()
    }

    // 重置主题锁定状态，确保新游戏开始时主题随分数变化
    isThemeLocked.value = false

    // 重置 AI 状态
    if (engine.isAutoPlay) {
        engine.toggleAutoPlay(false)
        isAIEnabled.value = false
    }

    // 2. 同步引擎主题
    const defaultTheme = THEME_THRESHOLDS.find(t => t.score === 0)?.theme || 'classic'
    engine.setTheme(defaultTheme)
    gameState.currentThemeName.value = defaultTheme

    // 统一通过 start() 方法启动，配置会自动应用
    engine.start(startOptions)
    document.activeElement.blur()

    // 确保输入循环运行
    if (inputManager.value) inputManager.value.startLoop()

    // 更新预览队列
    previewQueue.value = engine.getPreviewQueue()
    bagEndIndex.value = engine.getBagEndIndex()
  }

  function resetGame() {
    if (engine) {
      // 确保动画循环停止
      if (engine.animationId) {
        cancelAnimationFrame(engine.animationId)
        engine.animationId = null
      }

      engine.resetBoard()
      engine.scoring.reset()
      engine.state = GAME_STATES.READY
      // isGameOver 是 getter，通过 state 自动计算，不需要手动设置

      // Clear queues
      previewQueue.value = engine.getPreviewQueue()
      bagEndIndex.value = engine.getBagEndIndex()
    }
    gameState.resetGameState()
    gameState.startBtnText.value = '开始游戏'

    // 确保输入循环运行（如果之前被暂停停止了）
    if (inputManager.value) {
        inputManager.value.startLoop()
    }
  }

  function handleRestart() {
    leaderboardState.showModal.value = false
    
    // 多人模式下，点击重新开始不应直接开始游戏
    if (multiplayerInstance && multiplayerInstance.isInRoom.value) {
      resetGame()
      return
    }
    
    startGame()
  }

  function handleCancelSaveWrapper() {
    leaderboardState.handleCancelSave()
  }

  function toggleThemeLock() {
    isThemeLocked.value = !isThemeLocked.value
    
    // 如果解锁，立即检查更新
    if (!isThemeLocked.value && engine) {
        const targetTheme = [...THEME_THRESHOLDS]
            .reverse()
            .find(t => gameState.score.value >= t.score)
            ?.theme || 'classic'
        
        if (gameState.currentThemeName.value !== targetTheme) {
            engine.setTheme(targetTheme)
            gameState.currentThemeName.value = targetTheme
        }
    }
    
    gameState.showEncouragementText(isThemeLocked.value ? '特效已锁定' : '特效已解锁', 1)
    return isThemeLocked.value
  }

  function cycleTheme(direction = 1) {
    if (!engine) return

    // 1. 获取当前分数已解锁的所有主题 (确保有序)
    const unlockedThemes = [...THEME_THRESHOLDS]
        .sort((a, b) => a.score - b.score)
        .filter(t => gameState.score.value >= t.score)
        .map(t => t.theme)
    
    if (unlockedThemes.length <= 1) return 

    // 2. 找到当前主题的索引
    const currentIndex = unlockedThemes.indexOf(gameState.currentThemeName.value)
    
    // 3. 计算下一个主题
    let nextIndex = 0
    if (currentIndex !== -1) {
        nextIndex = (currentIndex + direction + unlockedThemes.length) % unlockedThemes.length
    }
    
    const nextTheme = unlockedThemes[nextIndex]
    
    // 4. 切换主题
    if (gameState.currentThemeName.value !== nextTheme) {
        engine.setTheme(nextTheme)
        gameState.currentThemeName.value = nextTheme
        
        // 5. 手动切换后，自动开启锁定
        if (!isThemeLocked.value) {
            isThemeLocked.value = true
            gameState.showEncouragementText('特效已锁定', 1)
        }
    }
  }

  function toggleAI() {
    if (engine) {
      // 多人对战禁用 AI (仅在配置开启时)
      if (multiplayerInstance && multiplayerInstance.isInRoom.value && MULTIPLAYER_CONFIG.AUTO_DISABLE_AI_IN_ROOM) {
        // 如果 AI 当前是开启的，允许关闭它
        if (engine.isAutoPlay) {
          engine.toggleAutoPlay()
          isAIEnabled.value = engine.isAutoPlay
          gameState.showEncouragementText('AI 托管关闭', 1)
        } else {
          // 如果 AI 是关闭的，且试图开启，则阻止
          gameState.showEncouragementText('多人对战禁用 AI', 2)
        }
        return
      }

      engine.toggleAutoPlay()
      isAIEnabled.value = engine.isAutoPlay
      gameState.showEncouragementText(engine.isAutoPlay ? 'AI 托管开启' : 'AI 托管关闭', 1)
    }
  }

  /**
   * 测试垃圾行（开发用）
   */
  function testGarbage(lines = 5) {
    if (!MULTIPLAYER_CONFIG.ENABLE_DEBUG_GARBAGE_KEYS) return
    
    if (engine && engine.isPlaying) {
      const randomHole = Math.floor(Math.random() * 10)
      engine.receiveGarbage(lines, randomHole, 'Test')
      gameState.showEncouragementText(`接收${lines}行垃圾`, 2)
    }
  }

  /**
   * 测试攻击（开发用）
   */
  function testAttack(lines = 4) {
    if (!MULTIPLAYER_CONFIG.ENABLE_DEBUG_GARBAGE_KEYS) return
    
    // 允许在联机模式下使用（只要游戏正在进行）
    if (engine && engine.isPlaying) {
      engine.debugAttack(lines)
      gameState.showEncouragementText(`产生${lines}行攻击`, 2)
    }
  }

  /**
   * 获取当前主题的绘制策略函数
   * 供 NextQueue 等外部组件使用，保持主题一致性
   */
  function getDrawStrategy() {
    if (engine && engine.renderer) {
      return engine.renderer.getDrawStrategy()
    }
    return null
  }

  // 暴露给组件
  return {
    // 状态
    score: gameState.score,
    level: gameState.level,
    lines: gameState.lines,
    isPaused: gameState.isPaused,
    pauseCountdown: gameState.pauseCountdown,
    isGameOver: gameState.isGameOver,
    startBtnText: gameState.startBtnText,
    showModal: leaderboardState.showModal,
    modalTitle: leaderboardState.modalTitle,
    finalScore: leaderboardState.finalScore,
    showForm: leaderboardState.showForm,
    showSubmitBtn: leaderboardState.showSubmitBtn,
    showRestartBtn: leaderboardState.showRestartBtn,
    isSubmitting: leaderboardState.isSubmitting,
    submitBtnText: leaderboardState.submitBtnText,
    playerName: leaderboardState.playerName,
    playerMsg: leaderboardState.playerMsg,
    leaderboard: leaderboardState.leaderboard,
    showLeaderboard: leaderboardState.showLeaderboard,
    currentThemeName: gameState.currentThemeName,
    showEncouragement: gameState.showEncouragement,
    encouragementText: gameState.encouragementText,
    encouragementLevel: gameState.encouragementLevel,
    pauseCountdown: gameState.pauseCountdown,
    inputType,
    isAIEnabled,
    previewQueue,
    bagEndIndex,

    // 垃圾行状态（双槽位）
    outgoingQueue,
    incomingQueue,
    outgoingColor,
    combo: gameState.combo,  // 使用 gameState 的 combo（统一管理）
    b2bLevel,
    b2bCharge,
    lastAttackAmount,
    attackTrigger,

    // 方法
    handleStartBtn,
    handleRestart,
    resetGame,
    toggleLeaderboard: leaderboardState.toggleLeaderboard,
    handleCancelSave: leaderboardState.handleCancelSave,
    handleSubmit: leaderboardState.handleSubmit,
    startMobileAction: touchControls.startMobileAction,
    stopMobileAction: touchControls.stopMobileAction,
    toggleThemeLock,
    cycleTheme,
    getDrawStrategy,
    toggleAI,
    getComboColor: (c) => {
        const colors = ['#fff', '#fff', '#4ec9b0', '#ce9178', '#dcdcaa', '#569cd6', '#c586c0']
        return colors[Math.min(c, colors.length - 1)]
    }
  }
}
