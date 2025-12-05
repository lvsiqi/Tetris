import { SoundManager } from './SoundManager'
import { ParticleSystem } from './ParticleSystem'
import { TetrisRenderer } from './TetrisRenderer'
import { THEME_THRESHOLDS } from './gameConfig'
import { 
    COLS, ROWS, SHAPES, COLORS, BLOCK_TYPES, GAME_STATES
} from './constants'
import { 
    LOCK_DELAY_MS, DEFAULT_DROP_INTERVAL, FPS, MAX_LOCK_RESETS, MAX_SPEED_LEVEL,
    BOMB_PROBABILITY
} from './config'
import { getRenderColor } from './BlockBehavior'
import { ScoringSystem } from './ScoringSystem'
import { CollisionDetector } from './CollisionDetector'
import { Rules } from './Rules'
import { Piece } from './Piece'



export class TetrisEngine {
    constructor(canvas, nextCanvas, holdCanvas, callbacks = {}) {
        // 1. 渲染系统
        this.renderer = new TetrisRenderer(canvas, nextCanvas, holdCanvas)
        
        // 2. 粒子系统 (对象池优化)
        this.particleSystem = new ParticleSystem()
        
        // 3. 音效系统
        this.sound = new SoundManager()
        
        // 4. 计分系统
        this.scoring = new ScoringSystem()

        this.callbacks = callbacks

        // 游戏状态
        this.board = this.createMatrix(COLS, ROWS)
        this.bag = []
        this.currentPiece = null
        this.nextPiece = null
        this.holdPiece = null
        this.canHold = true
        this.lastMoveWasRotate = false
        this.lastMoveWasRotate180 = false
        
        this.dropCounter = 0
        this.dropInterval = DEFAULT_DROP_INTERVAL
        this.lockDelayCounter = 0
        
        // 游戏循环控制
        this.lastTime = 0
        this.accumulator = 0
        this.timeStep = 1000 / FPS // 60 FPS Logic Update
        this.state = GAME_STATES.READY
        this.animationId = null
        
        this.ghostY = 0 // 缓存幽灵方块 Y 坐标
        
        // 渲染优化标记
        this.nextDirty = true
        this.holdDirty = true
        
        this.isThemeLocked = false // 新增：主题锁定状态

        this.resetBoard()
        this.nextPiece = null
        this.currentPiece = null
        this.ghostY = 0
        
        // 初始渲染
        this.renderer.drawNextPiece(null)
        this.renderer.render(this, this.particleSystem)
    }

    createMatrix(w, h) {
        const matrix = []
        while (h--) {
            matrix.push(new Array(w).fill(0))
        }
        return matrix
    }

