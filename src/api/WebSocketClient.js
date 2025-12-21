/**
 * Tetris 联机对战 WebSocket 客户端
 *
 * 功能：
 * 1. 连接到游戏服务器
 * 2. 发送攻击数据
 * 3. 接收对手攻击
 * 4. 房间管理（创建、加入、离开）
 * 5. 游戏状态同步
 * 6. 断线重连
 *
 * 设计理念：
 * - 事件驱动：通过回调函数通知游戏状态变化
 * - 自动重连：网络中断时自动重连
 * - 心跳机制：保持连接活跃
 * - 消息队列：网络延迟时缓存消息
 */

export class WebSocketClient {
    constructor(url, options = {}) {
        this.url = url
        this.options = {
            reconnectInterval: 3000,    // 重连间隔（ms）
            reconnectAttempts: 5,       // 最大重连次数
            heartbeatInterval: 10000,   // 心跳间隔（ms）- 缩短以更快检测断线
            connectionTimeout: 10000,   // NEW: 连接超时（ms）
            ...options
        }

        this.ws = null
        this.isConnected = false
        this.reconnectCount = 0
        this.heartbeatTimer = null
        this.connectionTimeoutTimer = null // NEW: 连接超时计时器
        this.messageQueue = [] // 离线消息队列

        // 回调函数
        this.callbacks = {
            onOpen: null,
            onClose: null,
            onError: null,
            onAttackReceived: null,     // 接收到攻击
            onAttackAck: null,          // NEW: 攻击确认（ACK）
            onPlayerReady: null,        // NEW: 玩家准备状态
            onPlayerJoined: null,       // 玩家加入房间
            onPlayerLeft: null,         // 玩家离开房间
            onOwnerChanged: null,       // 房主变更
            onGameStart: null,          // 游戏开始
            onGameEnd: null,            // 游戏结束
            onGamePause: null,          // 游戏暂停/恢复
            onRoomCreated: null,        // 房间创建成功
            onRoomJoined: null,         // 加入房间成功
            onRoomList: null,           // 房间列表
            onPlayerState: null,        // 玩家状态更新
            onBoardSnapshot: null       // NEW: 对手棋盘快照
        }

        // 当前状态
        this.playerId = null
        this.roomId = null
        this.opponentId = null

        // NEW: 等待 ACK 的攻击映射
        this.pendingAttacks = new Map()
    }

    /**
     * 连接到服务器
     */
    connect() {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            console.warn('[WebSocket] Already connected')
            return
        }

        console.log('[WebSocket] Connecting to', this.url)

        // 清除之前的超时计时器
        if (this.connectionTimeoutTimer) {
            clearTimeout(this.connectionTimeoutTimer)
        }

        // 设置连接超时计时器
        this.connectionTimeoutTimer = setTimeout(() => {
            if (this.ws && this.ws.readyState !== WebSocket.OPEN) {
                console.error('[WebSocket] Connection timeout')
                this.ws.close()
                this.callbacks.onError?.(new Error('连接超时，请检查网络或服务器状态'))
            }
        }, this.options.connectionTimeout)

