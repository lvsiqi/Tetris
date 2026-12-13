import { SoundManager } from '../systems/SoundManager'
import { ParticleSystem } from '../systems/ParticleSystem'
import { TetrisRenderer } from '../systems/TetrisRenderer'
import { HapticManager } from '../systems/HapticManager'
import { GarbageSystem } from '../systems/GarbageSystem'
import { GravitySystem } from '../systems/GravitySystem'
import { SOLO_MODE_OPTIONS, MULTIPLAYER_MODE_OPTIONS } from '../config/garbageConfig'
import {
    COLS, ROWS, SHAPES, COLORS, BLOCK_TYPES, GAME_STATES, GAME_MODES
} from '../config/constants'
import {
    LOCK_DELAY_MS, FPS, MAX_LOCK_RESETS,
    BOMB_BAG_PROBABILITY, MAX_FRAME_TIME, ARR,
    LOCK_DELAY_SCALING
} from '../config/config'
import { DEFAULT_AI_WEIGHTS, AI_ACTION_DELAY } from '../config/aiConfig'
import { EFFECT_TUNING } from '../config/effectsConfig'
import { getRenderColor } from '../utils/BlockBehavior'
import { ScoringSystem } from '../systems/ScoringSystem'
import { CollisionDetector } from '../utils/CollisionDetector'
import { Rules } from '../utils/Rules'
import { Piece } from '../models/Piece'
import { Randomizer } from '../utils/Randomizer'
import { Arena } from '../models/Arena'
import { BombSystem } from '../systems/BombSystem'
import AIWorker from '../ai/ai.worker.js?worker'

export class TetrisEngine {
    constructor(canvas, nextCanvas, holdCanvas, callbacks = {}, dependencies = {}) {
        this.renderer = dependencies.renderer || new TetrisRenderer(canvas, nextCanvas, holdCanvas)
        this.particleSystem = dependencies.particleSystem || new ParticleSystem()
        this.renderer.setParticleSystem(this.particleSystem)
        this.sound = dependencies.sound || new SoundManager()
        this.haptics = dependencies.haptics || new HapticManager()
        this.scoring = dependencies.scoring || new ScoringSystem()
        this.randomizer = dependencies.randomizer || new Randomizer()
        this.callbacks = callbacks

        this.arena = dependencies.arena || new Arena(COLS, ROWS)
        this.bombSystem = new BombSystem(this.arena, this.particleSystem, this.sound, this.renderer)

        // 游戏模式与计时器
        this.mode = dependencies.mode || GAME_MODES.CLASSIC
        this.timer = 0

        // 现代重力系统
        this.gravitySystem = dependencies.gravitySystem || new GravitySystem()

        // Garbage System（支持自定义配置）
        // 优先级：自定义配置 > 模式配置 > 默认配置
        let garbageOptions
        if (dependencies.garbageOptions) {
            // 1. 直接传入配置对象（最高优先级）
            garbageOptions = dependencies.garbageOptions
        } else if (dependencies.garbageMode) {
            // 2. 通过模式名称选择（兼容旧版）
            garbageOptions = dependencies.garbageMode === 'solo' ?
                SOLO_MODE_OPTIONS :
                MULTIPLAYER_MODE_OPTIONS
        } else {
            // 3. 默认单机模式
            garbageOptions = SOLO_MODE_OPTIONS
        }

        this.garbageSystem = dependencies.garbageSystem ||
            new GarbageSystem(garbageOptions)

        // NEW: 注册垃圾行状态变化回调
        this.garbageSystem.onStateChange = () => {
            this.triggerGarbageUpdate()
        }

        // AI System
        this.aiWorker = new AIWorker()
        this.isAIThinking = false
        this.aiRequestId = 0
        this.setupAIWorker()
        
        this.isAutoPlay = false
        this.aiMoveDelay = 100 // AI 思考/操作延迟 (ms)
        this.aiTimer = 0
        this.isAISoftDropping = false // AI 软降状态
        this.aiActionQueue = [] // AI 动作队列

        this.currentPiece = null
        this.nextPiece = null
        this.holdPiece = null
        this.canHold = true
        this.lastMoveWasRotate = false
        this.lastMoveWasRotate180 = false

        // 队列预览相关
        this.previewQueue = [] // 预览队列（Piece 数组）
        this.queueDirty = true // 标记队列是否需要重绘

        this.dropCounter = 0
        this.lockDelayCounter = 0

        // 软降状态跟踪
        this.isSoftDropping = false

        this.lastTime = 0
        this.accumulator = 0
        this.timeStep = 1000 / FPS 
        this.state = GAME_STATES.READY
        this.animationId = null
        
        this.ghostY = 0 
        
        this.nextDirty = true
        this.holdDirty = true
        
        this.resetBoard()
        this.nextPiece = null
        this.currentPiece = null
        this.ghostY = 0
        this.wasLanded = false // 初始化落地状态
        
        this.renderer.drawNextPiece(null)
        this.renderer.render(this, this.particleSystem)
    }

    get board() {
        return this.arena.matrix
    }

    /**
     * 获取当前等级对应的锁定延迟时间
     * 根据配置，高等级时会缩短锁定时间
     * @returns {number} 锁定延迟（毫秒）
     */
    getCurrentLockDelay() {
        if (!LOCK_DELAY_SCALING.enabled) {
            return LOCK_DELAY_MS
        }

        const currentLevel = this.scoring?.level || 1
        const { startLevel, minLockDelay, decreasePerLevel } = LOCK_DELAY_SCALING

        if (currentLevel < startLevel) {
            return LOCK_DELAY_MS
        }

        // 计算递减后的锁定时间
        const levelsBeyondStart = currentLevel - startLevel
        const reduction = levelsBeyondStart * decreasePerLevel
        const newDelay = LOCK_DELAY_MS - reduction

        return Math.max(newDelay, minLockDelay)
    }

    resetBoard() {
        this.arena.reset()
        this.renderer.markDirty()
    }