    resetBoard() {
        this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(0))
        this.renderer.markDirty()
    }

    checkThemeUpdate() {
        if (this.isThemeLocked) return // 如果锁定，不更新主题

        const targetTheme = [...THEME_THRESHOLDS]
            .reverse()
            .find(t => this.scoring.score >= t.score)
            ?.theme || 'classic'
            
        if (this.renderer.currentTheme !== targetTheme) {
            this.renderer.setTheme(targetTheme)
            // 主题改变时，强制重绘预览和暂存区，确保样式同步
            this.nextDirty = true
            this.holdDirty = true
        }
    }

    toggleThemeLock() {
        this.isThemeLocked = !this.isThemeLocked
        if (!this.isThemeLocked) {
            this.checkThemeUpdate()
        }
        
        if (this.callbacks.onThemeLockChange) {
            this.callbacks.onThemeLockChange(this.isThemeLocked)
        }
        
        return this.isThemeLocked
    }


    start() {
        if (this.animationId) cancelAnimationFrame(this.animationId)
        this.resetBoard()
        this.particleSystem.clear()
        this.scoring.reset()
        
        this.dropInterval = DEFAULT_DROP_INTERVAL
        this.state = GAME_STATES.PLAYING
        
        // 重置主题状态
        this.isThemeLocked = false
        this.checkThemeUpdate()
        
        this.holdPiece = null
        this.canHold = true
        this.holdDirty = true
        this.renderer.drawHoldPiece(null)
        
        this.bag = []
        this.callbacks.onScore({ score: 0, lines: 0, level: 1, combo: 0 })
        
        this.currentPiece = this.nextPiece || this.createPiece()
        this.nextPiece = this.createPiece()
        this.nextDirty = true
        
        this.updateGhost() // 更新幽灵方块
        this.renderer.drawNextPiece(this.nextPiece)
        
        this.lastTime = performance.now()
        this.accumulator = 0
        this.dropCounter = 0
        
        this.update(this.lastTime)
    }

    pause() {
        if (this.state === GAME_STATES.PLAYING) {
            this.state = GAME_STATES.PAUSED
            this.sound.pause()
            cancelAnimationFrame(this.animationId)
            return true
        } else if (this.state === GAME_STATES.PAUSED) {
            this.state = GAME_STATES.PLAYING
            this.sound.resume()
            this.lastTime = performance.now()
            this.update(this.lastTime)
            return false
        }
        return this.state === GAME_STATES.PAUSED
    }

    get isPaused() {
        return this.state === GAME_STATES.PAUSED
    }

    get isGameOver() {
        return this.state === GAME_STATES.GAMEOVER
    }

    createPiece() {
        // 一定概率生成炸弹方块 (独立于 7-Bag 机制)
        if (Math.random() < BOMB_PROBABILITY) {
            return new Piece(
                BLOCK_TYPES.BOMB,
                [[BLOCK_TYPES.BOMB]],
                Math.floor(COLS / 2),
                0
            )
        }

        // 7-Bag 机制：保证每7个方块里包含所有7种形状
        if (this.bag.length === 0) {
            this.fillBag()
        }

        const typeId = this.bag.pop()
        const shape = SHAPES[typeId]
        // Deep copy shape
        const matrix = shape.map(row => [...row])
        
        return new Piece(
            typeId,
            matrix,
            Math.floor((COLS - matrix[0].length) / 2),
            0
        )
    }

    fillBag() {
        // 创建包含 1-7 的数组
        const pieces = [1, 2, 3, 4, 5, 6, 7]
        // Fisher-Yates 洗牌算法
        for (let i = pieces.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
        }
        this.bag = pieces
    }

    // 优化后的游戏循环：解耦渲染与逻辑
    update(time = 0) {
        if (this.state === GAME_STATES.PAUSED || this.state === GAME_STATES.GAMEOVER) return

        const deltaTime = time - this.lastTime
        this.lastTime = time
        
        // 修复 Accumulator 溢出：限制单帧最大时间，防止"死亡螺旋"
        // 如果切后台或卡顿导致 deltaTime 过大，只计算最近的 100ms
        this.accumulator += Math.min(deltaTime, 100)

        // 固定步长更新逻辑
        while (this.accumulator >= this.timeStep) {
            if (this.state === GAME_STATES.PLAYING) {
                this.updateLogic(this.timeStep)
            }
            // 粒子系统也使用固定步长更新，保证在不同刷新率下速度一致
            this.particleSystem.update()
            this.accumulator -= this.timeStep
        }

        // 渲染
        this.renderer.render(this, this.particleSystem)
        
        // 重置脏标记 (在 render 之后)
        this.nextDirty = false
        this.holdDirty = false
        
        this.animationId = requestAnimationFrame(this.update.bind(this))
    }

    updateLogic(dt) {
        this.dropCounter += dt
        if (this.dropCounter > this.dropInterval) {
            this.drop()
        }

        if (this.isLanded()) {
            this.lockDelayCounter += dt
            if (this.lockDelayCounter > LOCK_DELAY_MS) {
                this.drop(false, true)
            }
        } else {
            this.lockDelayCounter = 0
        }
    }

    // 计算并更新幽灵方块位置
    updateGhost() {
        if (!this.currentPiece) return
        
        // 从当前位置开始向下探测
        let dy = 0
        while (!CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + dy + 1)) {
            dy++
        }
        this.ghostY = this.currentPiece.y + dy
    }

    drop(isUserAction = false, forceLock = false) {
        this.currentPiece.y++
        if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
            this.currentPiece.y--
            
            // 只有在以下情况才锁定：
            // 1. 强制锁定 (forceLock) - 如硬降
            // 2. 锁定延迟超时 (lockDelayCounter > LOCK_DELAY_MS)
            // 注意：软降 (isUserAction) 不再直接锁定，允许滑动 (Standard Rule)
            if (forceLock || this.lockDelayCounter > LOCK_DELAY_MS) {
                this.lockPiece()
            } else {
                // 触底但未锁定，等待锁定延迟
                // 这里什么都不做，等待 update 循环中的 lockDelayCounter 触发
            }
        } else {
            this.handleFalling(isUserAction)
        }
    }
    
    // 状态管理优化：提取下落逻辑
    handleFalling(isUserAction) {
        this.dropCounter = 0
        this.lastMoveWasRotate = false // Reset rotation flag on move
        
        // Standard Rule: Reset lock counter ONLY when piece falls to a NEW lowest row
        if (this.currentPiece) {
            if (this.currentPiece.y > (this.currentPiece.lowestY || 0)) {
                this.currentPiece.lowestY = this.currentPiece.y
                this.currentPiece.lockResetCount = 0
                this.lockDelayCounter = 0 // 下落也重置锁定延迟
            }
        }
        
        // 优化：使用 collide 检测下方碰撞，避免创建 ghost 对象
        const isLanded = CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)

        if (isUserAction) {
            if (isLanded) {
                this.sound.land() // 软降触底播放音效
                // 软降触底不应立即锁定，而是重置 dropCounter 并允许滑动
                // 只有硬降才强制锁定
                this.dropCounter = 0 
            } else {
                this.sound.move()
            }
        } else if (isLanded) {
            // 自然下落触底
            this.sound.land()
            if (this.dropInterval > 600) {
                this.dropCounter = this.dropInterval - 600
            }
        }
    }

    // 状态管理优化：提取锁定逻辑
    lockPiece() {
        // Check Spins before merge (must be done before piece is added to board)
        let spinLabel = null
        if (this.lastMoveWasRotate) {
            spinLabel = Rules.checkTSpin(this.board, this.currentPiece, this.lastMoveWasRotate, this.lastMoveWasRotate180)
            
            if (!spinLabel && CollisionDetector.isImmobile(this.board, this.currentPiece)) {
                 const typeNames = [null, 'i', 'j', 'l', 'o', 's', 't', 'z', 'bomb']
                 spinLabel = (typeNames[this.currentPiece.type] || 'all') + '-spin'
            }
        }
        
        this.merge(this.board, this.currentPiece)
        
        // 如果 merge 导致游戏结束 (Lock Out)，立即停止
        if (this.state === GAME_STATES.GAMEOVER) return

        this.sound.drop()
        this.arenaSweep(spinLabel)
        
        this.spawnNextPiece()
    }
    
    // 状态管理优化：提取生成新方块逻辑
    spawnNextPiece() {
        this.currentPiece = this.nextPiece
        this.nextPiece = this.createPiece()
        this.nextDirty = true // 标记 Next 画布需要重绘
        
        this.updateGhost() // 新方块生成，更新幽灵方块
        this.canHold = true
        this.lastMoveWasRotate = false
        this.lockDelayCounter = 0 // 重置锁定延迟
        
        if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
            this.gameOver()
        }
        this.dropCounter = 0
    }

    arenaSweep(spinLabel = null) {
        const pieceX = this.currentPiece.x
        const pieceY = this.currentPiece.y
        const pieceMatrix = this.currentPiece.matrix

        let rowCount = 0
        outer: for (let y = this.board.length - 1; y >= 0; --y) {
            for (let x = 0; x < this.board[y].length; ++x) {
                if (this.board[y][x] === 0) {
                    continue outer
                }
            }
            
            this.particleSystem.createRowExplosion(y, this.board[y])
            this.renderer.markDirty()

            const row = this.board.splice(y, 1)[0].fill(0)
            this.board.unshift(row)
            ++y
            rowCount++
        }
        
        // Perfect Clear (全清)
        const isPerfectClear = this.board.every(row => row.every(cell => cell === 0))
        
        const result = this.scoring.calculate(rowCount, spinLabel, isPerfectClear)
        
        if (result.roundScore > 0 || result.event) {
             if (result.event) {
                this.particleSystem.createConfetti()
                if (this.sound) this.sound.milestone()
                
                // Spin 特效
                if (spinLabel) {
                    pieceMatrix.forEach((row, py) => {
                        row.forEach((val, px) => {
                            if (val !== 0) {
                                const color = COLORS[val]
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
                this.sound.clear(rowCount)
            }
            
            // Update drop interval based on level
            this.dropInterval = this.scoring.getDropInterval()
            
            this.callbacks.onScore(result)
            this.checkThemeUpdate()
        } else {
             // Reset combo if needed (handled in ScoringSystem, but we might need to notify UI)
             if (result.combo === 0 && this.scoring.combo > 0) {
                 // This case might not happen often as calculate handles reset
             }
             // If combo was reset to 0, we should probably notify UI if it was > 0 before.
             // But calculate returns the NEW combo.
             if (result.combo === 0) {
                 this.callbacks.onScore(result)
             }
        }
    }

    hold() {
        if (!this.canHold || this.state !== GAME_STATES.PLAYING) return
        
        this.sound.move()
        
        if (this.holdPiece === null) {
            this.holdPiece = this.currentPiece.clone()
            this.spawnNextPiece()
        } else {
            const temp = this.currentPiece.clone()
            this.currentPiece = this.holdPiece
            this.holdPiece = temp
            
            // Reset position for the swapped piece
            this.currentPiece.x = Math.floor((COLS - this.currentPiece.matrix[0].length) / 2)
            this.currentPiece.y = 0
            this.currentPiece.rotation = 0
            this.currentPiece.lockResetCount = 0
            this.currentPiece.lowestY = 0
            
            this.updateGhost()
            this.dropCounter = 0
        }
        
        this.holdDirty = true // 标记 Hold 画布需要重绘
        this.canHold = false
    }

    hardDrop() {
        // 优化：直接使用计算好的 ghostY
        if (this.ghostY > this.currentPiece.y) {
            // 触发硬降尾迹特效
            this.particleSystem.createHardDropTrail(this.currentPiece, this.currentPiece.y, this.ghostY)
            
            this.currentPiece.y = this.ghostY
            this.lastMoveWasRotate = false
            this.lastMoveWasRotate180 = false
        }
        this.drop(false, true) // 强制锁定
    }

    isLanded() {
        if (!this.currentPiece) return false
        return CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)
    }

    move(dir) {
        const wasLanded = this.isLanded()
        this.currentPiece.x += dir
        if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
            this.currentPiece.x -= dir
        } else {
            this.sound.move()
            this.lastMoveWasRotate = false
            this.lastMoveWasRotate180 = false
            this.updateGhost() // 移动成功，更新幽灵方块
            
            // Standard Lock Delay Rule:
            // Only reset timer if landed AND under limit (approx 15 moves)
            if (this.isLanded()) {
                if (!wasLanded) this.sound.land() // 移动导致触底，播放音效
                
                if ((this.currentPiece.lockResetCount || 0) < MAX_LOCK_RESETS) {
                    this.lockDelayCounter = 0 // 重置锁定延迟
                    this.currentPiece.lockResetCount = (this.currentPiece.lockResetCount || 0) + 1
                }
            }
        }
    }

    rotate(dir = 1) {
        const wasLanded = this.isLanded()
        const p = this.currentPiece
        const newRotation = (p.rotation + dir + 4) % 4
        
        // 使用 clone 方法
        const clone = p.clone()
        clone.rotation = newRotation
        
        this.rotateMatrix(clone.matrix, dir)
        
        const kicks = Rules.getKicks(p.type, p.rotation, newRotation)

        let kickIndex = 0
        for (const [dx, dy] of kicks) {
            clone.x = p.x + dx
            clone.y = p.y + dy // dy is already adjusted for Y-down
            
            if (!CollisionDetector.check(this.board, clone.matrix, clone.x, clone.y)) {
                // Success
                this.currentPiece.matrix = clone.matrix
                this.currentPiece.rotation = newRotation
                this.currentPiece.x = clone.x
                this.currentPiece.y = clone.y
                this.currentPiece.lastKickIndex = kickIndex // Record kick index for T-Spin Mini detection
                this.sound.rotate()
                this.lastMoveWasRotate = true
                this.lastMoveWasRotate180 = (dir === 2)
                this.updateGhost() // 旋转成功，更新幽灵方块
                
                // Standard Lock Delay Rule
                if (this.isLanded()) {
                    if (!wasLanded) this.sound.land() // 旋转导致触底，播放音效

                    if ((this.currentPiece.lockResetCount || 0) < MAX_LOCK_RESETS) {
                        this.lockDelayCounter = 0 // 重置锁定延迟
                        this.currentPiece.lockResetCount = (this.currentPiece.lockResetCount || 0) + 1
                    }
                }
                return
            }
            kickIndex++
        }
        // Failed all kicks
    }

    rotateMatrix(matrix, dir = 1) {
        if (dir === 2) {
            // 180 degree rotation: Flip both horizontally and vertically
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
        const bombs = []
        let isOffScreen = false

        player.matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    const boardY = y + player.y
                    const boardX = x + player.x

                    // 严格检查边界，防止数组越界报错
                    if (boardY >= 0 && boardY < ROWS && boardX >= 0 && boardX < COLS) {
                        arena[boardY][boardX] = value
                        if (value === BLOCK_TYPES.BOMB) {
                            bombs.push({x: boardX, y: boardY})
                        }
                        
                        // 添加锁定特效
                        const theme = this.renderer.currentTheme || 'classic'
                        this.particleSystem.addLockEffect(boardX, boardY, theme, getRenderColor(value))
                    } else if (boardY < 0) {
                        // 溢出屏幕上方，标记为游戏结束
                        isOffScreen = true
                    }
                }
            })
        })
        
        // 优化：使用增量绘制代替全量重绘
        // 只有当发生消行或炸弹爆炸时（由 arenaSweep 或 triggerExplosion 处理），才需要全量重绘
        this.renderer.drawStaticPiece(player)
        
        if (bombs.length > 0) {
            this.triggerExplosion(bombs)
        }

        if (isOffScreen) {
            this.gameOver()
            return
        }
    }

    triggerExplosion(bombs) {
        this.sound.explode()
        bombs.forEach(b => {
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const ny = b.y + dy
                    const nx = b.x + dx
                    if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
                        if (this.board[ny][nx] !== 0) {
                            this.particleSystem.createBlockExplosion(nx, ny, COLORS[this.board[ny][nx]])
                            this.board[ny][nx] = 0
                        }
                    }
                }
            }
        })
        this.renderer.markDirty()
    }

    gameOver() {
        this.state = GAME_STATES.GAMEOVER
        this.sound.gameOver()
        cancelAnimationFrame(this.animationId)
        this.callbacks.onGameOver(this.scoring.score)
    }
}