        try {
            this.ws = new WebSocket(this.url)

            this.ws.onopen = () => {
                console.log('[WebSocket] Connected')
                this.isConnected = true
                this.reconnectCount = 0

                // 清除超时计时器
                if (this.connectionTimeoutTimer) {
                    clearTimeout(this.connectionTimeoutTimer)
                    this.connectionTimeoutTimer = null
                }

                // 启动心跳
                this.startHeartbeat()

                // 发送队列中的消息
                this.flushMessageQueue()

                // 触发回调
                this.callbacks.onOpen?.()
            }

            this.ws.onmessage = (event) => {
                this.handleMessage(event.data)
            }

            this.ws.onerror = (error) => {
                console.error('[WebSocket] Error:', error)
                if (this.connectionTimeoutTimer) {
                    clearTimeout(this.connectionTimeoutTimer)
                    this.connectionTimeoutTimer = null
                }
                this.callbacks.onError?.(error)
            }

            this.ws.onclose = (event) => {
                console.log('[WebSocket] Disconnected', event.code, event.reason)
                this.isConnected = false
                this.stopHeartbeat()

                if (this.connectionTimeoutTimer) {
                    clearTimeout(this.connectionTimeoutTimer)
                    this.connectionTimeoutTimer = null
                }

                // 触发回调
                this.callbacks.onClose?.(event)

                // 自动重连
                if (this.reconnectCount < this.options.reconnectAttempts) {
                    this.reconnectCount++
                    console.log(`[WebSocket] Reconnecting (${this.reconnectCount}/${this.options.reconnectAttempts})...`)
                    setTimeout(() => this.connect(), this.options.reconnectInterval)
                } else {
                    console.error('[WebSocket] Max reconnect attempts reached')
                }
            }
        } catch (error) {
            console.error('[WebSocket] Connection error:', error)
            this.callbacks.onError?.(error)
        }
    }

    /**
     * 断开连接
     */
    disconnect() {
        if (this.connectionTimeoutTimer) {
            clearTimeout(this.connectionTimeoutTimer)
            this.connectionTimeoutTimer = null
        }
        if (this.ws) {
            this.ws.close()
            this.ws = null
        }
        this.stopHeartbeat()
        this.isConnected = false

        // NEW: 断开连接时清理待确认攻击
        if (this.pendingAttacks.size > 0) {
            console.warn(`[WebSocket] Clearing ${this.pendingAttacks.size} pending attacks on disconnect`)
            this.pendingAttacks.clear()
        }
    }

    /**
     * 发送消息
     */
    send(type, data = {}) {
        const message = {
            type: type,
            data: data,
            timestamp: Date.now()
        }

        if (this.isConnected && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message))
        } else {
            // 离线时加入队列
            console.warn('[WebSocket] Not connected, queuing message:', type)
            this.messageQueue.push(message)
        }
    }

    /**
     * 处理接收到的消息
     */
    handleMessage(rawData) {
        try {
            const message = JSON.parse(rawData)
            const { type, data } = message

            // 仅在调试模式下打印日志（高频消息不打印）
            if (type !== 'attack' && type !== 'player_state' && type !== 'pong' && type !== 'board_snapshot') {
                console.log('[WebSocket] Received:', type, data)
            }

            switch (type) {
                // 连接成功
                case 'connected':
                    this.playerId = data.playerId
                    this.playerName = data.playerName // 保存分配的名字
                    this.callbacks.onOpen?.(data) // 触发 Open 回调并传回数据
                    break;

                // NEW: 攻击确认（ACK）
                case 'attack_ack':
                    this.handleAttackAck(data)
                    break

                // 攻击数据
                case 'attack':
                    this.callbacks.onAttackReceived?.(data)
                    break

                // 房间管理
                case 'room_created':
                    this.roomId = data.roomId
                    this.playerId = data.playerId  // 更新playerId
                    this.callbacks.onRoomCreated?.(data)
                    break

                case 'room_joined':
                    this.roomId = data.roomId
                    this.playerId = data.playerId  // 更新playerId
                    this.opponentId = data.opponentId
                    this.callbacks.onRoomJoined?.(data)
                    break

                case 'room_list':
                    this.callbacks.onRoomList?.(data.rooms)
                    break

                // 玩家事件
                case 'player_joined':
                    this.opponentId = data.playerId
                    this.callbacks.onPlayerJoined?.(data)
                    break

                case 'player_left':
                    this.opponentId = null
                    this.callbacks.onPlayerLeft?.(data)
                    break

                case 'owner_changed':
                    this.callbacks.onOwnerChanged?.(data)
                    break

                case 'player_ready':
                    this.callbacks.onPlayerReady?.(data)
                    break

                // 游戏状态
                case 'game_start':
                    this.callbacks.onGameStart?.(data)
                    break

                case 'game_end':
                    this.callbacks.onGameEnd?.(data)
                    break

                case 'game_pause':
                    this.callbacks.onGamePause?.(data)
                    break

                case 'player_state':
                    this.callbacks.onPlayerState?.(data)
                    break

                // NEW: 棋盘快照
                case 'board_snapshot':
                    this.callbacks.onBoardSnapshot?.(data)
                    break

                // 心跳响应
                case 'pong':
                    // 心跳响应，无需处理
                    break

                // 错误消息
                case 'error':
                    console.error('[WebSocket] Server error:', data.message)
                    this.callbacks.onError?.(new Error(data.message))
                    break

                default:
                    console.warn('[WebSocket] Unknown message type:', type)
            }
        } catch (error) {
            console.error('[WebSocket] Failed to parse message:', error)
        }
    }

    /**
     * 发送队列中的消息
     */
    flushMessageQueue() {
        while (this.messageQueue.length > 0) {
            const message = this.messageQueue.shift()
            this.ws.send(JSON.stringify(message))
        }
    }

    /**
     * 启动心跳
     */
    startHeartbeat() {
        this.stopHeartbeat()
        this.heartbeatTimer = setInterval(() => {
            if (this.isConnected) {
                this.send('ping')
            }
        }, this.options.heartbeatInterval)
    }

    /**
     * 停止心跳
     */
    stopHeartbeat() {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer)
            this.heartbeatTimer = null
        }
    }

    /**
     * NEW: 处理攻击确认
     */
    handleAttackAck(data) {
        const attackId = data.attackId
        if (this.pendingAttacks.has(attackId)) {
            const attack = this.pendingAttacks.get(attackId)
            attack.acked = true
            attack.serverTime = data.serverTime

            // 触发回调
            this.callbacks.onAttackAck?.(attack)

            // 移除已确认的攻击（可选，根据需要保留一段时间用于调试）
            this.pendingAttacks.delete(attackId)
        }
    }

    // ==================== 游戏相关方法 ====================

    /**
     * 创建房间
     */
    createRoom(roomName, playerName, preset = 'standard', maxScoreGap = 0) {
        this.send('create_room', {
            roomName: roomName,
            playerName: playerName,
            preset: preset,  // 难度预设
            maxScoreGap: maxScoreGap  // 新增：分差阈值
        })
    }

    /**
     * 加入房间
     */
    joinRoom(roomId, playerName) {
        this.send('join_room', {
            roomId: roomId,
            playerName: playerName
        })
    }

    /**
     * 离开房间
     */
    leaveRoom() {
        this.send('leave_room', {
            roomId: this.roomId,
            playerId: this.playerId
        })
        this.roomId = null
        this.opponentId = null
    }

    /**
     * 获取房间列表
     */
    getRoomList() {
        this.send('get_room_list')
    }

    /**
     * 发送攻击（增强版 - 支持 ACK）
     */
    sendAttack(attack) {
        // NEW: 生成攻击 ID
        const attackId = `${this.playerId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

        // NEW: 记录待确认的攻击
        this.pendingAttacks.set(attackId, {
            id: attackId,
            attack: attack,
            sentAt: Date.now(),
            acked: false
        })

        // 使用统一的格式化方法
        const networkAttack = this._formatAttackForNetwork(attack)

        this.send('attack', {
            attackId: attackId,
            fromPlayer: this.playerId,
            toPlayer: this.opponentId,
            roomId: this.roomId,
            attack: networkAttack
        })

        // NEW: 超时清理（5秒后如果还没收到 ACK，移除）
        setTimeout(() => {
            if (this.pendingAttacks.has(attackId)) {
                console.warn('[WebSocket] Attack ACK timeout:', attackId)
                this.pendingAttacks.delete(attackId)
            }
        }, 5000)
    }

    /**
     * 统一格式化攻击数据（防御性编程）
     * @private
     */
    _formatAttackForNetwork(attack) {
        const {
            damage = 0,
            sent = 0,
            cancelled = 0,
            actionType = 'normal',
            holeColumn = 0,
            structure = null, // 提取 structure
            state = { combo: 0, b2bLevel: 0, b2bCharge: 0 }
        } = attack

        return {
            damage,
            sent,
            cancelled,
            actionType,
            holeColumn,
            structure, // 传递 structure
            // 现在直接从 state 读取，结构非常清晰
            combo: state.combo,
            b2bLevel: state.b2bLevel,
            b2bCharge: state.b2bCharge
        }
    }

    /**
     * 发送游戏状态
     */
    sendGameState(state) {
        this.send('player_state', {
            playerId: this.playerId,
            roomId: this.roomId,
            state: {
                score: state.score,
                lines: state.lines,
                level: state.level,
                combo: state.combo,
                b2bLevel: state.b2bLevel,
                pendingGarbage: state.pendingGarbage
            }
        })
    }

    /**
     * 发送玩家准备信号
     */
    sendPlayerReady(isReady) {
        this.send('player_ready', {
            roomId: this.roomId,
            playerId: this.playerId,
            isReady: isReady
        })
    }

    /**
     * 发送游戏开始信号
     */
    sendGameStart() {
        this.send('game_start', {
            roomId: this.roomId,
            playerId: this.playerId
        })
    }

    /**
     * 发送游戏结束信号
     */
    sendGameEnd(score, lines) {
        this.send('game_end', {
            roomId: this.roomId,
            playerId: this.playerId,
            score: score,
            lines: lines
        })
    }

    /**
     * 发送游戏暂停/恢复信号
     */
    sendPause(isPaused) {
        this.send('game_pause', {
            roomId: this.roomId,
            playerId: this.playerId,
            isPaused: isPaused
        })
    }

    /**
     * 发送认输信号
     */
    sendSurrender() {
        this.send('surrender', {
            roomId: this.roomId,
            playerId: this.playerId
        })
    }

    /**
     * 发送棋盘快照（按配置的 BOARD_SNAPSHOT_THROTTLE 间隔同步）
     */
    sendBoardSnapshot(snapshot) {
        this.send('board_snapshot', {
            playerId: this.playerId,
            roomId: this.roomId,
            snapshot: {
                matrix: snapshot.matrix,
                currentPiece: snapshot.currentPiece,
                ghostY: snapshot.ghostY,
                holdPiece: snapshot.holdPiece,
                score: snapshot.score,
                lines: snapshot.lines,
                level: snapshot.level,
                combo: snapshot.combo,
                incomingGarbage: snapshot.incomingGarbage || 0,
                outgoingGarbage: snapshot.outgoingGarbage || 0,
                // 🔧 添加详细的垃圾行队列状态
                incomingQueue: snapshot.incomingQueue || [],
                outgoingQueue: snapshot.outgoingQueue || []
            }
        })
    }

    /**
     * 设置回调函数
     */
    on(event, callback) {
        if (this.callbacks.hasOwnProperty(`on${event.charAt(0).toUpperCase() + event.slice(1)}`)) {
            this.callbacks[`on${event.charAt(0).toUpperCase() + event.slice(1)}`] = callback
        } else {
            console.warn(`[WebSocket] Unknown event: ${event}`)
        }
    }

    /**
     * 移除回调函数
     */
    off(event) {
        const callbackKey = `on${event.charAt(0).toUpperCase() + event.slice(1)}`
        if (this.callbacks.hasOwnProperty(callbackKey)) {
            this.callbacks[callbackKey] = null
        }
    }
}