    setTheme(theme) {
        if (this.renderer.currentTheme !== theme) {
            this.renderer.setTheme(theme)
            this.nextDirty = true
            this.holdDirty = true
            // 强制重绘预览区域
            this.renderer.drawNextPiece(this.nextPiece)
            this.renderer.drawHoldPiece(this.holdPiece)
            // 预加载相邻主题（用户可能手动切换）
            this.renderer.preloadAdjacentThemes(theme)
        }
    }

    /**
     * 启动游戏
     * @param {Object} startOptions - 启动配置（可选）
     * @param {Object} startOptions.garbageOptions - 垃圾行系统配置
     * @param {number|null} startOptions.seed - 随机种子（联机模式使用，确保双方方块序列一致）
     */
    start(startOptions = {}) {
        console.log('[TetrisEngine] start() called with options:', startOptions)

        // 应用游戏模式
        if (startOptions.mode) {
            this.mode = startOptions.mode
        }
        this.timer = 0

        // 应用垃圾行配置（如果提供）
        if (startOptions.garbageOptions) {
            console.log('[TetrisEngine] Applying garbage options...')
            this.updateGarbageOptions(startOptions.garbageOptions)
        }

        if (this.animationId) cancelAnimationFrame(this.animationId)
        this.resetBoard()
        this.particleSystem.clear()

        // 训练模式：注入预设棋盘与指定方块；普通模式清空训练状态
        this.training = startOptions.training || null
        this.trainingGoal = this.training?.goal || null
        this.trainingPieces = this.training?.piece != null
            ? [this.training.piece]
            : null
        if (this.training?.board) {
            this.applyTrainingBoard(this.training.board)
        }
        this.scoring.reset()
        this.resetGarbageSystem() // 确保垃圾行系统重置

        this.state = GAME_STATES.PLAYING

        // 初始化重力系统
        this.gravitySystem.reset(0)
        this.gravitySystem.setLevel(1)
        this.isSoftDropping = false

        this.holdPiece = null
        this.canHold = true
        this.holdDirty = true
        this.renderer.drawHoldPiece(null)

        // 重置随机器（支持种子）
        // seed 为 null 时使用 Math.random（单机模式）
        // seed 有值时使用种子随机（联机模式，确保双方序列一致）
        const seed = startOptions.seed !== undefined ? startOptions.seed : null
        this.randomizer.reset(seed)
        if (seed !== null) {
            console.log('[TetrisEngine] Using seeded randomizer, seed:', seed)
        }

        this.callbacks.onScore({
            score: 0, lines: 0, level: 1, combo: this.scoring.combo,
            theme: this.renderer.currentTheme
        })

        // 先取出当前方块，再更新预览队列（队列显示的是"下一个"，不包含当前方块）
        this.currentPiece = this.createPiece()
        this.updatePreviewQueue()
        this.nextPiece = this.previewQueue[0] // 保持兼容性
        this.nextDirty = true
        this.queueDirty = true

        // 通知 Vue 队列已更新（确保游戏开始时预览队列立即显示）
        this.callbacks.onQueueUpdate?.(this.previewQueue)

        this.updateGhost()
        this.renderer.drawNextPiece(this.nextPiece)

        this.lastTime = performance.now()
        this.accumulator = 0
        this.dropCounter = 0

        // 重置 AI 状态
        this.aiTimer = 0
        this.isAISoftDropping = false
        this.aiActionQueue = []

        this.update(this.lastTime)
    }

    pause(forceState) {
        // 如果指定了强制状态，则根据强制状态设置
        if (forceState !== undefined) {
            if (forceState && this.state === GAME_STATES.PLAYING) {
                this.state = GAME_STATES.PAUSED
                this.sound.pause()
                cancelAnimationFrame(this.animationId)
            } else if (!forceState && this.state === GAME_STATES.PAUSED) {
                this.state = GAME_STATES.PLAYING
                this.sound.resume()
                this.lastTime = performance.now()
                this.aiTimer = 0
                this.update(this.lastTime)
            }
            return this.state === GAME_STATES.PAUSED
        }

        // 否则执行切换逻辑
        if (this.state === GAME_STATES.PLAYING) {
            this.state = GAME_STATES.PAUSED
            this.sound.pause()
            cancelAnimationFrame(this.animationId)
            return true
        } else if (this.state === GAME_STATES.PAUSED) {
            this.state = GAME_STATES.PLAYING
            this.sound.resume()
            this.lastTime = performance.now()
            // 重置 AI Timer，避免暂停期间的累积时间导致瞬间决策
            this.aiTimer = 0
            this.update(this.lastTime)
            return false
        }
        return this.state === GAME_STATES.PAUSED
    }

    get isPaused() {
        return this.state === GAME_STATES.PAUSED
    }

    get isPlaying() {
        return this.state === GAME_STATES.PLAYING
    }

    get isGameOver() {
        return this.state === GAME_STATES.GAMEOVER
    }

    makePiece(type) {
        const shape = SHAPES[type]
        if (!shape) return this.randomizer.nextPiece()
        const matrix = shape.map(row => [...row])
        return new Piece(
            type,
            matrix,
            Math.floor((COLS - matrix[0].length) / 2),
            0
        )
    }

    createPiece() {
        if (this.trainingPieces?.length) {
            return this.makePiece(this.trainingPieces.shift())
        }
        return this.randomizer.nextPiece()
    }

    applyTrainingBoard(board) {
        if (!Array.isArray(board)) return
        this.arena.matrix = Array.from({ length: ROWS }, (_, y) =>
            Array.from({ length: COLS }, (_, x) => board[y]?.[x] ?? 0)
        )
        this.renderer.markDirty()
    }

    /**
     * 更新预览队列（从 Randomizer 获取最新的预览方块）
     */
    updatePreviewQueue() {
        if (this.trainingPieces?.length) {
            this.previewQueue = this.trainingPieces.slice(0, 6).map(type => this.makePiece(type))
        } else {
            this.previewQueue = this.randomizer.peekQueue(6)
        }
        this.queueDirty = true
    }

    /**
     * 获取预览队列（供 Vue 组件使用）
     * @returns {Piece[]} 预览队列
     */
    getPreviewQueue() {
        return this.previewQueue
    }

