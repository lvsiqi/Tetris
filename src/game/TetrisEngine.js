import { SoundManager } from './SoundManager'
import { ParticleSystem } from './ParticleSystem'
import { TetrisRenderer } from './TetrisRenderer'
import { THEME_THRESHOLDS } from './gameConfig'
import { 
    COLS, ROWS, SHAPES, JLSTZ_KICKS, I_KICKS, KICKS_180, COLORS,
    LOCK_DELAY_MS, DEFAULT_DROP_INTERVAL, FPS, MAX_LOCK_RESETS, SCORING, MAX_SPEED_LEVEL,
    BOMB_PROBABILITY, BLOCK_TYPES
} from './constants'
import { getRenderColor } from './BlockBehavior'

// 优化：使用 Class 定义 Piece，利用 V8 Hidden Class 优化属性访问
class Piece {
    constructor(type, matrix, x, y) {
        this.type = type
        this.matrix = matrix
        this.x = x
        this.y = y
        this.rotation = 0
        this.lockResetCount = 0
        this.lowestY = 0
        this.lastKickIndex = 0
    }
    
    clone() {
        const p = new Piece(this.type, this.matrix.map(row => [...row]), this.x, this.y)
        p.rotation = this.rotation
        p.lockResetCount = this.lockResetCount
        p.lowestY = this.lowestY
        p.lastKickIndex = this.lastKickIndex
        return p
    }
}

export class TetrisEngine {
    constructor(canvas, nextCanvas, holdCanvas, callbacks = {}) {
        // 1. 渲染系统
        this.renderer = new TetrisRenderer(canvas, nextCanvas, holdCanvas)
        
        // 2. 粒子系统 (对象池优化)
        this.particleSystem = new ParticleSystem()
        
        // 3. 音效系统
        this.sound = new SoundManager()
        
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
        
        this.score = 0
        this.lines = 0
        this.level = 1
        this.combo = 0
        this.b2b = false
        
        this.dropCounter = 0
        this.dropInterval = DEFAULT_DROP_INTERVAL
        this.lockDelayCounter = 0
        
        // 游戏循环控制
        this.lastTime = 0
        this.accumulator = 0
        this.timeStep = 1000 / FPS // 60 FPS Logic Update
        this.isPaused = false
        this.isGameOver = false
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
            .find(t => this.score >= t.score)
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
        
        this.score = 0
        this.lines = 0
        this.level = 1
        this.combo = 0
        this.dropInterval = DEFAULT_DROP_INTERVAL
        this.isPaused = false
        this.isGameOver = false
        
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
        if (!this.animationId && !this.isPaused) return
        this.isPaused = !this.isPaused
        if (this.isPaused) {
            this.sound.pause()
            cancelAnimationFrame(this.animationId)
        } else {
            this.sound.resume()
            this.lastTime = performance.now()
            this.update(this.lastTime)
        }
        return this.isPaused
    }

