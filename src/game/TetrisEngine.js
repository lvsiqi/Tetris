import { SoundManager } from './SoundManager'

export const COLS = 10
export const ROWS = 22
export const BLOCK_SIZE = 30
export const NEXT_BLOCK_SIZE = 25

export const COLORS = [
    null,
    '#00f0f0', // I - Cyan
    '#0000f0', // J - Blue
    '#f0a000', // L - Orange
    '#f0f000', // O - Yellow
    '#00f000', // S - Green
    '#a000f0', // T - Purple
    '#f00000', // Z - Red
    '#ff00ff'  // Bomb - Magenta
]

const SHAPES = [
    [],
    [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
    [[2, 0, 0], [2, 2, 2], [0, 0, 0]], // J
    [[0, 0, 3], [3, 3, 3], [0, 0, 0]], // L
    [[4, 4], [4, 4]], // O
    [[0, 5, 5], [5, 5, 0], [0, 0, 0]], // S
    [[0, 6, 0], [6, 6, 6], [0, 0, 0]], // T
    [[7, 7, 0], [0, 7, 7], [0, 0, 0]], // Z
    [[8]] // Bomb
]

// SRS Wall Kick Data (Standard)
// Adapted for Y-Down coordinate system (Y values inverted from standard SRS)
const JLSTZ_KICKS = {
    '0-1': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
    '1-0': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
    '1-2': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
    '2-1': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
    '2-3': [[0,0], [1,0], [1,-1], [0,2], [1,2]],
    '3-2': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
    '3-0': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
    '0-3': [[0,0], [1,0], [1,-1], [0,2], [1,2]]
}

const I_KICKS = {
    '0-1': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
    '1-0': [[0,0], [2,0], [-1,0], [2,-1], [-1,2]],
    '1-2': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]],
    '2-1': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
    '2-3': [[0,0], [2,0], [-1,0], [2,-1], [-1,2]],
    '3-2': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
    '3-0': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
    '0-3': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]]
}

export class TetrisEngine {
    constructor(canvas, nextCanvas, holdCanvas, callbacks = {}) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.nextCanvas = nextCanvas
        this.nextCtx = nextCanvas.getContext('2d')
        this.holdCanvas = holdCanvas
        this.holdCtx = holdCanvas.getContext('2d')
        this.callbacks = callbacks
        
        this.scaleCanvas(this.canvas)
        this.scaleCanvas(this.nextCanvas, NEXT_BLOCK_SIZE)
        this.scaleCanvas(this.holdCanvas, NEXT_BLOCK_SIZE)

        this.board = this.createMatrix(COLS, ROWS)
        this.bag = []
        this.currentPiece = null
        this.nextPiece = null
        this.holdPiece = null
        this.canHold = true
        this.lastMoveWasRotate = false // Track rotation for T-Spin
        
        this.score = 0
        this.lines = 0
        this.level = 1
        this.combo = 0
        this.b2b = false // Back-to-Back status
        
        this.sound = new SoundManager()
        this.particles = [] // 粒子系统
        this.shockwaves = [] // 冲击波系统
        this.lockEffects = [] // 锁定特效系统

        this.dropCounter = 0
        this.dropInterval = 1000
        this.lockDelayCounter = 0 // 锁定延迟计时器
        this.lastTime = 0
        this.isPaused = false
        this.isGameOver = false
        this.animationId = null
        