    /**
     * 获取当前 Bag 在预览队列中的结束索引
     * @returns {number} 当前 Bag 最后一个方块的索引，-1 表示无边界在预览范围内
     */
    getBagEndIndex() {
        if (this.training) return -1
        return this.randomizer.getCurrentBagEndIndex(6)
    }

    update(time = 0) {
        if (this.state === GAME_STATES.PAUSED || this.state === GAME_STATES.GAMEOVER) return

        const deltaTime = time - this.lastTime
        this.lastTime = time
        
        this.accumulator += Math.min(deltaTime, MAX_FRAME_TIME)

        while (this.accumulator >= this.timeStep) {
            if (this.state === GAME_STATES.PLAYING) {
                this.updateLogic(this.timeStep)
            }
            this.particleSystem.update()
            this.renderer.updateOffset?.()
            this.accumulator -= this.timeStep
        }

        this.renderer.render(this, this.particleSystem)
        
        this.nextDirty = false
        this.holdDirty = false
        
        this.animationId = requestAnimationFrame(this.update.bind(this))
    }

    updateLogic(dt) {
        // 更新计时器
        if (this.state === GAME_STATES.PLAYING) {
            this.timer += dt
            // 实时触发计时更新回调
            this.callbacks.onTimerUpdate?.(this.timer)
        }

        // AI Auto Play Logic
        if (this.isAutoPlay) {
            const currentLevel = this.scoring ? this.scoring.level : 1
            const currentGravity = this.gravitySystem.getGravity()

            // 20G 模式检测：重力 >= 20 时使用瞬移策略
            const isInstantGravity = currentGravity >= 20

            // 1. 如果有动作队列，优先执行动作
            if (this.aiActionQueue.length > 0) {
                this.aiTimer += dt

                // 20G 模式下，瞬间执行所有动作（IRS/IHS 策略）
                if (isInstantGravity) {
                    while (this.aiActionQueue.length > 0) {
                        const action = this.aiActionQueue.shift()
                        if (action === 'SOFT_DROP_MODE') {
                            // 20G 下直接锁定，不需要软降
                            this.isAISoftDropping = false
                            break
                        }
                        this.executeAIAction(action)
                    }
                } else {
                    // 非 20G 模式，按正常间隔执行
                    const actionDelay = Math.max(AI_ACTION_DELAY.minActionDelay, ARR - currentLevel)

                    while (this.aiTimer >= actionDelay && this.aiActionQueue.length > 0) {
                        this.aiTimer -= actionDelay
                        const action = this.aiActionQueue.shift()
                        this.executeAIAction(action)
                    }
                }
                // 不 return，允许重力影响（解决高速模式下的悬浮问题）
            }
            // 2. 如果正在软降（动作队列执行完后的收尾）
            else if (this.isAISoftDropping) {
                // AI 软降模式：使用现代重力系统的软降
                this.updateGravity(dt, true)

                // 软降阶段处理锁定逻辑
                if (this.isLanded()) {
                    this.lockDelayCounter += dt
                    if (this.lockDelayCounter > this.getCurrentLockDelay()) {
                        this.lockPiece()
                    }
                } else {
                    this.lockDelayCounter = 0
                }
                return // 软降阶段禁用自然重力，避免重复下落
            }
            // 3. 思考下一组动作
            else {
                // 20G 模式下，必须立即计算（不能等待思考延迟）
                if (isInstantGravity) {
                    if (!this.isAIThinking && this.currentPiece) {
                        this.performAIMove()
                    }
                } else {
                    // 非 20G 模式，按正常延迟思考
                    this.aiTimer += dt
                    const dynamicDelay = Math.max(0, AI_ACTION_DELAY.thinkDelayBase - (currentLevel - 1) * AI_ACTION_DELAY.thinkDelayDecrease)

                    if (this.aiTimer >= dynamicDelay) {
                        if (this.performAIMove()) {
                            this.aiTimer = 0
                        }
                    }
                }
                // 不 return，允许方块在思考时受重力影响
            }
        }

        // 更新垃圾行系统（TETR.IO 风格坦克计时器 + 接收槽）
        this.garbageSystem.update(dt, (combinedAttack) => {
            // 坦克到期，触发攻击回调（用于联机模式发送攻击）
            this.callbacks.onAttack?.({
                ...combinedAttack,
                holeColumn: combinedAttack.holeColumn ?? Math.floor(Math.random() * COLS)
            })

            // 触发垃圾行队列更新回调（UI 更新）
            this.triggerGarbageUpdate()
        })

        // ===== 现代重力系统 =====
        // 使用连续重力替代传统定时器
        this.updateGravity(dt, this.isSoftDropping)

        // 锁定延迟逻辑
        if (this.isLanded()) {
            this.lockDelayCounter += dt
            if (this.lockDelayCounter > this.getCurrentLockDelay()) {
                this.lockPiece()
            }
        } else {
            this.lockDelayCounter = 0
        }
    }

    /**
     * 更新重力（现代重力系统核心方法）
     * @param {number} dt - 时间增量（毫秒）
     * @param {boolean} isSoftDrop - 是否软降
     */
    updateGravity(dt, isSoftDrop = false) {
        if (!this.currentPiece || this.state !== GAME_STATES.PLAYING) return

        // 同步等级到重力系统
        this.gravitySystem.setLevel(this.scoring.level)

        // 设置软降状态
        if (isSoftDrop) {
            this.gravitySystem.startSoftDrop()
        } else {
            this.gravitySystem.stopSoftDrop()
        }

        // 同步当前 Y 坐标到重力系统
        // 这确保了外部修改（如移动、旋转）后重力系统保持同步
        if (Math.floor(this.gravitySystem.getFloatY()) !== this.currentPiece.y) {
            this.gravitySystem.setY(this.currentPiece.floatY)
        }

        // 创建碰撞检测函数
        const collisionCheck = (gridY) => {
            return CollisionDetector.check(
                this.board,
                this.currentPiece.matrix,
                this.currentPiece.x,
                gridY
            )
        }

        // 更新重力
        const result = this.gravitySystem.update(dt, collisionCheck)

        // 同步浮点 Y 坐标回 Piece
        this.currentPiece.floatY = this.gravitySystem.getFloatY()

        // 处理移动结果
        if (result.moved) {
            // 方块下移了
            this.lastMoveWasRotate = false

            // 检查是否到达新低点
            if (this.currentPiece.checkNewLowest()) {
                this.currentPiece.resetLockCount()
                this.lockDelayCounter = 0
            }

            // 更新幽灵方块
            this.updateGhost()
        }

        // 处理落地
        if (result.landed) {
            // 首次着地时播放音效
            if (!this.wasLanded) {
                this.sound.land()
                if (this.haptics) this.haptics.medium()
            }
        } else if (result.moved && isSoftDrop) {
            // 软降过程中播放移动音效
            this.sound.move()
        }

        // 更新落地状态
        this.wasLanded = result.landed
    }

