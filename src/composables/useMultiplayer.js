/**
 * 多人游戏 Composable
 *
 * 负责：
 * 1. WebSocket连接管理
 * 2. 房间管理（创建、加入、离开）
 * 3. 游戏引擎与WebSocket的集成
 * 4. 攻击数据的发送与接收
 * 5. 游戏状态同步
 */

import { ref, computed, onUnmounted } from 'vue'
import { WebSocketClient } from '../api/WebSocketClient'

export function useMultiplayer() {
  // WebSocket客户端实例
  const wsClient = ref(null)

  // 连接状态
  const isConnected = ref(false)
  const connecting = ref(false)
  const errorMessage = ref('')

  // 房间列表
  const roomList = ref([])

  // 当前房间信息
  const currentRoom = ref(null)

  // 游戏引擎引用
  const gameEngine = ref(null)

  // 游戏结果
  const gameResult = ref(null) // 'win' | 'lose' | null

  // 外部回调
  const callbacks = {
    onGameStarting: null,  // 游戏即将开始的回调（用于关闭UI等）
    onGamePauseSync: null  // 游戏暂停同步的回调
  }

  /**
   * 连接到服务器
   */
  const connect = (serverUrl) => {
    if (wsClient.value) {
      wsClient.value.disconnect()
    }

    connecting.value = true
    errorMessage.value = ''

    wsClient.value = new WebSocketClient(serverUrl)

    // 注册事件回调
    wsClient.value.on('Open', () => {
      isConnected.value = true
      connecting.value = false
      console.log('[Multiplayer] Connected to server')
      // 连接成功后自动刷新房间列表
      refreshRoomList()
    })

    wsClient.value.on('Close', () => {
      isConnected.value = false
      connecting.value = false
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
      currentRoom.value = {
        roomId: data.roomId,
        roomName: data.roomName,
        playerName: data.playerName,
        isOwner: true,
        opponentName: null
      }
    })

    // 加入房间成功
    wsClient.value.on('RoomJoined', (data) => {
      console.log('[Multiplayer] Room joined:', data)
      gameResult.value = null // 重置结果
      currentRoom.value = {
        roomId: data.roomId,
        roomName: data.roomName || '房间',
        playerName: data.playerName,
        isOwner: false,
        opponentName: data.opponentName || null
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
      }
    })

    // 玩家离开
    wsClient.value.on('PlayerLeft', (data) => {
      console.log('[Multiplayer] Player left:', data)
      
      if (currentRoom.value) {
        const wasOwner = currentRoom.value.isOwner
        
        if (!wasOwner) {
          // 如果我不是房主，且有人离开了，那一定是房主离开了（因为是2人房间）
          // 房主离开后，服务器会删除房间
          errorMessage.value = '房主已离开，房间已解散'
          currentRoom.value = null
          if (gameEngine.value && gameEngine.value.isPlaying) {
            gameEngine.value.pause()
          }
          console.log('[Multiplayer] Host left, room dissolved')
        } else {
          // 我是房主，对手离开了
          currentRoom.value.opponentName = null
          if (gameEngine.value && gameEngine.value.isPlaying) {
            console.log(`[Multiplayer] Opponent ${data.playerName} left`)
            gameEngine.value.pause()
          }
        }
      }
    })

    // 游戏开始
    wsClient.value.on('GameStart', (data) => {
      console.log('[Multiplayer] Game starting:', data)
      gameResult.value = null // 重置结果
      const countdown = data.countdown || 3

      // 触发外部回调（关闭大厅UI等）
      if (callbacks.onGameStarting) {
        callbacks.onGameStarting(data)
      }

      // 3秒倒计时后开始游戏
      setTimeout(() => {
        if (gameEngine.value) {
          gameEngine.value.start()
        }
      }, countdown * 1000)
    })

    // 游戏结束
    wsClient.value.on('GameEnd', (data) => {
      console.log('[Multiplayer] Game ended:', data)

      const isWinner = data.winnerId === wsClient.value.playerId
      gameResult.value = isWinner ? 'win' : 'lose'

      // 显示游戏结果
      if (gameEngine.value && gameEngine.value.state !== 'GAMEOVER') {
        // 标记为远程触发的结束，避免再次发送 game_end
        gameEngine.value._remoteGameOver = true
        gameEngine.value.gameOver()
        gameEngine.value._remoteGameOver = false
      }

      // 可以在这里显示结果弹窗
      // 使用 console.log 替代 alert 避免阻塞，建议后续使用自定义 UI 组件
      console.log(isWinner ? '游戏结束：你赢了！' : '游戏结束：你输了！')
      errorMessage.value = isWinner ? '恭喜！你赢了！' : '遗憾！你输了！'
    })

    // 游戏暂停/恢复
    wsClient.value.on('GamePause', (data) => {
      console.log('[Multiplayer] Game pause sync:', data)
      if (gameEngine.value && gameEngine.value.isPlaying) {
        // 标记为远程触发的暂停，避免循环发送
        gameEngine.value._remotePause = true
        const isPaused = gameEngine.value.pause(data.isPaused)
        gameEngine.value._remotePause = false
        
        // 触发外部回调（如果有的话，比如更新UI文字）
        if (callbacks.onGamePauseSync) {
          callbacks.onGamePauseSync(isPaused)
        }
      }
    })

    // 接收攻击
    wsClient.value.on('AttackReceived', (data) => {
      // 高频消息不打印日志，避免性能问题
      if (gameEngine.value && gameEngine.value.isPlaying) {
        // 注意：WebSocketClient 发送的数据结构中，attack 是嵌套在 data 里的
        const attack = data.attack || data
        // NEW: 调用新的 receiveAttack 方法（支持双槽位）
        gameEngine.value.receiveGarbage(
          attack.sent,
          attack.holeColumn,
          data.fromPlayerName || data.fromPlayer
        )
      }
    })

    // NEW: 处理攻击确认（ACK）
    wsClient.value.on('AttackAck', (attackData) => {
      // 攻击已确认发送，从 outgoing 队列中移除
      if (gameEngine.value && gameEngine.value.garbageSystem) {
        // attackData.attack 是原始攻击对象，包含 engine 生成的 timestamp
        const timestamp = attackData.attack?.timestamp
        if (timestamp) {
          gameEngine.value.garbageSystem.markAsSent([timestamp])
        }
      }
    })

    // 对手状态更新
    wsClient.value.on('PlayerState', (data) => {
      // 高频消息不打印日志
      // 可以在这里更新对手的游戏状态显示
      // 例如显示对手的分数、等级等
    })

    // 建立连接
    wsClient.value.connect()
  }

  /**
   * 断开连接
   */
  const disconnect = () => {
    if (wsClient.value) {
      wsClient.value.disconnect()
      wsClient.value = null
    }
    isConnected.value = false
    currentRoom.value = null
    roomList.value = []
  }

  /**
   * 创建房间
   */
  const createRoom = ({ roomName, playerName }) => {
    if (!wsClient.value || !isConnected.value) {
      errorMessage.value = '未连接到服务器'
      return
    }

    wsClient.value.createRoom(roomName, playerName)
  }

  /**
   * 加入房间
   */
  const joinRoom = ({ roomId, playerName }) => {
    if (!wsClient.value || !isConnected.value) {
      errorMessage.value = '未连接到服务器'
      return
    }

    wsClient.value.joinRoom(roomId, playerName)
  }

  /**
   * 离开房间
   */
  const leaveRoom = () => {
    if (!wsClient.value || !isConnected.value) {
      return
    }

    wsClient.value.leaveRoom()
    currentRoom.value = null

    // 如果游戏正在进行，停止游戏
    if (gameEngine.value && gameEngine.value.isPlaying) {
      gameEngine.value.pause()
    }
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

    wsClient.value.sendGameStart()
  }

  // 原始回调备份，用于解绑时恢复
  const originalCallbacks = {
    onAttack: null,
    onScore: null,
    gameOver: null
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
    originalCallbacks.onScore = engine.callbacks.onScore
    originalCallbacks.gameOver = engine.gameOver

    // 包装攻击事件（带节流，避免连消时高频发送）
    let lastAttackSend = 0
    const ATTACK_THROTTLE = 50 // 50ms 节流
    let pendingAttack = null

    engine.callbacks.onAttack = (attack) => {
      if (originalCallbacks.onAttack) originalCallbacks.onAttack(attack)
      
      if (wsClient.value && isConnected.value && currentRoom.value) {
        const now = Date.now()
        // 累积攻击伤害（连消时合并发送）
        if (pendingAttack) {
          pendingAttack.sent += attack.sent
          pendingAttack.damage += attack.damage
          pendingAttack.cancelled += attack.cancelled
          // 更新状态为最新的攻击状态（Combo/B2B）
          pendingAttack.state = attack.state
          pendingAttack.actionType = attack.actionType
          // 保持第一个攻击的洞口，或者根据需要更新
        } else {
          pendingAttack = { ...attack }
        }

        // 节流发送
        if (now - lastAttackSend >= ATTACK_THROTTLE) {
          wsClient.value.sendAttack(pendingAttack)
          pendingAttack = null
          lastAttackSend = now
        } else if (!pendingAttack._scheduled) {
          // 延迟发送剩余的攻击
          pendingAttack._scheduled = true
          setTimeout(() => {
            if (pendingAttack && wsClient.value && isConnected.value) {
              wsClient.value.sendAttack(pendingAttack)
              pendingAttack = null
              lastAttackSend = Date.now()
            }
          }, ATTACK_THROTTLE)
        }
      }
    }

    // 包装分数事件，用于同步状态
    let lastStateSync = 0
    const SYNC_THROTTLE = 1000 // 增加到 1000ms 同步一次状态，减少网络负担

    engine.callbacks.onScore = (state) => {
      if (originalCallbacks.onScore) originalCallbacks.onScore(state)
      
      const now = Date.now()
      if (now - lastStateSync > SYNC_THROTTLE && wsClient.value && isConnected.value && currentRoom.value) {
        // 发送游戏状态给对手
        wsClient.value.sendGameState({
          score: state.score,
          lines: state.lines,
          level: state.level,
          combo: engine.garbageSystem.combo,
          b2bLevel: engine.garbageSystem.b2bLevel,
          pendingGarbage: engine.garbageSystem.getPendingAmount()
        })
        lastStateSync = now
      }
    }

    // 监听游戏结束
    const originalGameOver = engine.gameOver.bind(engine)
    engine.gameOver = () => {
      // 如果已经是结束状态，不再处理
      if (engine.state === 'GAMEOVER') return

      // 先调用原始的gameOver
      originalGameOver()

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
    if (gameEngine.value) {
      // 恢复原始回调
      if (originalCallbacks.onAttack !== undefined) {
        gameEngine.value.callbacks.onAttack = originalCallbacks.onAttack
      }
      if (originalCallbacks.onScore !== undefined) {
        gameEngine.value.callbacks.onScore = originalCallbacks.onScore
      }
      if (originalCallbacks.gameOver) {
        gameEngine.value.gameOver = originalCallbacks.gameOver
      }
      
      gameEngine.value = null
    }
  }

  // 组件卸载时清理
  onUnmounted(() => {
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
   * 设置暂停同步回调
   */
  const setOnGamePauseSync = (callback) => {
    callbacks.onGamePauseSync = callback
  }

  return {
    // 状态
    isConnected,
    connecting,
    errorMessage,
    roomList,
    currentRoom,
    gameResult,

    // 方法
    connect,
    disconnect,
    createRoom,
    joinRoom,
    leaveRoom,
    refreshRoomList,
    startGame,
    sendPause,
    sendAttack,
    bindGameEngine,
    unbindGameEngine,
    setOnGameStarting,  // 新增：设置游戏开始回调
    setOnGamePauseSync, // 新增：设置暂停同步回调

    // 计算属性
    isInRoom: computed(() => currentRoom.value !== null),
    canStartGame: computed(() => {
      return currentRoom.value?.isOwner && currentRoom.value?.opponentName
    })
  }
}
