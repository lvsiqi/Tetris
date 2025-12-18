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

  // 外部回调
  const callbacks = {
    onGameStarting: null  // 游戏即将开始的回调（用于关闭UI等）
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
          alert('房主已离开，房间已解散')
        } else {
          // 我是房主，对手离开了
          currentRoom.value.opponentName = null
          if (gameEngine.value && gameEngine.value.isPlaying) {
            alert(`${data.playerName} 已离开房间`)
            gameEngine.value.pause()
          }
        }
      }
    })

    // 游戏开始
    wsClient.value.on('GameStart', (data) => {
      console.log('[Multiplayer] Game starting:', data)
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

      // 显示游戏结果
      if (gameEngine.value) {
        gameEngine.value.gameOver()
      }

      // 可以在这里显示结果弹窗
      const isWinner = data.winnerId === wsClient.value.playerId
      alert(isWinner ? '你赢了！' : '你输了！')
    })

    // 接收攻击
    wsClient.value.on('AttackReceived', (data) => {
      console.log('[Multiplayer] Attack received:', data)

      if (gameEngine.value && gameEngine.value.isPlaying) {
        const attack = data.attack
        // 调用游戏引擎的接收垃圾方法
        gameEngine.value.receiveGarbage(
          attack.sent,
          attack.holeColumn,
          data.fromPlayerName
        )
      }
    })

    // 对手状态更新
    wsClient.value.on('PlayerState', (data) => {
      console.log('[Multiplayer] Player state:', data)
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

  /**
   * 绑定游戏引擎
   * 将游戏引擎的攻击事件连接到WebSocket
   */
  const bindGameEngine = (engine) => {
    gameEngine.value = engine

    // 包装攻击事件，避免覆盖现有回调
    const originalOnAttack = engine.callbacks.onAttack
    engine.callbacks.onAttack = (attack) => {
      if (originalOnAttack) originalOnAttack(attack)
      
      if (wsClient.value && isConnected.value && currentRoom.value) {
        console.log('[Multiplayer] Sending attack:', attack)
        wsClient.value.sendAttack(attack)
      }
    }

    // 包装分数事件，用于同步状态
    const originalOnScore = engine.callbacks.onScore
    let lastStateSync = 0
    const SYNC_THROTTLE = 500 // 500ms 同步一次状态

    engine.callbacks.onScore = (state) => {
      if (originalOnScore) originalOnScore(state)
      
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
      // 先调用原始的gameOver
      originalGameOver()

      // 发送游戏结束信号
      if (wsClient.value && isConnected.value && currentRoom.value) {
        wsClient.value.sendGameEnd(engine.scoring.score, engine.scoring.lines)
      }
    }
  }

  /**
   * 解绑游戏引擎
   */
  const unbindGameEngine = () => {
    if (gameEngine.value) {
      gameEngine.value.callbacks.onAttack = null
      gameEngine.value.callbacks.onScoreChange = null
      gameEngine.value = null
    }
  }

  // 组件卸载时清理
  onUnmounted(() => {
    disconnect()
    unbindGameEngine()
  })

  /**
   * 设置游戏开始回调
   */
  const setOnGameStarting = (callback) => {
    callbacks.onGameStarting = callback
  }

  return {
    // 状态
    isConnected,
    connecting,
    errorMessage,
    roomList,
    currentRoom,

    // 方法
    connect,
    disconnect,
    createRoom,
    joinRoom,
    leaveRoom,
    refreshRoomList,
    startGame,
    bindGameEngine,
    unbindGameEngine,
    setOnGameStarting,  // 新增：设置游戏开始回调

    // 计算属性
    isInRoom: computed(() => currentRoom.value !== null),
    canStartGame: computed(() => {
      return currentRoom.value?.isOwner && currentRoom.value?.opponentName
    })
  }
}