    updateGhost() {
        if (!this.currentPiece) return
        
        let dy = 0
        while (!CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + dy + 1)) {
            dy++
        }
        this.ghostY = this.currentPiece.y + dy
    }

    toggleAutoPlay(enable) {
        this.isAutoPlay = enable !== undefined ? enable : !this.isAutoPlay
        this.aiTimer = 0
        this.isAISoftDropping = false
        this.aiActionQueue = []
        this.isAIThinking = false
        this.aiRequestId = 0
    }

    /**
     * 统一触发垃圾行更新回调
     */
    triggerGarbageUpdate() {
        if (!this.garbageSystem) return
        
        this.callbacks.onGarbageUpdate?.({
            outgoingQueue: this.garbageSystem.outgoingQueue,
            incomingQueue: this.garbageSystem.incomingQueue,
            combo: this.scoring.combo,  // 使用 ScoringSystem 的 combo
            b2bLevel: this.garbageSystem.b2bLevel,
            b2bCharge: this.garbageSystem.b2bCharge,
            outgoingColor: this.garbageSystem.getOutgoingColor()
        })
    }

    setupAIWorker() {
        this.aiWorker.onmessage = (e) => {
            const { success, result, error, requestId } = e.data
            
            // 如果请求 ID 不匹配，说明是旧的请求结果，直接丢弃
            if (requestId !== this.aiRequestId) return
            
            this.isAIThinking = false
            
            if (!success) {
                console.error('AI Worker Error:', error)
                return
            }

            // 确保游戏还在进行中且依然是自动播放模式
            if (this.state !== GAME_STATES.PLAYING || !this.isAutoPlay) return

            const { bestRotation, bestX, shouldHold, path } = result
            
            if (shouldHold && this.canHold) {
                this.hold()
                this.aiTimer = 0 
                return
            }

            // 如果有路径，使用路径执行
            if (path && path.length > 0) {
                this.aiActionQueue = [...path]
                // 如果路径最后没有软降到底，我们手动添加一个软降状态
                this.aiActionQueue.push('SOFT_DROP_MODE')
            } else {
                // Fallback: 如果没有路径（比如 BFS 失败或超时），使用瞬移
                // Apply Rotation (优化：选择最短旋转路径)
                let rotationsNeeded = (bestRotation - this.currentPiece.rotation + 4) % 4
                if (rotationsNeeded === 3) {
                    // 3次CW = 1次CCW，更高效
                    this.rotate(-1)
                } else if (rotationsNeeded === 2) {
                    // 2次CW = 1次180°
                    this.rotate(2)
                } else {
                    while (rotationsNeeded > 0) {
                        this.rotate(1)
                        rotationsNeeded--
                    }
                }

                // Apply Movement (X)
                const dx = bestX - this.currentPiece.x
                if (dx !== 0) {
                    this.currentPiece.x = bestX
                    if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
                        this.currentPiece.x -= dx 
                    } else {
                        this.updateGhost()
                    }
                }
                
                this.aiActionQueue = ['SOFT_DROP_MODE']
            }
        }
    }

    performAIMove() {
        if (!this.currentPiece || this.state !== GAME_STATES.PLAYING || this.isAIThinking) return false

        this.isAIThinking = true
        this.aiRequestId = Date.now()
        
        // 辅助函数：确保数组是纯净的（非 Proxy），解决 Web Worker postMessage 的 DataCloneError
        const deProxyMatrix = (m) => m.map(row => [...row])

        // 发送精简后的数据给 Worker，避免克隆整个引擎对象
        this.aiWorker.postMessage({
            requestId: this.aiRequestId,
            grid: deProxyMatrix(this.board),
            currentPiece: {
                type: this.currentPiece.type,
                matrix: deProxyMatrix(this.currentPiece.matrix),
                x: this.currentPiece.x,
                y: this.currentPiece.y,
                rotation: this.currentPiece.rotation
            },
            nextPiece: this.nextPiece ? {
                type: this.nextPiece.type,
                matrix: deProxyMatrix(this.nextPiece.matrix),
                x: this.nextPiece.x,
                y: this.nextPiece.y,
                rotation: this.nextPiece.rotation
            } : null,
            holdPiece: this.holdPiece ? {
                type: this.holdPiece.type,
                matrix: deProxyMatrix(this.holdPiece.matrix),
                x: this.holdPiece.x,
                y: this.holdPiece.y,
                rotation: this.holdPiece.rotation
            } : null
        })
        return true
    }

    /**
     * 软降/手动下落一格
     * @param {boolean} isUserAction - 是否为用户触发
     * @param {boolean} forceLock - 是否强制锁定
     */
    drop(isUserAction = false, forceLock = false) {
        if (!this.currentPiece) return

        // 创建碰撞检测函数
        const collisionCheck = (gridY) => {
            return CollisionDetector.check(
                this.board,
                this.currentPiece.matrix,
                this.currentPiece.x,
                gridY
            )
        }

        // 使用重力系统的单格下落方法
        const result = this.gravitySystem.dropOneRow(collisionCheck)

        // 同步坐标
        this.currentPiece.floatY = this.gravitySystem.getFloatY()

        if (result.moved) {
            // 成功下移
            this.handleFalling(isUserAction)
        } else if (result.landed) {
            // 无法下移，已着地
            if (forceLock || this.lockDelayCounter > this.getCurrentLockDelay()) {
                this.lockPiece()
            }
        }
    }

    handleFalling(isUserAction) {
        if (isUserAction) {
            this.dropCounter = 0
        }
        this.lastMoveWasRotate = false

        // 检查是否到达新低点（使用 Piece 的新方法）
        if (this.currentPiece && this.currentPiece.checkNewLowest()) {
            this.currentPiece.resetLockCount()
            this.lockDelayCounter = 0
        }

        const isLanded = CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)

        if (isUserAction) {
            if (isLanded) {
                // 只有当之前未落地时，才播放落地音效
                if (!this.wasLanded) {
                    this.sound.land()
                    if (this.haptics) this.haptics.medium()
                }
                this.dropCounter = 0
            } else {
                // 软掉落时，播放移动音效
                this.sound.move()
            }
        } else if (isLanded) {
            // 自然下落触底
            if (!this.wasLanded) {
                this.sound.land()
                if (this.haptics) this.haptics.medium()
            }
        }

        // 更新幽灵方块
        this.updateGhost()

        // 更新落地状态记录
        this.wasLanded = isLanded
    }

    lockPiece() {
        // 每锁定一个方块计入 PPS 统计（包含本块触发的消行）
        this.scoring.registerPiece()

        let spinLabel = null
        if (this.lastMoveWasRotate) {
            spinLabel = Rules.checkTSpin(this.board, this.currentPiece, this.lastMoveWasRotate, this.lastMoveWasRotate180)

            if (!spinLabel && CollisionDetector.isImmobile(this.board, this.currentPiece)) {
                 const typeNames = [null, 'i', 'j', 'l', 'o', 's', 't', 'z', 'bomb']
                 spinLabel = (typeNames[this.currentPiece.type] || 'all') + '-spin'
            }
        }

        const { hasExploded, isOffScreen } = this.merge(this.board, this.currentPiece) || {}

        // 🔧 FIX: 不再在这里检查 GAMEOVER 状态，改为先消行再判断
        // if (this.state === GAME_STATES.GAMEOVER) return

        const dropIntensity = this.lastDropIntensity || 0
        this.lastDropIntensity = 0
        this.sound.drop(dropIntensity)
        this.renderer.applyImpulse(EFFECT_TUNING.impulse.lock)
        const { rowCount, isWin } = this.arenaSweep(spinLabel, hasExploded)

        // 🔧 FIX: 优先检测40行胜利，再检测溢出失败
        if (isWin) {
            this.currentPiece = null
            return
        }

        // 🔧 FIX: 如果方块溢出屏幕上方（且没有胜利），则游戏结束
        if (isOffScreen) {
            this.currentPiece = null
            this.gameOver()
            return
        }

        // 🔧 FIX: 在 arenaSweep() 之后清除 currentPiece
        // 必须在 arenaSweep() 之后（因为需要用到 currentPiece 信息）
        // 但要在 flushGarbage() 之前（避免渲染已合并的方块，防止方块悬空）
        this.currentPiece = null

        // 在生成新方块前，插入待接收的垃圾行
        // 规则：只有在没有消行的情况下才插入垃圾行（延迟插入机制）
        if (rowCount === 0) {
            const success = this.flushGarbage()
            if (!success) return // 如果垃圾行导致溢出结束游戏，不再生成新方块
        }

        this.spawnNextPiece()

        // 🔧 新增：触发方块锁定回调（用于联机快照同步）
        this.callbacks.onPieceLock?.()
    }
    
    spawnNextPiece() {
        this.currentPiece = this.createPiece()
        // 更新预览队列
        this.updatePreviewQueue()
        this.nextPiece = this.previewQueue[0] // 保持兼容性
        this.nextDirty = true
        this.queueDirty = true

        // 通知 Vue 队列已更新
        this.callbacks.onQueueUpdate?.(this.previewQueue)

        // 同步重力系统到新方块位置
        this.gravitySystem.reset(this.currentPiece.y)

        this.updateGhost()
        this.canHold = true
        this.lastMoveWasRotate = false
        this.lockDelayCounter = 0
        this.isSoftDropping = false // 重置软降状态
        this.isAISoftDropping = false // 重置 AI 软降状态
        this.aiActionQueue = [] // 清空 AI 动作队列，防止对新方块执行旧指令
        this.aiRequestId = 0 // 失效当前的 AI 请求
        this.isAIThinking = false // 重置思考状态

        if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
            this.gameOver()
        }
        this.dropCounter = 0
    }

    arenaSweep(spinLabel = null, hasExploded = false) {
        const pieceX = this.currentPiece.x
        const pieceY = this.currentPiece.y
        const pieceMatrix = this.currentPiece.matrix

        const { rowCount, clearedRows, clearedGarbage } = this.arena.sweep()

        if (clearedRows.length > 0) {
            clearedRows.forEach(({ index, data }) => {
                this.particleSystem.createRowExplosion(index, data)
            })
            this.renderer.markDirty()
        }

        // 记录消行前的 combo，用于计算攻击伤害
        // 因为当前消行的伤害加成取决于之前的连击数（TETR.IO 标准：第1次消行是 Combo 0）
        const preClearCombo = this.scoring.combo

        // 先计算分数，更新 combo（由 ScoringSystem 统一管理）
        const previousLevel = this.scoring.level
        const result = this.scoring.calculate(rowCount, spinLabel, this.arena, hasExploded)

        // 再计算攻击伤害，使用消行前的 combo
        const attack = this.garbageSystem.calculateAttack({
            rowCount: rowCount,
            spinType: spinLabel,
            isPerfectClear: this.arena.isEmpty(),
            clearedGarbage: clearedGarbage,
            hasExploded: hasExploded
        }, preClearCombo)

        // 将攻击加入发送槽（双槽位机制）
        let attackTimestamp = null
        if (attack.sent > 0) {
            attackTimestamp = this.garbageSystem.addToOutgoing(attack)
            // 注意：坦克计时器已在 calculateAttack 中重置，无需重复设置
        }

        // 触发攻击回调
        // 修改：立即触发攻击回调用于显示特效（TETR.IO 风格：攻击产生即显示）
        // 网络发送将由 garbageSystem.update 在坦克计时器到期时触发（isTankRelease: true）
        if (attack.sent > 0 || attack.cancelled > 0) {
            this.callbacks.onAttack?.({
                ...attack,
                // 此时仅用于视觉反馈，不用于网络发送
                isTankRelease: false, 
                timestamp: attackTimestamp,
                holeColumn: attack.holeColumn ?? Math.floor(Math.random() * COLS)
            })
        }

        // 触发垃圾行队列更新回调（用于 UI 显示双槽位）
        this.triggerGarbageUpdate()

        // 智能预加载：根据当前分数预加载下一个即将解锁的主题
        this.renderer.preloadByScore(result.score)

        // 注入计时器信息
        result.timer = this.timer

        if (result.roundScore > 0 || result.event) {
             const eventText = String(result.event || '')
             // 彩带只给真正的大事件，避免每次 T-Spin / B2B 都撒
             if (rowCount >= 4 || eventText.includes('perfect')) {
                this.particleSystem.createConfetti()
             }

             if (result.event) {
                if (this.sound) this.sound.milestone()
                if (this.haptics) this.haptics.heavy()

                if (spinLabel) {
                    pieceMatrix.forEach((row, py) => {
                        row.forEach((val, px) => {
                            if (val !== 0) {
                                const color = getRenderColor(val)
                                if (color) {
                                    this.particleSystem.createBlockExplosion(
                                        pieceX + px,
                                        pieceY + py,
                                        color
                                    )
                                }
                            }
                        })
                    })
                }
            } else if (rowCount > 0) {
                const isB2B = typeof result.event === 'string' && result.event.startsWith('b2b')
                const isPerfect = typeof result.event === 'string' && result.event.includes('perfect')
                this.sound.clear(rowCount, this.scoring.combo, spinLabel, {
                    b2b: isB2B,
                    perfect: isPerfect
                })
                if (result.level > previousLevel) {
                    this.sound.levelUp?.()
                }
                if (this.haptics) this.haptics.medium()
            }

            this.callbacks.onScore(result)
        } else {
             if (result.combo === 0) {
                 this.callbacks.onScore(result)
             }
        }

        // 训练模式：每次锁定都反馈，包括没有消行/没有 Spin 的情况
        if (this.mode === GAME_MODES.TRAINING) {
            let success = null
            if (this.trainingGoal) {
                const spinOk = this.trainingGoal.spin === 'any'
                    ? !!spinLabel
                    : String(spinLabel || '').includes(this.trainingGoal.spin)
                success = spinOk && rowCount >= (this.trainingGoal.lines || 1)
            }
            this.callbacks.onTrainingResult?.({
                spinLabel,
                rowCount,
                event: result.event,
                success
            })
        }

        // 检查 40 行竞速模式是否完成
        if (this.mode === GAME_MODES.SPRINT && this.scoring.lines >= 40) {
            this.gameOver(true) // 传入 true 表示胜利完成
            return { rowCount, clearedGarbage, attack, isWin: true } // 标记胜利，阻止后续生成新方块
        }

        return { rowCount, clearedGarbage, attack }
    }

    hold() {
        if (!this.canHold || this.state !== GAME_STATES.PLAYING || !this.currentPiece) return

        this.sound.hold?.()

        // 清空 AI 状态（对两个分支都适用）
        this.aiTimer = 0
        this.isAISoftDropping = false
        this.aiActionQueue = []
        this.isSoftDropping = false

        if (this.holdPiece === null) {
            this.holdPiece = this.currentPiece.clone()
            this.spawnNextPiece()
        } else {
            const temp = this.currentPiece.clone()
            this.currentPiece = this.holdPiece
            this.holdPiece = temp

            this.currentPiece.x = Math.floor((COLS - this.currentPiece.matrix[0].length) / 2)
            this.currentPiece.y = 0
            this.currentPiece.rotation = 0
            this.currentPiece.lockResetCount = 0
            this.currentPiece.lowestY = 0

            // 同步重力系统
            this.gravitySystem.reset(0)

            this.updateGhost()
            this.dropCounter = 0
            this.wasLanded = false // 重置落地状态
        }

        this.holdDirty = true
        this.canHold = false
    }

    hardDrop() {
        if (!this.currentPiece) return

        // 创建碰撞检测函数
        const collisionCheck = (gridY) => {
            return CollisionDetector.check(
                this.board,
                this.currentPiece.matrix,
                this.currentPiece.x,
                gridY
            )
        }

        // 使用重力系统执行硬降
        const result = this.gravitySystem.hardDrop(collisionCheck)

        if (result.distance > 0) {
            // 创建硬降轨迹特效
            this.particleSystem.createHardDropTrail(
                this.currentPiece,
                result.startY,
                result.endY
            )

            // 同步坐标
            this.currentPiece.floatY = this.gravitySystem.getFloatY()

            // 应用硬降冲量（下沉效果）- 增加最小冲量保证打击感
            this.renderer.applyImpulse(Math.max(
                EFFECT_TUNING.impulse.hardDropMin,
                Math.min(result.distance * EFFECT_TUNING.impulse.hardDropScale, EFFECT_TUNING.impulse.hardDropMax)
            ))
            this.lastDropIntensity = Math.min(1, result.distance / 12)
            this.sound.hardDrop?.(result.distance)

            this.lastMoveWasRotate = false
            this.lastMoveWasRotate180 = false
            if (this.haptics) this.haptics.heavy()
        }

        // 立即锁定
        this.lockPiece()
    }

    isLanded() {
        if (!this.currentPiece) return false
        return CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)
    }

    move(dir) {
        if (!this.currentPiece) return

        const wasLanded = this.isLanded()
        this.currentPiece.x += dir
        if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
            this.currentPiece.x -= dir
        } else {
            this.sound.move()
            this.lastMoveWasRotate = false
            this.lastMoveWasRotate180 = false
            this.updateGhost()

            // 同步重力系统（X 变化可能影响碰撞状态）
            this.gravitySystem.setY(this.currentPiece.floatY)

            if (this.isLanded()) {
                if (!wasLanded) this.sound.land()

                if (this.currentPiece.incrementLockReset(MAX_LOCK_RESETS)) {
                    this.lockDelayCounter = 0
                }
            }
            this.wasLanded = this.isLanded()
        }
    }

    rotate(dir = 1) {
        if (!this.currentPiece) return

        const wasLanded = this.isLanded()
        const p = this.currentPiece
        const newRotation = (p.rotation + dir + 4) % 4

        const clone = p.clone()
        clone.rotation = newRotation

        this.rotateMatrix(clone.matrix, dir)

        const kicks = Rules.getKicks(p.type, p.rotation, newRotation)

        let kickIndex = 0
        for (const [dx, dy] of kicks) {
            clone.x = p.x + dx
            clone.y = p.y - dy // SRS Y-Up: Positive dy means UP, so we subtract from Y-Down coordinate

            if (!CollisionDetector.check(this.board, clone.matrix, clone.x, clone.y)) {
                const subOffset = this.currentPiece.subGridOffset // 保存亚格偏移
                this.currentPiece.matrix = clone.matrix
                this.currentPiece.rotation = newRotation
                this.currentPiece.x = clone.x
                this.currentPiece.y = clone.y
                this.currentPiece.floatY = clone.y + subOffset // 恢复亚格偏移，防止重力重置
                this.currentPiece.lastKickIndex = kickIndex
                this.sound.rotate()
                if (this.haptics) this.haptics.light()
                this.lastMoveWasRotate = true
                this.lastMoveWasRotate180 = (dir === 2)
                this.updateGhost()

                // 同步重力系统（旋转可能改变 Y 坐标）
                this.gravitySystem.setY(this.currentPiece.floatY)

                if (this.isLanded()) {
                    if (!wasLanded) this.sound.land()

                    if (this.currentPiece.incrementLockReset(MAX_LOCK_RESETS)) {
                        this.lockDelayCounter = 0
                    }
                }
                this.wasLanded = this.isLanded()
                return
            }
            kickIndex++
        }
    }

    rotateMatrix(matrix, dir = 1) {
        if (dir === 2) {
            matrix.reverse()
            matrix.forEach(row => row.reverse())
            return
        }
        
        for (let y = 0; y < matrix.length; ++y) {
            for (let x = 0; x < y; ++x) {
                [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]]
            }
        }
        if (dir > 0) {
            matrix.forEach(row => row.reverse())
        } else {
            matrix.reverse()
        }
    }

    merge(arena, player) {
        const { bombs, isOffScreen } = this.arena.merge(player)

        player.matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    const boardY = y + player.y
                    const boardX = x + player.x
                    if (boardY >= 0 && boardY < ROWS && boardX >= 0 && boardX < COLS) {
                        const theme = this.renderer.currentTheme || 'classic'
                        this.particleSystem.addLockEffect(boardX, boardY, theme, getRenderColor(value))
                    }
                }
            })
        })
        
        this.renderer.drawStaticPiece(player)
        
        if (bombs.length > 0) {
            this.bombSystem.process(bombs)
        }

        // 🔧 FIX: 不再在这里直接调用 gameOver()，而是返回 isOffScreen 给调用方判断
        // 这样可以先执行消行逻辑，优先检测40行胜利条件
        return { hasExploded: bombs.length > 0, isOffScreen }
    }



    gameOver(isWin = false) {
        if (this.state === GAME_STATES.GAMEOVER) return
        
        this.state = GAME_STATES.GAMEOVER
        if (isWin) {
            this.sound.victory?.() // 竞速完成 / 胜利
        } else {
            this.sound.gameOver()
        }
        
        // 确保最后一次渲染，让玩家看到是怎么死的
        this.renderer.markDirty()
        this.renderer.render(this, this.particleSystem)
        
        cancelAnimationFrame(this.animationId)
        this.callbacks.onGameOver({
            score: this.scoring.score,
            lines: this.scoring.lines,
            timer: this.timer,
            isWin: isWin,
            stats: this.scoring.getStats()
        })
    }

    // ==================== 垃圾行系统方法 ====================

    /**
     * 接收垃圾行（从对手攻击）
     * @param {number} amount - 垃圾行数量
     * @param {number|Array} holeColumn - 洞口列（0-9）或 结构数组
     * @param {string} fromPlayer - 发送玩家ID
     */
    receiveGarbage(amount, holeColumn, fromPlayer = null) {
        const total = Math.max(0, Math.floor(Number(amount) || 0))
        if (total <= 0) return false

        // 只有对象结构才是坦克发送的 structure；纯数字数组仍按洞口数组处理
        const isStructure = Array.isArray(holeColumn) &&
            holeColumn.some(part => part && typeof part === 'object')

        if (isStructure) {
            let remaining = total
            let success = true

            // 批量处理时暂时禁用状态变化回调，避免多次触发
            const originalCallback = this.garbageSystem.onStateChange
            this.garbageSystem.onStateChange = null

            try {
                for (const part of holeColumn) {
                    if (!part || remaining <= 0) continue
                    const partAmount = Math.max(0, Math.floor(Number(part.amount) || 0))
                    const take = Math.min(remaining, partAmount)
                    if (take <= 0) continue

                    const partSuccess = this.receiveGarbage(
                        take,
                        part.holeColumn,
                        fromPlayer
                    )
                    if (!partSuccess) success = false
                    remaining -= take
                }

                // structure 比 attack.sent 短时，用随机洞口补齐，绝不丢行
                if (remaining > 0) {
                    const partSuccess = this.receiveGarbage(remaining, null, fromPlayer)
                    if (!partSuccess) success = false
                }
            } finally {
                // 恢复回调并统一触发一次更新
                this.garbageSystem.onStateChange = originalCallback
            }

            // 即使某一段因容量被截断，也要刷新一次 UI，避免状态看起来没变
            this.triggerGarbageUpdate()
            return success
        }

        // 随机洞口（如果未指定）
        if (holeColumn === undefined || holeColumn === null) {
            holeColumn = Math.floor(Math.random() * COLS)
        }

        // 使用新的 receiveAttack 方法（双槽位机制）
        const success = this.garbageSystem.receiveAttack(total, holeColumn, fromPlayer)

        if (success) {
            // 触发垃圾行队列更新回调（双槽位）
            // 注意：如果是批量处理的一部分，回调已被禁用
            if (this.garbageSystem.onStateChange) {
                this.triggerGarbageUpdate()
            }
        }

        return success
    }

    /**
     * 调试方法：手动增加攻击力（测试坦克机制）
     * @param {number} amount - 攻击行数
     */
    debugAttack(amount) {
        if (!this.garbageSystem) return

        // 1. 先尝试抵消左侧垃圾 (TETR.IO 风格：攻击产生时先抵消)
        const cancelled = this.garbageSystem.cancelGarbage(amount)
        const sent = Math.max(0, amount - cancelled)

        // 触发抵消回调（用于音效/特效）
        if (cancelled > 0) {
            this.callbacks.onAttack?.({
                damage: amount,
                sent: 0,
                cancelled: cancelled,
                actionType: 'debug-cancel',
                holeColumn: Math.floor(Math.random() * COLS),
                isTankRelease: false // 明确标记非坦克释放
            })
        }

        if (sent <= 0) {
            // 全部抵消了，更新 UI 即可
            this.triggerGarbageUpdate()
            return
        }

        // 2. 剩余部分进入坦克
        const mockAttack = {
            damage: sent,
            sent: sent,
            cancelled: cancelled,
            actionType: 'debug',
            holeColumn: Math.floor(Math.random() * COLS),
            state: {
                combo: this.scoring.combo,  // 修复：使用 ScoringSystem 的 combo
                b2bLevel: this.garbageSystem.b2bLevel,
                b2bCharge: this.garbageSystem.b2bCharge
            },
            timestamp: Date.now()
        }

        // 加入发送槽
        this.garbageSystem.addToOutgoing(mockAttack)

        // 触发坦克计时器（TETR.IO 风格）
        this.garbageSystem.tankTimer = this.garbageSystem.options.tankDelay
        this.garbageSystem.isTanking = true

        // 3. 立即触发一次 UI 更新，确保颜色和高度变化
        this.triggerGarbageUpdate()

        // 4. 立即触发攻击回调用于显示特效（与 arenaSweep 保持一致）
        this.callbacks.onAttack?.({
            ...mockAttack,
            isTankRelease: false // 明确标记非坦克释放，用于触发 UI 特效
        })
    }

    /**
     * 将已激活的垃圾行插入场地
     * 通常在方块锁定后调用
     */
    flushGarbage() {
        // 🔑 修复：getActiveGarbage(true) 现在会自动移除垃圾行，避免时间窗口问题
        const garbageLines = this.garbageSystem.getActiveGarbage(true)

        if (garbageLines.length > 0) {
            const success = this.arena.insertGarbage(garbageLines)

            // 🔧 FIX: 移除对 currentPiece 的修改
            // 原因：此时 currentPiece 已经在 lockPiece() 中被清除为 null
            // 垃圾行插入后，新方块会在 spawnNextPiece() 中生成，位置自动正确
            // 之前的代码试图修改已合并的方块，导致渲染异常（方块悬空）

            if (!success) {
                // 垃圾行插入失败，场地溢出
                this.gameOver()
                return false
            }

            // 注意：已经不需要调用 removeInserted 了，getActiveGarbage(true) 已经完成移除

            // 标记需要重绘
            this.renderer.markDirty()
            this.renderer.applyImpulse(-Math.min(
                garbageLines.length * EFFECT_TUNING.impulse.garbagePerLine,
                EFFECT_TUNING.impulse.garbageMax
            )) // 恢复向上弹起，并增加力度

            // 播放音效：按本次实际插入的垃圾行数增强
            this.sound.receive?.(garbageLines.length)

            // 触发垃圾行队列更新回调（双槽位）
            this.triggerGarbageUpdate()

            return true
        }

        return true
    }

    /**
     * 获取垃圾行队列状态（用于 UI 显示）
     */
    getGarbageState() {
        return {
            outgoingQueue: this.garbageSystem.outgoingQueue,
            incomingQueue: this.garbageSystem.incomingQueue,
            combo: this.scoring.combo,  // 修复：使用 ScoringSystem 的 combo
            b2bLevel: this.garbageSystem.b2bLevel,
            b2bCharge: this.garbageSystem.b2bCharge,
            stats: this.garbageSystem.getStats()
        }
    }

    /**
     * 重置垃圾行系统（游戏重新开始时调用）
     */
    resetGarbageSystem() {
        this.garbageSystem.reset()
        this.triggerGarbageUpdate()
    }

    /**
     * 更新垃圾行系统配置（动态切换难度预设）
     * @param {Object} options - 新的垃圾行配置选项
     */
    updateGarbageOptions(options) {
        if (!options) return
        // 创建新的垃圾行系统实例
        this.garbageSystem = new GarbageSystem(options)
        // 保持状态变化回调
        this.garbageSystem.onStateChange = () => {
            this.triggerGarbageUpdate()
        }
        // 触发UI更新
        this.triggerGarbageUpdate()
        console.log('[TetrisEngine] Garbage options updated')
    }

    stop() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId)
            this.animationId = null
        }
        this.state = GAME_STATES.READY
    }

    destroy() {
        this.stop()
        if (this.aiWorker) {
            this.aiWorker.terminate()
        }
        this.renderer?.destroy?.()
    }

    executeAIAction(action) {
        if (!this.currentPiece) return

        switch (action) {
            case 'L':
                this.move(-1)
                break
            case 'R':
                this.move(1)
                break
            case 'D':
                this.drop(true) // Soft drop one step
                break
            case 'CW':
                this.rotate(1)
                break
            case 'CCW':
                this.rotate(-1)
                break
            case '180':
                this.rotate(2) // 180 度旋转
                break
            case 'SOFT_DROP_MODE':
                this.isAISoftDropping = true
                break
        }
    }
}