    createPiece() {
        // 5% 概率生成炸弹方块 (独立于 7-Bag 机制)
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
        if (this.isPaused || this.isGameOver) return

        const deltaTime = time - this.lastTime
        this.lastTime = time
        this.accumulator += deltaTime

        // 固定步长更新逻辑
        while (this.accumulator >= this.timeStep) {
            this.updateLogic(this.timeStep)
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
        while (!this.collide(this.board, this.currentPiece, 0, dy + 1)) {
            dy++
        }
        this.ghostY = this.currentPiece.y + dy
    }

    drop(isUserAction = false, forceLock = false) {
        this.currentPiece.y++
        if (this.collide(this.board, this.currentPiece)) {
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
        const isLanded = this.collide(this.board, this.currentPiece, 0, 1)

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
            if (this.currentPiece.type === 6) { // T-Piece
                spinLabel = this.checkTSpin() // Returns 't-spin', 't-spin-mini', or false
            } else {
                if (this.isImmobile()) {
                    const typeNames = [null, 'i', 'j', 'l', 'o', 's', 't', 'z', 'bomb']
                    spinLabel = (typeNames[this.currentPiece.type] || 'all') + '-spin'
                }
            }
        }
        
        this.merge(this.board, this.currentPiece)
        
        // 如果 merge 导致游戏结束 (Lock Out)，立即停止
        if (this.isGameOver) return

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
        
        if (this.collide(this.board, this.currentPiece)) {
            this.gameOver()
        }
        this.dropCounter = 0
    }

    checkTSpin() {
        if (this.currentPiece.type !== 6) return false // 6 is T
        if (!this.lastMoveWasRotate) return false
        
        const { x, y, rotation } = this.currentPiece
        // T-Piece 3x3 matrix corners relative to top-left (x,y)
        const corners = [
            {x: 0, y: 0}, // Top-Left
            {x: 2, y: 0}, // Top-Right
            {x: 0, y: 2}, // Bottom-Left
            {x: 2, y: 2}  // Bottom-Right
        ]
        
        let occupied = 0
        const occupiedCorners = []
        corners.forEach((c, index) => {
            const bx = x + c.x
            const by = y + c.y
            if (bx < 0 || bx >= COLS || by >= ROWS || (by >= 0 && this.board[by][bx] !== 0)) {
                occupied++
                occupiedCorners[index] = true
            } else {
                occupiedCorners[index] = false
            }
        })
        
        if (occupied < 3) return false

        // Determine if it's a Mini T-Spin
        // 180 Spin Rule: Any 180 spin that fits is a proper T-Spin (never Mini)
        if (this.lastMoveWasRotate180) return 't-spin'

        // Standard Rule:
        // If the 5th kick (index 4) was used, it's a proper T-Spin (not Mini)
        if (this.currentPiece.lastKickIndex === 4) return 't-spin'

        // Otherwise, check the two corners the T is pointing to ("front" corners)
        // Rotation 0 (Up): Front corners are Top-Left (0) and Top-Right (1)
        // Rotation 1 (Right): Front corners are Top-Right (1) and Bottom-Right (3)
        // Rotation 2 (Down): Front corners are Bottom-Right (3) and Bottom-Left (2)
        // Rotation 3 (Left): Front corners are Bottom-Left (2) and Top-Left (0)
        
        const frontCornersMap = {
            0: [0, 1],
            1: [1, 3],
            2: [3, 2],
            3: [2, 0]
        }
        
        const frontIndices = frontCornersMap[rotation]
        const frontOccupiedCount = (occupiedCorners[frontIndices[0]] ? 1 : 0) + (occupiedCorners[frontIndices[1]] ? 1 : 0)

        // If both front corners are occupied, it's a proper T-Spin
        // If only one (or zero) front corner is occupied, it's a Mini T-Spin
        if (frontOccupiedCount === 2) {
            return 't-spin'
        } else {
            return 't-spin-mini'
        }
    }

    isImmobile() {
        // Check if the piece is stuck (cannot move Left, Right, or Up)
        // Up check is important for "Spin" detection (overhang)
        const moves = [
            {x: -1, y: 0}, // Left
            {x: 1, y: 0},  // Right
            {x: 0, y: -1}  // Up
        ]
        
        // 必须是刚刚旋转过
        if (!this.lastMoveWasRotate) return false

        return moves.every(dir => {
            return this.collide(this.board, this.currentPiece, dir.x, dir.y)
        })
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
        
        let spinType = spinLabel

        if (rowCount > 0 || spinType) {
            if (rowCount > 0) {
                this.combo += rowCount
                this.sound.clear(rowCount)
            } else {
                // Spin with no lines (e.g. T-Spin Zero) resets combo in some rules, maintains in others.
                // Let's maintain combo for fun.
            }
            
            let roundScore = 0
            let specialEvent = null
            let isDifficult = false
            
            // 限制分数倍率上限，避免难度封顶后分数膨胀
            const scoreMultiplier = Math.min(this.level, MAX_SPEED_LEVEL)

            // Base Score Calculation
            if (spinType === 't-spin') {
                roundScore = (SCORING.T_SPIN[rowCount] || SCORING.T_SPIN[3]) * scoreMultiplier
                specialEvent = 't-spin'
                isDifficult = true
            } else if (spinType === 't-spin-mini') {
                roundScore = (SCORING.MINI_T_SPIN[rowCount] || SCORING.MINI_T_SPIN[0]) * scoreMultiplier
                specialEvent = 't-spin-mini'
                isDifficult = true // Mini usually counts for B2B
            } else if (spinType && spinType.endsWith('-spin')) {
                // Generic Spin (J-Spin, L-Spin, etc.)
                specialEvent = spinType
                // 只有消行才得分，但动作本身会触发特效
                if (rowCount > 0) {
                    roundScore = SCORING.ALL_SPIN_PER_LINE * rowCount * scoreMultiplier
                    isDifficult = true // Let's reward All-Spin as difficult
                }
            } else {
                roundScore = SCORING.BASE[rowCount] * scoreMultiplier
                if (rowCount === 4) {
                    specialEvent = 'tetris'
                    isDifficult = true
                }
            }
            
            // Back-to-Back Bonus
            // Standard Rule: B2B is maintained if the clear is "Difficult" (Tetris or T-Spin/Mini)
            // Even if no lines are cleared (e.g. T-Spin Zero), B2B status should be maintained (or at least not broken).
            // Here we implement: If difficult move, maintain/increment B2B. If normal line clear, break B2B.
            if (isDifficult) {
                if (this.b2b && rowCount > 0) {
                    roundScore = Math.floor(roundScore * SCORING.B2B_MULTIPLIER)
                    specialEvent = 'b2b ' + (specialEvent || '')
                }
                // T-Spin Zero maintains B2B but doesn't get the 1.5x bonus (since score is base)
                // Actually, T-Spin Zero usually doesn't get B2B bonus points, but keeps the flag.
                this.b2b = true
            } else if (rowCount > 0) {
                // Normal line clear breaks B2B
                this.b2b = false
            }

            // Combo Bonus
            if (this.combo > 1 && rowCount > 0) {
                roundScore += SCORING.COMBO_MULTIPLIER * this.combo * scoreMultiplier
                
                // Combo ≥ 8 时触发彩带庆祝
                if (this.combo >= 8) {
                    this.particleSystem.createConfetti()
                    if (this.sound) this.sound.milestone()
                }
            }

            this.score += roundScore
            this.lines += rowCount
            this.level = Math.floor(this.lines / 10) + 1
            
            // 优化速度曲线：
            // Level 1-10: 1000ms -> 100ms (线性减少 100ms)
            // Level 11-20: 100ms -> 20ms (线性减少 8ms)
            // Level 20+: 20ms (锁定在极速)
            if (this.level <= 10) {
                this.dropInterval = 1000 - (this.level - 1) * 100
            } else if (this.level <= MAX_SPEED_LEVEL) {
                this.dropInterval = 100 - (this.level - 10) * 8
            } else {
                this.dropInterval = 20
            }
            this.dropInterval = Math.max(20, this.dropInterval)
            
            // Effects
            if (specialEvent) {
                this.particleSystem.createConfetti()
                if (this.sound) this.sound.milestone()
                
                // Spin 特效：在方块位置产生爆炸
                if (spinType) {
                    pieceMatrix.forEach((row, py) => {
                        row.forEach((val, px) => {
                            if (val !== 0) {
                                // 确保颜色存在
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
            }
            
            // Perfect Clear (全清)
            const isPerfectClear = this.board.every(row => row.every(cell => cell === 0))
            if (isPerfectClear) {
                specialEvent = 'perfect'
                this.particleSystem.createConfetti()
                if (this.sound) this.sound.milestone()
                this.score += SCORING.PERFECT_CLEAR * scoreMultiplier
            }

            this.callbacks.onScore({
                score: this.score,
                lines: this.lines,
                level: this.level,
                combo: this.combo,
                event: specialEvent
            })
            
            this.checkThemeUpdate()
        } else {
            if (this.combo > 0) {
                this.combo = 0
                this.callbacks.onScore({
                    score: this.score,
                    lines: this.lines,
                    level: this.level,
                    combo: 0
                })
            }
        }
    }

    hold() {
        if (!this.canHold || this.isGameOver || this.isPaused) return
        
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
        return this.collide(this.board, this.currentPiece, 0, 1)
    }

    move(dir) {
        const wasLanded = this.isLanded()
        this.currentPiece.x += dir
        if (this.collide(this.board, this.currentPiece)) {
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
        
        let kicks = null
        if (dir === 2) {
            // 180 Rotate Kicks
            kicks = KICKS_180[`${p.rotation}-${newRotation}`]
        } else if (p.type === 1) { // I
            kicks = I_KICKS[`${p.rotation}-${newRotation}`]
        } else if (p.type === 4 || p.type === 8) {
            // O and Bomb: No kicks, just (0,0)
            kicks = [[0,0]]
        } else { // J, L, S, T, Z
            kicks = JLSTZ_KICKS[`${p.rotation}-${newRotation}`]
        }

        if (!kicks) kicks = [[0,0]] // Fallback

        let kickIndex = 0
        for (const [dx, dy] of kicks) {
            clone.x = p.x + dx
            clone.y = p.y + dy // dy is already adjusted for Y-down
            
            if (!this.collide(this.board, clone)) {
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

    collide(arena, player, offsetX = 0, offsetY = 0) {
        const m = player.matrix
        const px = player.x + offsetX
        const py = player.y + offsetY
        
        for (let y = 0; y < m.length; ++y) {
            for (let x = 0; x < m[y].length; ++x) {
                if (m[y][x] !== 0) {
                    const ny = y + py
                    const nx = x + px
                    
                    // 1. 底部越界检查
                    if (ny >= ROWS) return true
                    
                    // 2. 左右墙壁越界检查
                    if (nx < 0 || nx >= COLS) return true
                    
                    // 3. 堆叠碰撞检查 (忽略上方越界的情况，因为方块可以从上方进入)
                    // 修复：确保 ny >= 0，防止访问负索引导致错误，但允许方块在屏幕上方存在
                    if (ny >= 0 && arena[ny][nx] !== 0) return true
                }
            }
        }
        return false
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
        this.isGameOver = true
        this.sound.gameOver()
        cancelAnimationFrame(this.animationId)
        this.callbacks.onGameOver(this.score)
    }
}