        this.resetBoard()
        // 初始化时就生成一个预览方块，让界面不空
        this.nextPiece = this.createPiece()
        this.draw()
    }

    scaleCanvas(canvas, blockSize = BLOCK_SIZE) {
        // 设置画布内部分辨率
        if (canvas === this.canvas) {
            canvas.width = COLS * BLOCK_SIZE
            canvas.height = ROWS * BLOCK_SIZE
        } else {
            canvas.width = 4 * blockSize
            canvas.height = 4 * blockSize
        }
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
    }

    start() {
        if (this.animationId) cancelAnimationFrame(this.animationId)
        this.resetBoard()
        this.score = 0
        this.lines = 0
        this.level = 1
        this.combo = 0
        this.dropInterval = 1000
        this.isPaused = false
        this.isGameOver = false
        
        // 重置暂存区
        this.holdPiece = null
        this.canHold = true
        this.drawHoldPiece() // 立即清空暂存区画布
        
        // 重置随机池
        this.bag = []

        this.callbacks.onScore({ score: 0, lines: 0, level: 1, combo: 0 })
        
        // 如果已经有预览方块（比如初始化时生成的），就用它作为当前方块
        // 否则生成新的
        this.currentPiece = this.nextPiece || this.createPiece()
        this.nextPiece = this.createPiece()
        
        this.lastTime = 0
        this.dropCounter = 0
        this.update()
    }

    pause() {
        if (!this.animationId && !this.isPaused) return
        this.isPaused = !this.isPaused
        if (this.isPaused) {
            this.sound.pause()
            cancelAnimationFrame(this.animationId)
            this.draw() // Redraw to show pause overlay if handled by canvas, but here handled by Vue
        } else {
            this.sound.resume()
            this.lastTime = performance.now()
            this.update()
        }
        return this.isPaused
    }

    createPiece() {
        // 5% 概率生成炸弹方块 (独立于 7-Bag 机制)
        if (Math.random() < 0.05) {
            return {
                matrix: [[8]],
                type: 8,
                x: Math.floor(COLS / 2),
                y: 0,
                rotation: 0,
                lockResetCount: 0,
                lowestY: 0
            }
        }

        // 7-Bag 机制：保证每7个方块里包含所有7种形状
        if (this.bag.length === 0) {
            this.fillBag()
        }

        const typeId = this.bag.pop()
        const shape = SHAPES[typeId]
        // Deep copy shape
        const matrix = shape.map(row => [...row])
        return {
            matrix,
            type: typeId,
            x: Math.floor((COLS - matrix[0].length) / 2),
            y: 0,
            rotation: 0,
            lockResetCount: 0,
            lowestY: 0
        }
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

    update(time = 0) {
        if (this.isPaused || this.isGameOver) return

        const deltaTime = time - this.lastTime
        this.lastTime = time

        this.dropCounter += deltaTime
        if (this.dropCounter > this.dropInterval) {
            this.drop()
        }

        // 锁定延迟逻辑 (Standard Lock Delay)
        if (this.isLanded()) {
            this.lockDelayCounter += deltaTime
            if (this.lockDelayCounter > 500) {
                this.drop(false, true) // 强制锁定
            }
        } else {
            this.lockDelayCounter = 0
        }

        this.updateParticles()
        this.updateShockwaves()
        this.updateLockEffects()
        this.draw()
        this.animationId = requestAnimationFrame(this.update.bind(this))
    }

    updateLockEffects() {
        for (let i = this.lockEffects.length - 1; i >= 0; i--) {
            const effect = this.lockEffects[i]
            effect.life -= 0.02 // 减慢动画速度 (原0.05 -> 0.02)，让闪烁更柔和
            if (effect.life <= 0) {
                this.lockEffects.splice(i, 1)
            }
        }
    }

    draw() {
        // Clear
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)

        // Board
        this.drawMatrix(this.board, { x: 0, y: 0 }, this.ctx)
        
        // Lock Effects (Overlay on board)
        this.drawLockEffects()

        // Particles & Shockwaves
        this.drawParticles()
        this.drawShockwaves()

        // Current Piece
        if (this.currentPiece) {
            this.drawMatrix(this.currentPiece.matrix, { x: this.currentPiece.x, y: this.currentPiece.y }, this.ctx)
            this.drawGhostPiece()
        }

        // Next Piece
        this.drawNextPiece()
        
        // Hold Piece
        this.drawHoldPiece()
    }

    drawLockEffects() {
        if (this.lockEffects.length === 0) return
        
        this.ctx.save()
        this.ctx.globalCompositeOperation = 'lighter' // 叠加高亮模式
        
        this.lockEffects.forEach(effect => {
            const alpha = Math.max(0, effect.life)
            const x = effect.x * BLOCK_SIZE
            const y = effect.y * BLOCK_SIZE
            
            // 1. 方块本体高亮闪烁 (白色叠加) - 降低透明度
            this.ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.25})`
            this.ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE)
            
            // 2. 边框向外扩散波动效果 - 降低透明度
            const scale = 1 + (1 - alpha) * 0.4 // 1.0 -> 1.4
            const offset = (scale - 1) * BLOCK_SIZE / 2
            
            this.ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.4})`
            this.ctx.lineWidth = 2
            this.ctx.strokeRect(
                x - offset,
                y - offset,
                BLOCK_SIZE + offset * 2,
                BLOCK_SIZE + offset * 2
            )
        })
        
        this.ctx.restore()
    }

    updateParticles() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i]
            
            if (p.type === 'confetti') {
                // 彩带特殊的运动逻辑
                p.x += p.vx + Math.sin(p.y * 0.05) * 2 // 飘落效果
                p.y += p.vy
                p.life -= 0.01
            } else {
                // 普通粒子逻辑
                p.x += p.vx
                p.y += p.vy
                p.vy += 0.5 // 重力
                p.life -= 0.02
                
                // 简单的地面碰撞
                if (p.y > this.canvas.height) {
                    p.y = this.canvas.height
                    p.vy *= -0.5
                }
            }

            if (p.life <= 0) {
                this.particles.splice(i, 1)
            }
        }
    }

    drawParticles() {
        this.ctx.save()
        this.ctx.globalCompositeOperation = 'lighter' // 混合模式，让粒子发光
        this.particles.forEach(p => {
            this.ctx.globalAlpha = Math.min(p.life, 1.0)
            this.ctx.fillStyle = p.color
            
            // 绘制旋转的方块碎片
            const size = p.size || 4
            this.ctx.translate(p.x, p.y)
            
            if (p.type === 'confetti') {
                this.ctx.rotate(p.y * 0.1) // 彩带旋转
                this.ctx.fillRect(-size/2, -size/4, size, size/2) // 长条形
            } else {
                this.ctx.rotate(p.life * 10) // 旋转效果
                this.ctx.fillRect(-size/2, -size/2, size, size)
            }
            
            this.ctx.setTransform(1, 0, 0, 1, 0, 0) // 重置变换
        })
        this.ctx.restore()
    }

    createConfetti() {
        // 全屏彩带特效
        for (let i = 0; i < 50; i++) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: -10, // 从屏幕上方开始
                vx: (Math.random() - 0.5) * 2, // 左右轻微飘动
                vy: Math.random() * 3 + 2, // 下落速度
                life: 3.0, // 存活时间长
                color: `hsl(${Math.random() * 360}, 100%, 50%)`, // 彩虹色
                size: Math.random() * 6 + 4,
                type: 'confetti' // 标记为彩带
            })
        }
    }

    updateShockwaves() {
        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            const s = this.shockwaves[i]
            s.radius += s.speed
            s.life -= 0.05
            if (s.life <= 0) {
                this.shockwaves.splice(i, 1)
            }
        }
    }

    drawShockwaves() {
        this.ctx.save()
        this.ctx.globalCompositeOperation = 'lighter'
        this.shockwaves.forEach(s => {
            this.ctx.beginPath()
            this.ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2)
            this.ctx.strokeStyle = `rgba(255, 255, 255, ${s.life})`
            this.ctx.lineWidth = 5 * s.life
            this.ctx.stroke()
        })
        this.ctx.restore()
    }

    createExplosion(y) {
        // 消除行的特效：横向爆发
        for (let x = 0; x < COLS; x++) {
            const color = COLORS[this.board[y][x]] || '#ffffff'
            // 增加粒子数量
            for (let i = 0; i < 12; i++) {
                this.particles.push({
                    x: x * BLOCK_SIZE + BLOCK_SIZE / 2,
                    y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
                    vx: (Math.random() - 0.5) * 15, // 横向速度大
                    vy: (Math.random() - 1.2) * 10, // 主要是向上的冲力
                    life: 1.0 + Math.random() * 0.5,
                    color: color,
                    size: Math.random() * 5 + 2
                })
            }
        }
        
        // 添加一道横向闪光
        this.shockwaves.push({
            x: this.canvas.width / 2,
            y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
            radius: 10,
            speed: 20, // 快速扩散
            life: 1.0
        })
    }

    drawMatrix(matrix, offset, context, isGhost = false) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (value === 8 && !isGhost) {
                        // 炸弹闪烁效果
                        const time = Date.now()
                        context.fillStyle = (Math.floor(time / 150) % 2 === 0) ? '#ffffff' : COLORS[value]
                    } else {
                        context.fillStyle = isGhost ? 'rgba(255, 255, 255, 0.2)' : COLORS[value]
                    }

                    context.fillRect(
                        (x + offset.x) * BLOCK_SIZE,
                        (y + offset.y) * BLOCK_SIZE,
                        BLOCK_SIZE - 1,
                        BLOCK_SIZE - 1
                    )
                    
                    if (!isGhost) {
                        context.lineWidth = 2
                        context.strokeStyle = 'rgba(255, 255, 255, 0.5)'
                        context.strokeRect(
                            (x + offset.x) * BLOCK_SIZE,
                            (y + offset.y) * BLOCK_SIZE,
                            BLOCK_SIZE - 1,
                            BLOCK_SIZE - 1
                        )
                    }
                }
            })
        })
    }

    drawNextPiece() {
        this.nextCtx.fillStyle = '#16213e'
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height)
        
        if (this.nextPiece) {
            const offsetX = (this.nextCanvas.width / NEXT_BLOCK_SIZE - this.nextPiece.matrix[0].length) / 2
            const offsetY = (this.nextCanvas.height / NEXT_BLOCK_SIZE - this.nextPiece.matrix.length) / 2
            
            this.nextPiece.matrix.forEach((row, y) => {
                row.forEach((value, x) => {
                    if (value !== 0) {
                        if (value === 8) {
                            const time = Date.now()
                            this.nextCtx.fillStyle = (Math.floor(time / 150) % 2 === 0) ? '#ffffff' : COLORS[value]
                        } else {
                            this.nextCtx.fillStyle = COLORS[value]
                        }

                        this.nextCtx.fillRect(
                            (x + offsetX) * NEXT_BLOCK_SIZE,
                            (y + offsetY) * NEXT_BLOCK_SIZE,
                            NEXT_BLOCK_SIZE - 1,
                            NEXT_BLOCK_SIZE - 1
                        )
                        this.nextCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
                        this.nextCtx.strokeRect(
                            (x + offsetX) * NEXT_BLOCK_SIZE,
                            (y + offsetY) * NEXT_BLOCK_SIZE,
                            NEXT_BLOCK_SIZE - 1,
                            NEXT_BLOCK_SIZE - 1
                        )
                    }
                })
            })
        }
    }

    drawHoldPiece() {
        this.holdCtx.fillStyle = '#16213e'
        this.holdCtx.fillRect(0, 0, this.holdCanvas.width, this.holdCanvas.height)
        
        if (this.holdPiece) {
            const offsetX = (this.holdCanvas.width / NEXT_BLOCK_SIZE - this.holdPiece.matrix[0].length) / 2
            const offsetY = (this.holdCanvas.height / NEXT_BLOCK_SIZE - this.holdPiece.matrix.length) / 2
            
            this.holdPiece.matrix.forEach((row, y) => {
                row.forEach((value, x) => {
                    if (value !== 0) {
                        if (value === 8) {
                            const time = Date.now()
                            this.holdCtx.fillStyle = (Math.floor(time / 150) % 2 === 0) ? '#ffffff' : COLORS[value]
                        } else {
                            this.holdCtx.fillStyle = this.canHold ? COLORS[value] : '#666666'
                        }

                        this.holdCtx.fillRect(
                            (x + offsetX) * NEXT_BLOCK_SIZE,
                            (y + offsetY) * NEXT_BLOCK_SIZE,
                            NEXT_BLOCK_SIZE - 1,
                            NEXT_BLOCK_SIZE - 1
                        )
                        this.holdCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
                        this.holdCtx.strokeRect(
                            (x + offsetX) * NEXT_BLOCK_SIZE,
                            (y + offsetY) * NEXT_BLOCK_SIZE,
                            NEXT_BLOCK_SIZE - 1,
                            NEXT_BLOCK_SIZE - 1
                        )
                    }
                })
            })
        }
    }

    drawGhostPiece() {
        const ghost = { ...this.currentPiece, matrix: this.currentPiece.matrix, y: this.currentPiece.y }
        while (!this.collide(this.board, ghost)) {
            ghost.y++
        }
        ghost.y--
        this.drawMatrix(this.currentPiece.matrix, { x: ghost.x, y: ghost.y }, this.ctx, true)
    }

    drop(isUserAction = false, forceLock = false) {
        this.currentPiece.y++
        if (this.collide(this.board, this.currentPiece)) {
            this.currentPiece.y--
            
            // 只有在以下情况才锁定：
            // 1. 强制锁定 (forceLock) - 如硬降
            // 2. 锁定延迟超时 (lockDelayCounter > 500)
            // 注意：软降 (isUserAction) 不再直接锁定，允许滑动 (Standard Rule)
            if (forceLock || this.lockDelayCounter > 500) {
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
                this.sound.drop()
                this.arenaSweep(spinLabel)
                this.currentPiece = this.nextPiece
                this.nextPiece = this.createPiece()
                this.canHold = true
                this.lastMoveWasRotate = false
                this.lockDelayCounter = 0 // 重置锁定延迟
                
                if (this.collide(this.board, this.currentPiece)) {
                    this.gameOver()
                }
                this.dropCounter = 0
            } else {
                // 触底但未锁定，等待锁定延迟
                // 这里什么都不做，等待 update 循环中的 lockDelayCounter 触发
            }
        } else {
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
            
            const ghost = { ...this.currentPiece, y: this.currentPiece.y + 1 }
            const isLanded = this.collide(this.board, ghost)

            if (isUserAction) {
                if (isLanded) {
                    this.sound.land() // 软降触底播放音效
                    this.drop(true) // 递归调用以锁定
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
            const testPiece = {
                ...this.currentPiece,
                x: this.currentPiece.x + dir.x,
                y: this.currentPiece.y + dir.y
            }
            return this.collide(this.board, testPiece)
        })
    }

    arenaSweep(spinLabel = null) {
        let rowCount = 0
        outer: for (let y = this.board.length - 1; y >= 0; --y) {
            for (let x = 0; x < this.board[y].length; ++x) {
                if (this.board[y][x] === 0) {
                    continue outer
                }
            }
            
            this.createExplosion(y)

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

            // Base Score Calculation
            if (spinType === 't-spin') {
                const tSpinPoints = [400, 800, 1200, 1600]
                roundScore = (tSpinPoints[rowCount] || 1600) * this.level
                specialEvent = 't-spin'
                isDifficult = true
            } else if (spinType === 't-spin-mini') {
                const miniPoints = [100, 200, 400, 600] // Mini T-Spin scores are lower
                roundScore = (miniPoints[rowCount] || 100) * this.level
                specialEvent = 't-spin-mini'
                isDifficult = true // Mini usually counts for B2B
            } else if (spinType && spinType.endsWith('-spin')) {
                // Generic Spin (J-Spin, L-Spin, etc.)
                roundScore = 400 * Math.max(1, rowCount) * this.level
                specialEvent = spinType
                isDifficult = true // Let's reward All-Spin as difficult
            } else {
                const points = [0, 100, 300, 500, 800]
                roundScore = points[rowCount] * this.level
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
                    roundScore = Math.floor(roundScore * 1.5)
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
                roundScore += 50 * this.combo * this.level
                
                // Combo ≥ 8 时触发彩带庆祝
                if (this.combo >= 8) {
                    this.createConfetti()
                    if (this.sound) this.sound.milestone()
                }
            }

            this.score += roundScore
            this.lines += rowCount
            this.level = Math.floor(this.lines / 10) + 1
            this.dropInterval = Math.max(100, 1000 - (this.level - 1) * 100)
            
            // Effects
            if (specialEvent) {
                this.createConfetti()
                if (this.sound) this.sound.milestone()
            }
            
            // Perfect Clear (全清)
            const isPerfectClear = this.board.every(row => row.every(cell => cell === 0))
            if (isPerfectClear) {
                specialEvent = 'perfect'
                this.createConfetti()
                if (this.sound) this.sound.milestone()
                this.score += 2000 * this.level
            }

            this.callbacks.onScore({
                score: this.score,
                lines: this.lines,
                level: this.level,
                combo: this.combo,
                event: specialEvent
            })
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
            this.holdPiece = {
                matrix: this.currentPiece.matrix,
                type: this.currentPiece.type
            }
            this.currentPiece = this.nextPiece
            this.nextPiece = this.createPiece()
        } else {
            const temp = {
                matrix: this.currentPiece.matrix,
                type: this.currentPiece.type
            }
            // Restore held piece, reset rotation
            this.currentPiece = {
                matrix: this.holdPiece.matrix,
                type: this.holdPiece.type,
                x: 0, y: 0,
                rotation: 0,
                lockResetCount: 0,
                lowestY: 0
            }
            this.holdPiece = temp
        }
        
        // Reset position
        this.currentPiece.x = Math.floor((COLS - this.currentPiece.matrix[0].length) / 2)
        this.currentPiece.y = 0
        this.currentPiece.rotation = 0 // Ensure rotation is reset
        this.currentPiece.lockResetCount = 0
        this.currentPiece.lowestY = 0
        
        this.canHold = false
        this.dropCounter = 0
    }

    hardDrop() {
        let moved = false
        while (!this.collide(this.board, this.currentPiece)) {
            this.currentPiece.y++
            moved = true
        }
        this.currentPiece.y--
        if (moved) this.lastMoveWasRotate = false
        this.drop(false, true) // 强制锁定
    }

    isLanded() {
        if (!this.currentPiece) return false
        const ghost = { ...this.currentPiece, y: this.currentPiece.y + 1 }
        return this.collide(this.board, ghost)
    }

    move(dir) {
        const wasLanded = this.isLanded()
        this.currentPiece.x += dir
        if (this.collide(this.board, this.currentPiece)) {
            this.currentPiece.x -= dir
        } else {
            this.sound.move()
            this.lastMoveWasRotate = false
            
            // Standard Lock Delay Rule:
            // Only reset timer if landed AND under limit (approx 15 moves)
            if (this.isLanded()) {
                if (!wasLanded) this.sound.land() // 移动导致触底，播放音效
                
                if ((this.currentPiece.lockResetCount || 0) < 15) {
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
        const clone = {
            ...p,
            matrix: p.matrix.map(row => [...row]),
            rotation: newRotation
        }
        
        this.rotateMatrix(clone.matrix, dir)
        
        let kicks = null
        if (p.type === 1) { // I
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
                
                // Standard Lock Delay Rule
                if (this.isLanded()) {
                    if (!wasLanded) this.sound.land() // 旋转导致触底，播放音效

                    if ((this.currentPiece.lockResetCount || 0) < 15) {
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

    collide(arena, player) {
        const [m, o] = [player.matrix, player]
        for (let y = 0; y < m.length; ++y) {
            for (let x = 0; x < m[y].length; ++x) {
                if (m[y][x] !== 0) {
                    const ny = y + o.y
                    const nx = x + o.x
                    
                    // 1. 底部越界检查
                    if (ny >= ROWS) return true
                    
                    // 2. 左右墙壁越界检查
                    if (nx < 0 || nx >= COLS) return true
                    
                    // 3. 堆叠碰撞检查 (忽略上方越界的情况，因为方块可以从上方进入)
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
                        if (value === 8) {
                            bombs.push({x: boardX, y: boardY})
                        }
                        
                        // 添加锁定特效
                        this.lockEffects.push({
                            x: boardX,
                            y: boardY,
                            life: 1.0 // 初始生命值
                        })
                    } else if (boardY < 0) {
                        // 溢出屏幕上方，标记为游戏结束
                        isOffScreen = true
                    }
                }
            })
        })
        
        if (isOffScreen) {
            this.gameOver()
            return
        }
        
        if (bombs.length > 0) {
            this.triggerExplosion(bombs)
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
                            this.createBlockExplosion(nx, ny, this.board[ny][nx])
                            this.board[ny][nx] = 0
                        }
                    }
                }
            }
        })
    }

    createBlockExplosion(x, y, colorIndex) {
        const color = COLORS[colorIndex] || '#ffffff'
        // 炸弹爆炸：更剧烈，四散飞溅
        for (let i = 0; i < 30; i++) {
            const speed = Math.random() * 15 + 5
            const angle = Math.random() * Math.PI * 2
            this.particles.push({
                x: x * BLOCK_SIZE + BLOCK_SIZE / 2,
                y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 1.0 + Math.random() * 0.5,
                color: Math.random() > 0.5 ? '#ffaa00' : '#ffffff', // 火花颜色
                size: Math.random() * 6 + 3
            })
        }
        
        // 冲击波
        this.shockwaves.push({
            x: x * BLOCK_SIZE + BLOCK_SIZE / 2,
            y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
            radius: 10,
            speed: 15,
            life: 1.0
        })
    }

    gameOver() {
        this.isGameOver = true
        this.sound.gameOver()
        cancelAnimationFrame(this.animationId)
        this.callbacks.onGameOver(this.score)
    }
}
