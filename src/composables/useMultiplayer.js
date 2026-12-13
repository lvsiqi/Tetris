/**
 * 多人游戏 Composable
 *
 * 负责：
 * 1. WebSocket连接管理
 * 2. 房间管理（创建、加入、离开）
 * 3. 游戏引擎与WebSocket的集成
 * 4. 攻击数据的发送与接收
 * 5. 游戏状态同步
 * 6. 页面可见性变化处理（iOS Safari 后台问题修复）
 */

import { ref, computed, onMounted, onUnmounted } from 'vue'
import { WebSocketClient } from '../api/WebSocketClient'
import { MULTIPLAYER_CONFIG, THEME_THRESHOLDS } from '../game/config/gameConfig'
import { getPresetById, VISUAL_CONFIG } from '../game/config/garbageConfig'

export function useMultiplayer() {
  // 🔑 优化：提取重复的引擎重置逻辑
  /**
   * 重置游戏引擎到初始状态
   * @param {Object} engine - 游戏引擎实例
   */
  const resetGameEngine = (engine) => {
    if (!engine) return
    
    // 停止动画循环
    if (engine.animationId) {
      cancelAnimationFrame(engine.animationId)
      engine.animationId = null
    }

    // 重置到初始状态
    engine.resetBoard()
    engine.state = 'READY'
    engine.currentPiece = null
    engine.nextPiece = null
    engine.garbageSystem.reset()

    // 清除粒子系统（如果存在）
    if (engine.particleSystem) {
      engine.particleSystem.particles = []
      engine.particleSystem.lockEffects = []
    }

    // 触发垃圾行状态更新回调，清空 UI 显示
    if (engine.callbacks.onGarbageUpdate) {
      engine.callbacks.onGarbageUpdate({
        outgoingQueue: [],
        incomingQueue: [],
        combo: 0,
        b2bLevel: 0,
        b2bCharge: 0
      })
    }

    // 触发渲染更新
    if (engine.renderer) {
      engine.renderer.render(engine, engine.particleSystem)
      engine.renderer.drawNextPiece(null)
      engine.renderer.drawHoldPiece(null)
    }
  }

  // WebSocket客户端实例
  const wsClient = ref(null)

  // 连接状态
  const isConnected = ref(false)
  const connecting = ref(false)
  const errorMessage = ref('')

  // 房间列表
  const roomList = ref([])

  // 玩家昵称（服务器分配）
  const assignedPlayerName = ref('')

  // 当前房间信息
  const currentRoom = ref(null)

  // 游戏引擎引用
  const gameEngine = ref(null)

  // 游戏结果
  const gameResult = ref(null) // 'win' | 'lose' | null

  // 准备状态
  const isReady = ref(false)
  const opponentReady = ref(false)

  // 游戏进行状态
  const isGamePlaying = ref(false)

  // 房间配置（难度预设）
  const roomPreset = ref('standard') // 默认标准模式

  // 对手棋盘快照
  const opponentBoardSnapshot = ref(null)

  // 房间最大分差阈值
  const roomMaxScoreGap = ref(0)

  // 接收攻击触发器（用于特效）
  const lastIncomingAmount = ref(0)
  const lastIncomingColor = ref('#ff4444')  // 动态颜色
  const incomingAttackTrigger = ref(0)

  /**
   * 根据攻击量计算接收攻击颜色
   */
  const getIncomingColor = (amount) => {
    const configs = VISUAL_CONFIG.INCOMING_COLORS
    let activeConfig = configs[0]
    for (const config of configs) {
      if (amount >= config.threshold) {
        activeConfig = config
      } else {
        break
      }
    }
    return activeConfig.color
  }

  // 原始回调备份，用于解绑时恢复
  const originalCallbacks = {
    onAttack: null,
    onPieceLock: null,
    gameOver: null
  }

  // 页面可见性变化处理（iOS Safari 后台问题修复）
  let lastHiddenTime = 0
  let currentServerUrl = null
  let gameStartTimer = null

  const clearGameStartTimer = () => {
    if (gameStartTimer) {
      clearTimeout(gameStartTimer)
      gameStartTimer = null
    }
  }

  // 定时器统一管理器
  const timerManager = {
    _timers: new Map(),

    /**
     * 启动定时器
     * @param {string} name - 定时器名称
     * @param {Function} fn - 回调函数
     * @param {number} interval - 间隔时间(ms)
     * @param {boolean} isInterval - true=setInterval, false=setTimeout
     */
    start(name, fn, interval, isInterval = true) {
      this.stop(name)
      const id = isInterval ? setInterval(fn, interval) : setTimeout(() => {
        this._timers.delete(name)
        fn()
      }, interval)
      this._timers.set(name, { id, isInterval })
    },

    /**
     * 停止指定定时器
     */
    stop(name) {
      const timer = this._timers.get(name)
      if (timer) {
        timer.isInterval ? clearInterval(timer.id) : clearTimeout(timer.id)
        this._timers.delete(name)
      }
    },

    /**
     * 停止所有定时器
     */
    stopAll() {
      this._timers.forEach((timer) => {
        timer.isInterval ? clearInterval(timer.id) : clearTimeout(timer.id)
      })
      this._timers.clear()
    },

    /**
     * 检查定时器是否在运行
     */
    isRunning(name) {
      return this._timers.has(name)
    }
  }

  const SNAPSHOT_INTERVAL = MULTIPLAYER_CONFIG.BOARD_SNAPSHOT_THROTTLE
  const SCORE_GAP_CHECK_INTERVAL = MULTIPLAYER_CONFIG.SCORE_GAP_CHECK_INTERVAL

  /**
   * 启动分差检测定时器
   */
  const startScoreGapChecker = () => {
    const maxGap = roomMaxScoreGap.value
    if (!maxGap || maxGap <= 0) return

    timerManager.start('scoreGap', () => {
      if (!isGamePlaying.value || !gameEngine.value || !opponentBoardSnapshot.value) return

      const myScore = gameEngine.value.scoring?.score || 0
      const opponentScore = opponentBoardSnapshot.value.score || 0

      if (myScore - opponentScore <= -maxGap) {
        console.log('[Multiplayer] Auto surrendering due to score gap')
        timerManager.stop('scoreGap')
        if (wsClient.value && isConnected.value) wsClient.value.sendSurrender()
      }
    }, SCORE_GAP_CHECK_INTERVAL)
  }

  const stopScoreGapChecker = () => {
    timerManager.stop('scoreGap')
  }

  const startSnapshotTimer = () => {
    timerManager.start('snapshot', () => {
      if (!gameEngine.value || !wsClient.value || !isConnected.value ||
          !currentRoom.value || gameEngine.value.state !== 'PLAYING') return

      const snapshot = {
        matrix: gameEngine.value.arena.exportMatrix(),
        currentPiece: gameEngine.value.currentPiece ? {
          shape: gameEngine.value.currentPiece.matrix,
          x: gameEngine.value.currentPiece.x,
          y: gameEngine.value.currentPiece.y,
          type: gameEngine.value.currentPiece.type
        } : null,
        ghostY: gameEngine.value.ghostY,
        holdPiece: gameEngine.value.holdPiece ? {
          shape: gameEngine.value.holdPiece.matrix,
          type: gameEngine.value.holdPiece.type
        } : null,
        score: gameEngine.value.scoring.score,
        lines: gameEngine.value.scoring.lines,
        level: gameEngine.value.scoring.level,
        combo: gameEngine.value.scoring.combo,
        incomingGarbage: gameEngine.value.garbageSystem.getPendingAmount() || 0,
        outgoingGarbage: gameEngine.value.garbageSystem.outgoingQueue.reduce((sum, a) => sum + a.amount, 0) || 0,
        incomingQueue: gameEngine.value.garbageSystem.incomingQueue.map(g => ({
          amount: g.amount,
          status: g.status
        })),
        outgoingQueue: gameEngine.value.garbageSystem.outgoingQueue.map(g => ({
          amount: g.amount
        }))
      }

      wsClient.value.sendBoardSnapshot(snapshot)
    }, SNAPSHOT_INTERVAL)
  }

  const stopSnapshotTimer = () => {
    timerManager.stop('snapshot')
  }

  // 外部回调
  const callbacks = {
    onGameStarting: null,    // 游戏即将开始的回调（用于关闭UI等）
    onGamePauseSync: null,   // 游戏暂停同步的回调
    onExecuteGameStart: null // 核心启动逻辑回调（由 useGameLogic 实现）
  }

  /**
   * 连接到服务器
   */
  const connect = (serverUrl) => {
    // 保存服务器 URL，用于页面恢复时重连
    currentServerUrl = serverUrl

    if (wsClient.value) {
      wsClient.value.disconnect()
    }

    connecting.value = true
    errorMessage.value = ''

    wsClient.value = new WebSocketClient(serverUrl)

    // 注册事件回调
    registerEventHandlers()

    // 建立连接
    wsClient.value.connect()
  }

  /**
   * 注册 WebSocket 事件处理器
   */
  const registerEventHandlers = () => {
    if (!wsClient.value) return

    wsClient.value.on('Open', (data) => {
      isConnected.value = true
      connecting.value = false
      if (data && data.playerName) {
        assignedPlayerName.value = data.playerName
      }
      console.log('[Multiplayer] Connected to server as:', assignedPlayerName.value)
      // 连接成功后自动刷新房间列表
      refreshRoomList()
    })

    wsClient.value.on('Close', () => {
      isConnected.value = false
      connecting.value = false
      clearGameStartTimer()

      // 非主动断开：清掉房间/对局状态，避免停在“仍在房间”的假状态
      if (currentRoom.value) {
        timerManager.stopAll()
        isGamePlaying.value = false
        gameResult.value = null
        isReady.value = false
        opponentReady.value = false
        opponentBoardSnapshot.value = null
        currentRoom.value = null
        errorMessage.value = '连接已断开，请重新连接'
        resetGameEngine(gameEngine.value)
      }
      console.log('[Multiplayer] Disconnected from server')
    })

    wsClient.value.on('Error', (error) => {
      errorMessage.value = error.message || '连接失败'
      connecting.value = false
      console.error('[Multiplayer] Error:', error)
    })

    // 房间创建成功
    wsClient.value.on('RoomCreated', (data) => {
      console.log('[Multiplayer] Room created:', data)
      gameResult.value = null // 重置结果
      // 使用服务端返回的分差阈值（确保与服务端同步）
      if (data.maxScoreGap !== undefined) {
        roomMaxScoreGap.value = data.maxScoreGap
      }
      // 使用服务端返回的难度预设
      if (data.preset) {
        roomPreset.value = data.preset
        console.log('[Multiplayer] Room preset set to:', data.preset)
      }
      currentRoom.value = {
        roomId: data.roomId,
        roomName: data.roomName,
        playerName: data.playerName,
        isOwner: true,
        opponentName: null,
        maxScoreGap: roomMaxScoreGap.value,  // 存储房间分差阈值
        preset: data.preset || 'standard'     // 存储房间难度预设
      }
      isReady.value = true // 房主默认准备
      opponentReady.value = false
    })

    // 加入房间成功
    wsClient.value.on('RoomJoined', (data) => {
      console.log('[Multiplayer] Room joined:', data)
      gameResult.value = null // 重置结果
      // 使用服务端返回的难度预设
      if (data.preset) {
        roomPreset.value = data.preset
        console.log('[Multiplayer] Room preset set to:', data.preset)
      }
      currentRoom.value = {
        roomId: data.roomId,
        roomName: data.roomName || '房间',
        playerName: data.playerName,
        isOwner: false,
        opponentName: data.opponentName || null,
        maxScoreGap: data.maxScoreGap || 0,   // 存储房间分差阈值
        preset: data.preset || 'standard'      // 存储房间难度预设
      }
      // 使用房间配置的分差阈值（如果服务器返回了的话）
      if (data.maxScoreGap !== undefined) {
        roomMaxScoreGap.value = data.maxScoreGap
      }
      if (data.opponentReady !== undefined) {
        opponentReady.value = data.opponentReady
      }
    })

    // 房间列表
    wsClient.value.on('RoomList', (rooms) => {
      console.log('[Multiplayer] Room list updated:', rooms)
      roomList.value = rooms
    })

    // 玩家加入
    wsClient.value.on('PlayerJoined', (data) => {
      console.log('[Multiplayer] Player joined:', data)
      if (currentRoom.value) {
        currentRoom.value.opponentName = data.playerName
        opponentReady.value = false // 新玩家加入，重置对手准备状态
      }
    })

    // 玩家准备状态更新
    wsClient.value.on('PlayerReady', (data) => {
      console.log('[Multiplayer] Player ready state:', data)
      if (data.playerId === wsClient.value.playerId) {
        isReady.value = data.isReady
      } else {
        opponentReady.value = data.isReady
      }
    })

    // 玩家离开
    wsClient.value.on('PlayerLeft', (data) => {
      console.log('[Multiplayer] Player left:', data)

      if (currentRoom.value) {
        // 对手离开了（不管我是不是房主）
        currentRoom.value.opponentName = null
        opponentReady.value = false

        // 如果游戏正在进行/倒计时中，对手离开我方胜利
        if (isGamePlaying.value) {
          isGamePlaying.value = false
          clearGameStartTimer()
          stopSnapshotTimer()
          stopScoreGapChecker()

          if (gameEngine.value && !gameEngine.value.isGameOver) {
            gameResult.value = 'win'
            gameEngine.value._remoteGameOver = true
            gameEngine.value.gameOver()
            gameEngine.value._remoteGameOver = false
          }
        }
      }
    })

    // 房主变更（房主断开连接时，房主权限转移给剩余玩家）
    wsClient.value.on('OwnerChanged', (data) => {
      console.log('[Multiplayer] Owner changed:', data)

      if (currentRoom.value) {
        const amINewOwner = data.newOwnerId === wsClient.value.playerId

        if (amINewOwner) {
          // 🔑 修复：使用解构赋值确保 Vue 响应式更新
          currentRoom.value = { 
            ...currentRoom.value, 
            isOwner: true 
          }
          isReady.value = true // 新房主默认准备
          errorMessage.value = '你已成为新房主'
          console.log('[Multiplayer] I am the new owner')
        }
      }
    })

    // 游戏开始
    wsClient.value.on('GameStart', (data) => {
      console.log('[Multiplayer] Game starting:', data)
      gameResult.value = null // 重置结果
      isGamePlaying.value = true // 标记游戏开始
      const countdown = data.countdown || 3

      // 提取共享种子（确保双方方块序列一致）
      const sharedSeed = data.seed !== undefined ? data.seed : null
      if (sharedSeed !== null) {
        console.log('[Multiplayer] Received shared seed:', sharedSeed)
      }

      // 触发外部回调（关闭大厅UI等）
      if (callbacks.onGameStarting) {
        callbacks.onGameStarting(data)
      }

      // 3秒倒计时后开始游戏
      if (callbacks.onGamePauseSync) {
        callbacks.onGamePauseSync(false, countdown) // 复用暂停同步的回调来显示倒计时
      }

      clearGameStartTimer()
      gameStartTimer = setTimeout(() => {
        gameStartTimer = null
        if (!isGamePlaying.value || !currentRoom.value || !isConnected.value || !gameEngine.value) return
        if (gameEngine.value) {
          console.log('[Multiplayer] Game starting, roomPreset:', roomPreset.value)

          // 🎮 准备启动配置
          const startOptions = {}
          
          // 1. 难度预设
          if (roomPreset.value) {
            const preset = getPresetById(roomPreset.value)
            if (preset && preset.options) {
              startOptions.garbageOptions = preset.options
            }
          }

          // 2. 共享种子
          if (sharedSeed !== null) {
            startOptions.seed = sharedSeed
          }

          // 🚀 执行统一的启动逻辑（由 useGameLogic 实现）
          if (callbacks.onExecuteGameStart) {
            callbacks.onExecuteGameStart(startOptions)
          } else {
            // 降级方案：如果没绑定回调，则直接启动引擎
            gameEngine.value.start(startOptions)
          }

          if (callbacks.onGamePauseSync) {
            callbacks.onGamePauseSync(false, 0) // 隐藏倒计时
          }
          
          // 🔧 启动快照定时器
          startSnapshotTimer()
          // 🔧 启动分差检测定时器
          startScoreGapChecker()
        }
      }, countdown * 1000)
    })

    // 游戏结束
    wsClient.value.on('GameEnd', (data) => {
      console.log('[Multiplayer] Game ended:', data)
      // 已经离开房间 / 已处理过结算，忽略迟到的 GameEnd
      if (!currentRoom.value || !isGamePlaying.value) return

      isGamePlaying.value = false // 标记游戏结束
      clearGameStartTimer()

      // 🔧 停止快照定时器
      stopSnapshotTimer()
      // 🔧 停止分差检测定时器
      stopScoreGapChecker()

      const isWinner = data.winnerId === wsClient.value.playerId
      gameResult.value = isWinner ? 'win' : 'lose'

      // 显示游戏结果（本地可能已经先 topout 进入 GAMEOVER）
      if (gameEngine.value && !gameEngine.value.isGameOver) {
        // 标记为远程触发的结束，避免再次发送 game_end
        gameEngine.value._remoteGameOver = true
        gameEngine.value.gameOver()
        gameEngine.value._remoteGameOver = false
      }

      // 重置准备状态
      isReady.value = currentRoom.value?.isOwner || false
      opponentReady.value = !currentRoom.value?.isOwner || false

      errorMessage.value = isWinner ? '恭喜！你赢了！' : '遗憾！你输了！'

      // 触发外部回调（关闭大厅UI等）
      if (callbacks.onGameEnd) {
        callbacks.onGameEnd(data)
      }
    })

    // 游戏暂停/恢复
    wsClient.value.on('GamePause', (data) => {
      console.log('[Multiplayer] Game pause sync:', data)
      const e = gameEngine.value
      if (!e || e.isGameOver) return

      if (data.isPaused) {
        // 暂停时清理可能存在的恢复倒计时
        timerManager.stop('resume')

        // 立即暂停（即使本地已经是暂停态也同步 UI）
        if (e.isPlaying) {
          e._remotePause = true
          e.pause(true)
          e._remotePause = false
        }
        if (callbacks.onGamePauseSync) callbacks.onGamePauseSync(true)
      } else {
        // 恢复必须是“暂停中”才处理；双方都等待 3 秒
        if (!e.isPaused) return
        console.log('[Multiplayer] Resuming in 3 seconds...')
        if (callbacks.onGamePauseSync) callbacks.onGamePauseSync(false, 3)

        // 使用 timerManager 管理恢复倒计时
        timerManager.start('resume', () => {
          // 在倒计时结束时，检查连接状态和房间状态，防止意外恢复
          if (isConnected.value && currentRoom.value && gameEngine.value && gameEngine.value.state === 'PAUSED') {
            gameEngine.value._remotePause = true
            gameEngine.value.pause(false)
            gameEngine.value._remotePause = false
            if (callbacks.onGamePauseSync) callbacks.onGamePauseSync(false, 0)
          }
        }, 3000, false)
      }
    })

    // 接收攻击
    wsClient.value.on('AttackReceived', (data) => {
      // 高频消息不打印日志，避免性能问题
      if (gameEngine.value && gameEngine.value.isPlaying) {
        // 注意：WebSocketClient 发送的数据结构中，attack 是嵌套在 data 里的
        const attack = data.attack || data
        const sent = Math.max(0, Math.floor(Number(attack.sent) || 0))
        if (sent <= 0) return

        // 优先使用 structure (如果存在)，否则回退到 holeColumn
        // structure 包含了坦克释放时的多段攻击详情
        const targetHole = attack.structure || attack.holeColumn

        // NEW: 调用新的 receiveAttack 方法（支持双槽位）
        gameEngine.value.receiveGarbage(
          sent,
          targetHole,
          data.fromPlayerName || data.fromPlayer
        )

        // 触发接收攻击特效
        lastIncomingAmount.value = sent
        lastIncomingColor.value = getIncomingColor(sent)
        incomingAttackTrigger.value++
      }
    })

    // NEW: 处理攻击确认（ACK）
    wsClient.value.on('AttackAck', (attackData) => {
      // 攻击已确认发送
      // 注意：在坦克机制下，GarbageSystem 在发送时已经清空了队列
      // 这里的 ACK 主要用于统计或调试，或者在未来支持“重发”机制
      console.log('[Multiplayer] Attack acknowledged by server:', attackData.id)
      
      if (gameEngine.value && gameEngine.value.garbageSystem) {
        // 如果未来需要根据 ACK 状态做 UI 反馈，可以在这里处理
      }
    })

    // 对手状态更新
    wsClient.value.on('PlayerState', (data) => {
      // 高频消息不打印日志
      // 可以在这里更新对手的游戏状态显示
      // 例如显示对手的分数、等级等
    })

    // NEW: 接收对手棋盘快照
    wsClient.value.on('BoardSnapshot', (data) => {
      // 只接收对手的快照，不接收自己的
      if (data.playerId !== wsClient.value.playerId) {
        opponentBoardSnapshot.value = data.snapshot
      }
    })
  }

  /**
   * 断开连接
   */
  const disconnect = () => {
    clearGameStartTimer()
    // 停止所有定时器
    timerManager.stopAll()

    if (wsClient.value) {
      wsClient.value.disconnect()
      wsClient.value = null
    }
    isConnected.value = false
    connecting.value = false
    assignedPlayerName.value = ''
    currentRoom.value = null
    roomList.value = []
    isGamePlaying.value = false
    gameResult.value = null
    isReady.value = false
    opponentReady.value = false
    opponentBoardSnapshot.value = null
    resetGameEngine(gameEngine.value)
  }

  /**
   * 创建房间
   */
  const createRoom = ({ roomName, playerName, preset = 'standard', maxScoreGap = 0 }) => {
    if (!wsClient.value || !isConnected.value) {
      errorMessage.value = '未连接到服务器'
      return
    }
    if (currentRoom.value) {
      errorMessage.value = '请先离开当前房间'
      return
    }

    // 保存房间难度预设
    roomPreset.value = preset
    // 保存房间分差阈值
    roomMaxScoreGap.value = maxScoreGap

    wsClient.value.createRoom(roomName, playerName, preset, maxScoreGap)
  }

  /**
   * 加入房间
   */
  const joinRoom = ({ roomId, playerName }) => {
    if (!wsClient.value || !isConnected.value) {
      errorMessage.value = '未连接到服务器'
      return
    }
    if (currentRoom.value) {
      errorMessage.value = '请先离开当前房间'
      return
    }

    wsClient.value.joinRoom(roomId, playerName)
  }

  /**
   * 离开房间
   */
  const leaveRoom = () => {
    clearGameStartTimer()
    timerManager.stopAll()

    // 即使已经断线，也要把本地房间状态清掉
    if (wsClient.value && isConnected.value) {
      wsClient.value.leaveRoom()
    }

    currentRoom.value = null
    isReady.value = false
    opponentReady.value = false
    isGamePlaying.value = false
    gameResult.value = null
    opponentBoardSnapshot.value = null
    errorMessage.value = ''
    roomMaxScoreGap.value = MULTIPLAYER_CONFIG.MAX_SCORE_GAP

    resetGameEngine(gameEngine.value)
    console.log('[Multiplayer] Left room, game reset to initial state')
  }

  /**
   * 刷新房间列表
   */
  const refreshRoomList = () => {
    if (!wsClient.value || !isConnected.value) {
      return
    }

    wsClient.value.getRoomList()
  }

  /**
   * 切换准备状态
   */
  const toggleReady = () => {
    if (!wsClient.value || !isConnected.value || !currentRoom.value) return
    // 切换准备状态时，清除上局结果
    errorMessage.value = ''
    wsClient.value.sendPlayerReady(!isReady.value)
  }

  /**
   * 开始游戏（仅房主）
   */
  const startGame = () => {
    if (!wsClient.value || !isConnected.value || !currentRoom.value) {
      return
    }

    if (!currentRoom.value.isOwner) {
      errorMessage.value = '只有房主可以开始游戏'
      return
    }

    if (!currentRoom.value.opponentName) {
      errorMessage.value = '等待对手加入'
      return
    }

    if (!opponentReady.value) {
      errorMessage.value = '对手尚未准备'
      return
    }

    // 开始游戏时，清除上局结果
    errorMessage.value = ''
    wsClient.value.sendGameStart()
  }

  /**
   * 绑定游戏引擎
   * 将游戏引擎的攻击事件连接到WebSocket
   */
  const bindGameEngine = (engine) => {
    if (!engine) return
    gameEngine.value = engine

    // 备份原始回调
    originalCallbacks.onAttack = engine.callbacks.onAttack
    originalCallbacks.onPieceLock = engine.callbacks.onPieceLock
    originalCallbacks.gameOver = engine.gameOver

    // 包装攻击事件
    // 优化：移除旧的节流逻辑，完全依赖 GarbageSystem 的坦克机制
    engine.callbacks.onAttack = (attack) => {
      if (originalCallbacks.onAttack) originalCallbacks.onAttack(attack)
      
      // 视觉攻击不发送到网络
      if (attack.isVisualOnly) return

      // 🔑 关键修改：仅当坦克释放时才发送网络攻击
      // 普通的攻击产生事件仅用于本地视觉反馈
      if (!attack.isTankRelease) return
      
      if (wsClient.value && isConnected.value && currentRoom.value) {
        // 直接发送攻击包（GarbageSystem 已经合并好了）
        wsClient.value.sendAttack(attack)
      }
    }

    // 监听游戏结束
    const originalGameOver = engine.gameOver.bind(engine)
    engine.gameOver = (isWin = false) => {
      // 如果已经是结束状态，不再处理
      if (engine.state === 'GAMEOVER') return

      // 先调用原始的gameOver，传递 isWin 参数
      originalGameOver(isWin)

      // 发送游戏结束信号（仅当不是由远程消息触发时）
      if (!engine._remoteGameOver && wsClient.value && isConnected.value && currentRoom.value) {
        wsClient.value.sendGameEnd(engine.scoring.score, engine.scoring.lines)
      }
    }
  }

  /**
   * 解绑游戏引擎
   */
  const unbindGameEngine = () => {
    // 🔧 停止快照定时器
    stopSnapshotTimer()

    if (gameEngine.value) {
      // 恢复原始回调
      if (originalCallbacks.onAttack !== undefined) {
        gameEngine.value.callbacks.onAttack = originalCallbacks.onAttack
      }
      if (originalCallbacks.gameOver) {
        gameEngine.value.gameOver = originalCallbacks.gameOver
      }

      gameEngine.value = null
    }
  }

  /**
   * 处理页面可见性变化
   * iOS Safari 在后台时会暂停 JS 执行，导致心跳停止，服务器会认为断开连接
   */
  const handleVisibilityChange = () => {
    if (document.hidden) {
      // 页面隐藏，记录时间
      lastHiddenTime = Date.now()
      console.log('[Multiplayer] Page hidden, recording time')
    } else {
      // 页面恢复可见
      const hiddenDuration = Date.now() - lastHiddenTime
      console.log(`[Multiplayer] Page visible, was hidden for ${hiddenDuration}ms`)

      // 如果隐藏时间超过心跳间隔（10秒），需要检查连接状态
      if (hiddenDuration > 10000 && wsClient.value) {
        console.log('[Multiplayer] Hidden duration > heartbeat interval, checking connection...')

        // 检查 WebSocket 实际连接状态
        const wsState = wsClient.value.ws?.readyState

        if (wsState !== WebSocket.OPEN) {
          // 连接已断开，需要重新连接
          console.log('[Multiplayer] Connection lost while in background, reconnecting...')

          // 重置本地状态
          handleConnectionLost()

          // 尝试重新连接
          if (currentServerUrl) {
            setTimeout(() => {
              connect(currentServerUrl)
            }, 500)
          }
        } else {
          // 连接看起来正常，发送一个 ping 确认，并刷新房间状态
          console.log('[Multiplayer] Connection seems OK, sending ping and refreshing state...')
          wsClient.value.send('ping')

          // 延迟一点检查，如果 ping 失败会触发断开
          setTimeout(() => {
            if (isConnected.value) {
              // 刷新房间列表
              refreshRoomList()

              // 如果在房间中，请求房间状态刷新
              if (currentRoom.value) {
                // 发送一个空的状态同步，让服务器知道我们还在
                if (gameEngine.value && isGamePlaying.value) {
                  wsClient.value.sendGameState({
                    score: gameEngine.value.scoring?.score || 0,
                    lines: gameEngine.value.scoring?.lines || 0,
                    level: gameEngine.value.scoring?.level || 1,
                    combo: 0,
                    b2bLevel: 0,
                    pendingGarbage: 0
                  })
                }
              }
            }
          }, 1000)
        }
      }
    }
  }

  /**
   * 处理连接丢失（后台超时导致）
   */
  const handleConnectionLost = () => {
    console.log('[Multiplayer] Handling connection lost...')

    // 停止所有定时器
    timerManager.stopAll()

    // 重置连接状态
    isConnected.value = false

    // 如果在游戏中，标记游戏结束
    if (isGamePlaying.value && gameEngine.value) {
      isGamePlaying.value = false
      // 不设置胜负结果，因为是断线
      errorMessage.value = '连接已断开，请重新加入房间'

      // 重置游戏引擎
      resetGameEngine(gameEngine.value)
    }

    // 清空房间状态
    currentRoom.value = null
    isReady.value = false
    opponentReady.value = false
    opponentBoardSnapshot.value = null
  }

  // 组件挂载时添加事件监听
  onMounted(() => {
    document.addEventListener('visibilitychange', handleVisibilityChange)
    console.log('[Multiplayer] Visibility change listener added')
  })

  // 组件卸载时清理
  onUnmounted(() => {
    // 移除可见性变化监听
    document.removeEventListener('visibilitychange', handleVisibilityChange)

    // 停止所有定时器
    timerManager.stopAll()

    disconnect()
    unbindGameEngine()
  })

  /**
   * 发送暂停信号
   */
  const sendPause = (isPaused) => {
    if (wsClient.value && isConnected.value && currentRoom.value) {
      wsClient.value.sendPause(isPaused)
    }
  }

  /**
   * 认输
   */
  const surrender = () => {
    if (wsClient.value && isConnected.value && currentRoom.value) {
      wsClient.value.sendSurrender()
    }
  }

  /**
   * 发送攻击信号
   */
  const sendAttack = (attack) => {
    if (wsClient.value && isConnected.value && currentRoom.value) {
      wsClient.value.sendAttack(attack)
    }
  }

  /**
   * 设置游戏开始回调
   */
  const setOnGameStarting = (callback) => {
    callbacks.onGameStarting = callback
  }

  /**
   * 设置核心启动逻辑回调
   */
  const setOnExecuteGameStart = (callback) => {
    callbacks.onExecuteGameStart = callback
  }

  /**
   * 设置暂停同步回调
   */
  const setOnGamePauseSync = (callback) => {
    callbacks.onGamePauseSync = callback
  }

  return {
    // --- 状态 (State) ---
    isConnected,
    connecting,
    errorMessage,
    roomList,
    currentRoom,
    gameResult,
    isReady,
    opponentReady,
    isGamePlaying,
    roomPreset,
    opponentBoardSnapshot,
    assignedPlayerName,

    // --- 接收攻击触发器 (用于特效) ---
    lastIncomingAmount,
    lastIncomingColor,
    incomingAttackTrigger,

    // --- 计算属性 (Computed) ---
    isInRoom: computed(() => currentRoom.value !== null),
    playerName: computed(() => assignedPlayerName.value || '未连接'),
    canStartGame: computed(() => {
      return currentRoom.value?.isOwner && currentRoom.value?.opponentName && opponentReady.value
    }),

    // --- 核心动作 (Actions) ---
    connect,
    disconnect,
    createRoom,
    joinRoom,
    leaveRoom,
    refreshRoomList,
    toggleReady,
    startGame,
    sendPause,
    surrender,
    sendAttack,
    
    // --- 引擎绑定 (Engine Bridge) ---
    bindGameEngine,
    unbindGameEngine,

    // --- 回调设置 (Callback Setters) ---
    setOnGameStarting,
    setOnExecuteGameStart,
    setOnGamePauseSync,
    setOnGameEnd: (cb) => { callbacks.onGameEnd = cb }
  }
}
