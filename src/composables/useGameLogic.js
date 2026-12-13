import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { TetrisEngine } from '../game/core/TetrisEngine'
import { InputManager } from '../game/core/InputManager'
import { initUser } from '../api/userScore'
import { initSprintUser } from '../api/user40LineScore'
import { useGameState } from './useGameState'
import { useLeaderboard } from './useLeaderboard'
import { useTouchControls } from './useTouchControls'
import { THEME_THRESHOLDS, MULTIPLAYER_CONFIG } from '../game/config/gameConfig'
import { GAME_STATES, GAME_MODES } from '../game/config/constants'
import { getPresetById } from '../game/config/garbageConfig'

export function useGameLogic(gameCanvas, nextCanvas, holdCanvas, multiplayerInstance = null) {
  let engine = null
  let pendingSoundVolume = 0.8
  let pendingSoundMuted = false
  let sprintCountdownTimer = null
  let pauseResumeTimer = null
  const trainingDrill = ref(null)
  const trainingResult = ref(null)
  const trainingSpinCount = ref(0)
  const clearSprintCountdown = () => {
    if (sprintCountdownTimer) {
      clearInterval(sprintCountdownTimer)
      sprintCountdownTimer = null
    }
  }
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
  const lastTankSendAmount = ref(0)
  const tankSendTrigger = ref(0)

  // 1. 游戏状态管理
  const gameState = useGameState()

  const clearPauseResumeTimer = () => {
    if (pauseResumeTimer) {
      clearInterval(pauseResumeTimer)
      pauseResumeTimer = null
    }
  }

  /**
   * 多人暂停恢复 / 开局倒计时。倒计时期间引擎保持 PAUSED/READY，
   * 结束后由调用方决定何时真正 resume。
   */
  const beginPauseCountdown = (seconds, onComplete = null) => {
    clearPauseResumeTimer()
    const total = Math.max(0, Math.floor(Number(seconds) || 0))
    gameState.pauseCountdown.value = total
    if (total <= 0) {
      onComplete?.()
      return
    }

    let remaining = total
    pauseResumeTimer = setInterval(() => {
      remaining--
      gameState.pauseCountdown.value = Math.max(0, remaining)
      if (remaining <= 0) {
        clearPauseResumeTimer()
        onComplete?.()
      }
    }, 1000)
  }

  // 主题偏好持久化：themeBaseline 是历史最高分，用于判断已解锁主题
  const themeBaseline = ref(0)
  const preferredTheme = ref(null)
  const themeUnlockScore = computed(() =>
    Math.max(gameState.score.value, themeBaseline.value)
  )
  const themeThreshold = (name) => {
    const entry = THEME_THRESHOLDS.find((t) => t.theme === name)
    return entry ? entry.score : Infinity
  }
  const hasPreferredTheme = computed(
    () => !!preferredTheme.value && preferredTheme.value !== 'classic'
  )
  
  // 2. 排行榜与模态框管理
  const leaderboardState = useLeaderboard()

  // 3. 触摸控制管理
  const touchControls = useTouchControls(inputManager)

  // --- 辅助方法 ---
  
  /**
   * 启动输入循环
   */
  const startInputLoop = () => {
    if (inputManager.value) inputManager.value.startLoop()
  }

  /**
   * 停止输入循环
   */
  const stopInputLoop = () => {
    if (inputManager.value) inputManager.value.stopLoop()
  }

  /**
   * 格式化游戏事件文字
   */
  const formatEventText = (event) => {
    let text = ''
    let level = 2

    // 行数名称映射
    const lineNames = { 1: 'SINGLE', 2: 'DOUBLE', 3: 'TRIPLE' }

    if (event.includes('b2b')) {
      text += 'B2B '
      level = 4
    }

    if (event.includes('tetris')) {
      text += 'TETRIS!'
      level = Math.max(level, 3)
    } else if (event.includes('triple')) {
      text += 'TRIPLE!'
      level = Math.max(level, 2)
    } else if (event.includes('double')) {
      text += 'DOUBLE!'
      level = Math.max(level, 2)
    } else if (event.includes('perfect')) {
      text += 'PERFECT CLEAR!'
      level = 5
    } else if (event.includes('t-spin-mini')) {
      // 解析行数: t-spin-mini-0, t-spin-mini-1, t-spin-mini-2
      const match = event.match(/t-spin-mini-(\d)/)
      const lines = match ? parseInt(match[1]) : 0
      text += 'T-SPIN MINI'
      if (lines > 0 && lineNames[lines]) {
        text += ' ' + lineNames[lines]
      }
      text += '!'
      level = Math.max(level, 2)
    } else if (event.includes('t-spin')) {
      // 解析行数: t-spin-0, t-spin-1, t-spin-2, t-spin-3
      const match = event.match(/t-spin-(\d)/)
      const lines = match ? parseInt(match[1]) : 0
      text += 'T-SPIN'
      if (lines > 0 && lineNames[lines]) {
        text += ' ' + lineNames[lines]
      }
      text += '!'
      level = Math.max(level, 3)
    } else if (event.includes('-spin')) {
      // All-Spin: i-spin-2, s-spin-1 等
      const match = event.match(/([a-z])-spin-(\d)/)
      if (match) {
        const pieceName = match[1].toUpperCase()
        const lines = parseInt(match[2])
        text += pieceName + '-SPIN'
        if (lines > 0 && lineNames[lines]) {
          text += ' ' + lineNames[lines]
        }
        text += '!'
        level = Math.max(level, 3)
      }
    }

    return { text, level }
  }

  // 初始化
  onMounted(() => {
    initUser()
    initSprintUser()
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

    // 提取引擎回调逻辑，保持构造函数简洁
    const engineCallbacks = {
      onScore: (stats) => {
        // 训练模式只更新基础 HUD，不触发主题解锁 / 里程碑 / 排行榜逻辑
        if (gameState.gameMode.value === GAME_MODES.TRAINING) {
          // 训练分数不参与主题解锁，HUD 分数保持 0
          gameState.score.value = 0
          gameState.lines.value = stats.lines || 0
          gameState.level.value = stats.level || 1
          if (stats.timer !== undefined) gameState.gameTimer.value = stats.timer
          return
        }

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
        // 玩家手动选中的主题优先保留，不再被自动解锁覆盖
        const keepPreferredTheme =
            hasPreferredTheme.value &&
            gameState.currentThemeName.value === preferredTheme.value
        if (!isThemeLocked.value && !keepPreferredTheme) {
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

        // 处理特殊事件显示的文字（技术特效：T-Spin、Tetris等）
        if (stats.event) {
          const { text, level } = formatEventText(stats.event)
          if (text) gameState.showSkillText(text, level)
        }
      },
      onTimerUpdate: (timer) => {
        gameState.gameTimer.value = timer
      },
      onTrainingResult: (result) => {
        trainingResult.value = result
        if (result?.spinLabel) trainingSpinCount.value += 1
      },
      onGameOver: async (final) => {
        gameState.state.value = GAME_STATES.GAMEOVER

        if (gameState.gameMode.value === GAME_MODES.TRAINING) {
          gameState.showSkillText('训练结束 · 点击重置', 0)
          return
        }
        // 延迟显示结算弹窗，让玩家看清最后的场地状态
        setTimeout(async () => {
          await leaderboardState.handleGameOver(final, gameState.gameMode.value)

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
        stopInputLoop()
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
        // 1. 坦克释放事件：触发向对手小窗飞行的特效
        if (attack.isTankRelease) {
          lastTankSendAmount.value = attack.damage || attack.amount
          tankSendTrigger.value++

          if (!multiplayerInstance || !multiplayerInstance.isInRoom.value) {
             outgoingQueue.value = []
          }
          return
        }

        // 2. 攻击产生事件：触发本地产生攻击的特效（飞入坦克槽）
        lastAttackAmount.value = attack.damage
        attackTrigger.value++
      }
    }

    engine = new TetrisEngine(gameCanvas.value, nextCanvas.value, holdCanvas.value, engineCallbacks, {
      // NEW: 传递自定义垃圾行配置
      garbageOptions: garbageOptions,
      // 向后兼容：如果没有自定义配置，使用模式配置
      garbageMode: garbageOptions ? undefined : (multiplayerInstance ? 'multiplayer' : 'solo')
    })

    // 引擎创建后应用持久化的音量 / 静音设置
    engine.sound?.setVolume(pendingSoundVolume)
    engine.sound?.setEnabled(!pendingSoundMuted)

    // 失焦/切后台自动暂停，避免回来时已经掉块
    window.addEventListener('blur', pauseForFocus)
    document.addEventListener('visibilitychange', onVisibilityForPause)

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
        clearPauseResumeTimer()

        // 同步暂停状态
        gameState.isPaused.value = isPaused
        gameState.startBtnText.value = isPaused ? '继续游戏' : '暂停游戏'

        if (isPaused) {
          gameState.pauseCountdown.value = 0
          gameState.state.value = GAME_STATES.PAUSED
          return
        }

        if (countdown > 0) {
          // 远端恢复 / 联机开局倒计时：引擎先保持暂停，倒计时结束由 timer 恢复
          gameState.state.value = GAME_STATES.PAUSED
          beginPauseCountdown(countdown)
        } else {
          gameState.pauseCountdown.value = 0
          if (engine?.isPlaying) {
            gameState.state.value = GAME_STATES.PLAYING
          } else if (engine?.isPaused) {
            gameState.state.value = GAME_STATES.PAUSED
          }
        }
      })
    }

    // 监听暂停状态，自动控制输入循环
    watch(() => gameState.isPaused.value, (isPaused) => {
      if (!isPaused) {
        // 只有在游戏进行中才恢复输入循环
        if (engine && engine.isPlaying) {
          startInputLoop()
        }
      }
      // 暂停时不停止输入循环，以便手柄可以检测 Start 键恢复游戏
    })

    // 初始化输入管理器
    inputManager.value = new InputManager(engine, {
      onPause: () => {
        // 键盘 P / 手柄 Start 统一走暂停按钮逻辑，保留联机同步
        handleStartBtn()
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
    clearSprintCountdown()
    clearPauseResumeTimer()
    window.removeEventListener('blur', pauseForFocus)
    document.removeEventListener('visibilitychange', onVisibilityForPause)
    if (engine) {
      engine.destroy()
    }
    if (inputManager.value) inputManager.value.detach()

    // 解绑多人游戏
    if (multiplayerInstance) {
      multiplayerInstance.unbindGameEngine()
    }
  })

  function pauseForFocus() {
    if (!engine || engine.isGameOver) return
    // 多人对局不允许靠失焦暂停规避攻击
    if (multiplayerInstance?.isInRoom?.value) return
    if (gameState.pauseCountdown.value > 0) return
    if (gameState.state.value !== GAME_STATES.PLAYING || gameState.isPaused.value) return
    handleStartBtn()
  }

  function onVisibilityForPause() {
    if (document.hidden) pauseForFocus()
  }

  function handleStartBtn() {
    // 开局倒计时期间避免重复触发开始/暂停
    if (gameState.pauseCountdown.value > 0) return

    // 训练结束后重新开始当前题目，避免进入空训练局
    if (gameState.gameMode.value === GAME_MODES.TRAINING && trainingDrill.value && engine.isGameOver) {
      startTraining(trainingDrill.value)
      return
    }

    if (engine.isGameOver) {
      startGame()
      return
    }

    if (multiplayerInstance && multiplayerInstance.isInRoom.value && engine.isPaused) {
      // 联机恢复：本地也等待 3 秒，并通知对手同步倒计时
      multiplayerInstance.sendPause(false)
      gameState.isPaused.value = false
      gameState.state.value = GAME_STATES.PAUSED
      gameState.startBtnText.value = '暂停游戏'
      document.activeElement.blur()

      beginPauseCountdown(3, () => {
        if (!engine) return
        if (engine.state === GAME_STATES.PAUSED) engine.pause(false)
        gameState.isPaused.value = false
        gameState.state.value = engine.isPlaying ? GAME_STATES.PLAYING : GAME_STATES.PAUSED
        gameState.startBtnText.value = '暂停游戏'
        startInputLoop()
      })
      return
    }

    if (!engine.animationId && !engine.isPaused) {
      startGame()
    } else {
      clearPauseResumeTimer()
      gameState.pauseCountdown.value = 0
      gameState.isPaused.value = engine.pause()
      gameState.state.value = gameState.isPaused.value ? GAME_STATES.PAUSED : GAME_STATES.PLAYING
      gameState.startBtnText.value = gameState.isPaused.value ? '继续游戏' : '暂停游戏'
      document.activeElement.blur()
      
      // 多人对战同步暂停状态
      if (multiplayerInstance && multiplayerInstance.isInRoom.value && !engine._remotePause) {
        multiplayerInstance.sendPause(gameState.isPaused.value)
      }
    }
  }

  function prepareMultiplayerStart() {
    clearSprintCountdown()
    clearPauseResumeTimer()
    gameState.pauseCountdown.value = 0

    // 联机固定经典模式；立即清掉上一局 Sprint 的 HUD / 进度状态
    gameState.gameMode.value = GAME_MODES.CLASSIC
    gameState.resetGameState()
    gameState.state.value = GAME_STATES.READY
    outgoingQueue.value = []
    incomingQueue.value = []

    if (engine && engine.state === GAME_STATES.PLAYING) {
      engine.pause(true)
    }
  }

  function startGame(options = {}) {
    if (engine.sound) engine.sound.init()

    clearSprintCountdown()
    clearPauseResumeTimer()
    gameState.pauseCountdown.value = 0

    const inMultiplayerRoom = !!multiplayerInstance?.isInRoom?.value
    const resolvedMode = inMultiplayerRoom
      ? GAME_MODES.CLASSIC
      : (options.mode || gameState.gameMode.value)
    gameState.gameMode.value = resolvedMode

    // 准备启动配置
    const startOptions = {
      ...options,
      mode: resolvedMode
    }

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
    if (!startOptions.training) {
      trainingDrill.value = null
      trainingResult.value = null
      trainingSpinCount.value = 0
    }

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
    const preferred = preferredTheme.value
    const canUsePreferred =
      preferred &&
      preferred !== defaultTheme &&
      themeThreshold(preferred) <= themeBaseline.value
    const startTheme = canUsePreferred ? preferred : defaultTheme
    engine.setTheme(startTheme)
    gameState.currentThemeName.value = startTheme

    // 40行竞速模式：显示倒计时
    if (gameState.gameMode.value === 'SPRINT') {
      clearSprintCountdown()
      gameState.pauseCountdown.value = 3
      engine.sound?.countdown?.(3)
      sprintCountdownTimer = setInterval(() => {
        gameState.pauseCountdown.value--
        if (gameState.pauseCountdown.value <= 0) {
          clearSprintCountdown()
          // 倒计时结束，启动游戏
          engine.start(startOptions)
          engine.sound?.go?.()
          gameState.state.value = GAME_STATES.PLAYING
          document.activeElement.blur()

          // 确保输入循环运行
          startInputLoop()

          // 更新预览队列
          previewQueue.value = engine.getPreviewQueue()
          bagEndIndex.value = engine.getBagEndIndex()
        } else {
          engine.sound?.countdown?.(gameState.pauseCountdown.value)
        }
      }, 1000)
    } else {
      // 其他模式：直接启动
      engine.start(startOptions)
      gameState.state.value = GAME_STATES.PLAYING
      document.activeElement.blur()

      // 确保输入循环运行
      startInputLoop()

      // 更新预览队列
      previewQueue.value = engine.getPreviewQueue()
      bagEndIndex.value = engine.getBagEndIndex()
    }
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
    clearSprintCountdown()
    gameState.pauseCountdown.value = 0
    gameState.resetGameState()
    gameState.state.value = GAME_STATES.READY
    gameState.startBtnText.value = '开始游戏'

    // 确保输入循环运行（如果之前被暂停停止了）
    startInputLoop()
  }

  function handleRestart() {
    // 1. 关闭结算弹窗
    leaderboardState.showModal.value = false
    
    // 2. 多人模式下，点击重新开始仅重置状态，不直接开始游戏
    if (multiplayerInstance && multiplayerInstance.isInRoom.value) {
      resetGame()
      return
    }
    
    // 3. 单机模式直接开始新游戏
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
            .find(t => themeUnlockScore.value >= t.score)
            ?.theme || 'classic'
        
        if (gameState.currentThemeName.value !== targetTheme) {
            engine.setTheme(targetTheme)
            gameState.currentThemeName.value = targetTheme
        }
    }
    
    gameState.showSkillText(isThemeLocked.value ? '特效已锁定' : '特效已解锁', 0)
    return isThemeLocked.value
  }

  function cycleTheme(direction = 1) {
    if (!engine) return

    // 1. 获取当前分数已解锁的所有主题 (确保有序)
    const unlockedThemes = [...THEME_THRESHOLDS]
        .sort((a, b) => a.score - b.score)
        .filter(t => themeUnlockScore.value >= t.score)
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
            gameState.showSkillText('特效已锁定', 0)
        }
    }
  }

  function selectTheme(name) {
    if (!engine) return false
    const entry = THEME_THRESHOLDS.find((item) => item.theme === name)
    if (!entry || themeUnlockScore.value < entry.score) return false

    if (gameState.currentThemeName.value !== name) {
      engine.setTheme(name)
      gameState.currentThemeName.value = name
    }
    // 手动选择后锁定，避免自动解锁覆盖玩家偏好
    isThemeLocked.value = true
    return true
  }

  function startTraining(drill) {
    if (!engine || !drill) return
    gameState.gameMode.value = GAME_MODES.TRAINING
    trainingDrill.value = drill
    trainingResult.value = null
    trainingSpinCount.value = 0
    startGame({ training: drill })
  }

  function restartTraining() {
    if (trainingDrill.value) startTraining(trainingDrill.value)
  }

  function setSoundVolume(value) {
    pendingSoundVolume = Math.min(1, Math.max(0, Number(value) || 0))
    engine?.sound?.setVolume(pendingSoundVolume)
  }

  function setSoundMuted(muted) {
    pendingSoundMuted = !!muted
    engine?.sound?.setEnabled(!pendingSoundMuted)
  }

  function toggleAI() {
    if (engine) {
      // 多人对战禁用 AI (仅在配置开启时)
      if (multiplayerInstance && multiplayerInstance.isInRoom.value && MULTIPLAYER_CONFIG.AUTO_DISABLE_AI_IN_ROOM) {
        // 如果 AI 当前是开启的，允许关闭它
        if (engine.isAutoPlay) {
          engine.toggleAutoPlay()
          isAIEnabled.value = engine.isAutoPlay
          gameState.showSkillText('AI 托管关闭', 0)
        } else {
          // 如果 AI 是关闭的，且试图开启，则阻止
          gameState.showSkillText('多人对战禁用 AI', 2)
        }
        return
      }

      engine.toggleAutoPlay()
      isAIEnabled.value = engine.isAutoPlay
      gameState.showSkillText(engine.isAutoPlay ? 'AI 托管开启' : 'AI 托管关闭', 0)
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
      gameState.showSkillText(`接收${lines}行垃圾`, 2)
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
      gameState.showSkillText(`产生${lines}行攻击`, 2)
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
    finalLines: leaderboardState.finalLines,
    finalTimer: leaderboardState.finalTimer,
    finalStats: leaderboardState.finalStats,
    showForm: leaderboardState.showForm,
    showSubmitBtn: leaderboardState.showSubmitBtn,
    showRestartBtn: leaderboardState.showRestartBtn,
    isSubmitting: leaderboardState.isSubmitting,
    submitBtnText: leaderboardState.submitBtnText,
    playerName: leaderboardState.playerName,
    playerMsg: leaderboardState.playerMsg,
    leaderboard: leaderboardState.leaderboard,
    sprintLeaderboard: leaderboardState.sprintLeaderboard,
    showLeaderboard: leaderboardState.showLeaderboard,
    leaderboardTab: leaderboardState.leaderboardTab,
    currentThemeName: gameState.currentThemeName,
    // 技术特效状态
    showSkill: gameState.showSkill,
    skillText: gameState.skillText,
    skillLevel: gameState.skillLevel,
    // 里程碑成就状态
    showMilestone: gameState.showMilestone,
    milestoneText: gameState.milestoneText,
    milestoneLevel: gameState.milestoneLevel,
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
    lastTankSendAmount,
    tankSendTrigger,

    // 游戏模式
    gameMode: gameState.gameMode,
    gameTimer: gameState.gameTimer,
    gameState: gameState,

    // 主题偏好
    themeUnlockScore,
    isThemeLocked,
    setThemeBaseline: (value) => {
      themeBaseline.value = Number(value) || 0
    },
    setPreferredTheme: (name) => {
      preferredTheme.value = name || null
    },

    // 方法
    handleStartBtn,
    prepareMultiplayerStart,
    handleRestart,
    resetGame,
    toggleLeaderboard: leaderboardState.toggleLeaderboard,
    setLeaderboardTab: leaderboardState.setLeaderboardTab,
    handleCancelSave: leaderboardState.handleCancelSave,
    handleSubmit: leaderboardState.handleSubmit,
    startMobileAction: touchControls.startMobileAction,
    stopMobileAction: touchControls.stopMobileAction,
    toggleThemeLock,
    cycleTheme,
    selectTheme,
    getDrawStrategy,
    toggleAI,
    setSoundVolume,
    setSoundMuted,
    trainingDrill,
    trainingResult,
    trainingSpinCount,
    startTraining,
    restartTraining,
    showSkillText: gameState.showSkillText,
    getComboColor: (c) => {
        const colors = ['#fff', '#fff', '#4ec9b0', '#ce9178', '#dcdcaa', '#569cd6', '#c586c0']
        return colors[Math.min(c, colors.length - 1)]
    }
  }
}
