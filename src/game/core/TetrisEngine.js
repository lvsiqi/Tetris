import { SoundManager } from '../systems/SoundManager'
import { ParticleSystem } from '../systems/ParticleSystem'
import { TetrisRenderer } from '../systems/TetrisRenderer'
import { HapticManager } from '../systems/HapticManager'
import { 
    COLS, ROWS, SHAPES, COLORS, BLOCK_TYPES, GAME_STATES
} from '../config/constants'
import { 
    LOCK_DELAY_MS, DEFAULT_DROP_INTERVAL, FPS, MAX_LOCK_RESETS, MAX_SPEED_LEVEL,
    BOMB_PROBABILITY, MAX_FRAME_TIME, SOFT_DROP_THRESHOLD
} from '../config/config'
import { getRenderColor } from '../utils/BlockBehavior'
import { ScoringSystem } from '../systems/ScoringSystem'
import { CollisionDetector } from '../utils/CollisionDetector'
import { Rules } from '../utils/Rules'
import { Piece } from '../models/Piece'
import { Randomizer } from '../utils/Randomizer'
import { Arena } from '../models/Arena'
import { BombSystem } from '../systems/BombSystem'
import { TetrisAI } from '../ai/TetrisAI'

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
        
        // AI System
        this.ai = new TetrisAI()
        this.isAutoPlay = false
        this.aiMoveDelay = 100 // AI 思考/操作延迟 (ms)
        this.aiTimer = 0
        this.isAISoftDropping = false // AI 软降状态

        this.currentPiece = null
        this.nextPiece = null
        this.holdPiece = null
        this.canHold = true
        this.lastMoveWasRotate = false
        this.lastMoveWasRotate180 = false
        
        this.dropCounter = 0
        this.dropInterval = DEFAULT_DROP_INTERVAL
        this.lockDelayCounter = 0
        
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

    start() {
        if (this.animationId) cancelAnimationFrame(this.animationId)
        this.resetBoard()
        this.particleSystem.clear()
        this.scoring.reset()
        
        this.dropInterval = DEFAULT_DROP_INTERVAL
        this.state = GAME_STATES.PLAYING
        
        this.holdPiece = null
        this.canHold = true
        this.holdDirty = true
        this.renderer.drawHoldPiece(null)
        
        this.randomizer = new Randomizer() 
        this.callbacks.onScore({ 
            score: 0, lines: 0, level: 1, combo: 0, 
            theme: this.renderer.currentTheme 
        })
        
        this.currentPiece = this.nextPiece || this.createPiece()
        this.nextPiece = this.createPiece()
        this.nextDirty = true
        
        this.updateGhost() 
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
        return this.randomizer.nextPiece()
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
            this.accumulator -= this.timeStep
        }

        this.renderer.render(this, this.particleSystem)
        
        this.nextDirty = false
        this.holdDirty = false
        
        this.animationId = requestAnimationFrame(this.update.bind(this))
    }

    updateLogic(dt) {
        // AI Auto Play Logic
        if (this.isAutoPlay) {
            if (this.isAISoftDropping) {
                // AI 软降模式：快速下落
                this.dropCounter += dt
                // 设定软降速度 (30ms 约等于 33FPS，提供流畅的快速下落感)
                if (this.dropCounter > 30) { 
                    this.drop()
                    this.dropCounter = 0
                }
                
                // 修复：必须处理锁定逻辑，否则方块触底后会卡住
                if (this.isLanded()) {
                    this.lockDelayCounter += dt
                    if (this.lockDelayCounter > LOCK_DELAY_MS) {
                        this.drop(false, true) // 强制锁定
                    }
                } else {
                    this.lockDelayCounter = 0
                }
                return
            }

            this.aiTimer += dt
            if (this.aiTimer >= this.aiMoveDelay) {
                this.aiTimer = 0
                this.performAIMove()
            }
            return // Skip normal gravity when AI is playing
        }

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
        if (this.isAutoPlay && this.state === GAME_STATES.PLAYING) {
            // If turned on during play, ensure we don't wait too long
            this.aiTimer = this.aiMoveDelay
        }
    }

    performAIMove() {
        if (!this.currentPiece || this.state !== GAME_STATES.PLAYING) return

        const { bestRotation, bestX, shouldHold } = this.ai.getBestMove(
            this.board,
            this.currentPiece,
            this.nextPiece,
            this.holdPiece
        )

        if (shouldHold && this.canHold) {
            this.hold()
            // After hold, we have a new piece. 
            // We return immediately. The next update loop will trigger AI for the new piece.
            // To make it seamless, we can set timer to delay so it doesn't look instant.
            this.aiTimer = 0 
            return
        }

        // Apply Rotation
        // We need to rotate from current rotation to bestRotation
        // bestRotation is absolute (0, 1, 2, 3). current is absolute.
        let rotationsNeeded = (bestRotation - this.currentPiece.rotation + 4) % 4
        while (rotationsNeeded > 0) {
            this.rotate(1)
            rotationsNeeded--
        }

        // Apply Movement (X)
        const dx = bestX - this.currentPiece.x
        if (dx !== 0) {
            // We can just set X if we trust the AI's collision check, 
            // but to be safe and trigger effects/sounds, we could move step by step or just set it.
            // Setting it directly is safer for "perfect" AI execution.
            // However, we must ensure no collision on the path if we were simulating real movement.
            // But here we just teleport to the target X for efficiency.
            // Wait, if there are obstacles in the way (overhangs), teleporting might be cheating.
            // But standard Tetris usually allows movement if path is clear.
            // Our AI `getAllPossibleMoves` checks if it can exist at X, Y.
            // It assumes we can move horizontally at Y=0 (spawn).
            // So we should move at Y=currentY (which is usually top).
            
            this.currentPiece.x = bestX
            // Re-validate to be sure (in case of race conditions or weird states)
            if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
                // If invalid, revert (AI made a mistake or state changed)
                this.currentPiece.x -= dx 
            } else {
                this.updateGhost()
            }
        }

        // Execute Drop
        // this.hardDrop()
        this.isAISoftDropping = true // 开启软降
    }

    drop(isUserAction = false, forceLock = false) {
        if (!this.currentPiece) return

        this.currentPiece.y++
        if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
            this.currentPiece.y--
            
            if (forceLock || this.lockDelayCounter > LOCK_DELAY_MS) {
                this.lockPiece()
            } 
        } else {
            this.handleFalling(isUserAction)
        }
    }
    
    handleFalling(isUserAction) {
        this.dropCounter = 0
        this.lastMoveWasRotate = false 
        
        if (this.currentPiece) {
            if (this.currentPiece.y > (this.currentPiece.lowestY || 0)) {
                this.currentPiece.lowestY = this.currentPiece.y
                this.currentPiece.lockResetCount = 0
                this.lockDelayCounter = 0 
            }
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
            if (this.dropInterval > SOFT_DROP_THRESHOLD) {
                this.dropCounter = this.dropInterval - SOFT_DROP_THRESHOLD
            }
        }
        
        // 更新落地状态记录
        this.wasLanded = isLanded
    }

    lockPiece() {
        let spinLabel = null
        if (this.lastMoveWasRotate) {
            spinLabel = Rules.checkTSpin(this.board, this.currentPiece, this.lastMoveWasRotate, this.lastMoveWasRotate180)
            
            if (!spinLabel && CollisionDetector.isImmobile(this.board, this.currentPiece)) {
                 const typeNames = [null, 'i', 'j', 'l', 'o', 's', 't', 'z', 'bomb']
                 spinLabel = (typeNames[this.currentPiece.type] || 'all') + '-spin'
            }
        }
        
        const { hasExploded } = this.merge(this.board, this.currentPiece) || {}
        
        if (this.state === GAME_STATES.GAMEOVER) return

        this.sound.drop()
        this.arenaSweep(spinLabel, hasExploded)
        
        this.spawnNextPiece()
    }
    
    spawnNextPiece() {
        this.currentPiece = this.nextPiece
        this.nextPiece = this.createPiece()
        this.nextDirty = true 
        
        this.updateGhost() 
        this.canHold = true
        this.lastMoveWasRotate = false
        this.lockDelayCounter = 0 
        this.isAISoftDropping = false // 重置 AI 软降状态
        
        if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
            this.gameOver()
        }
        this.dropCounter = 0
    }

    arenaSweep(spinLabel = null, hasExploded = false) {
        const pieceX = this.currentPiece.x
        const pieceY = this.currentPiece.y
        const pieceMatrix = this.currentPiece.matrix

        const { rowCount, clearedRows } = this.arena.sweep()
        
        if (clearedRows.length > 0) {
            clearedRows.forEach(({ index, data }) => {
                this.particleSystem.createRowExplosion(index, data)
            })
            this.renderer.markDirty()
        }
        
        const result = this.scoring.calculate(rowCount, spinLabel, this.arena, hasExploded)

        // 智能预加载：根据当前分数预加载下一个即将解锁的主题
        this.renderer.preloadByScore(result.score)

        if (result.roundScore > 0 || result.event) {
             if (result.event) {
                this.particleSystem.createConfetti()
                if (this.sound) this.sound.milestone()
                if (this.haptics) this.haptics.heavy() 
                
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
                if (this.haptics) this.haptics.medium() 
            }
            
            this.dropInterval = this.scoring.getDropInterval()
            
            this.callbacks.onScore(result)
        } else {
             if (result.combo === 0) {
                 this.callbacks.onScore(result)
             }
        }
    }

    hold() {
        if (!this.canHold || this.state !== GAME_STATES.PLAYING || !this.currentPiece) return
        
        this.sound.move()
        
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
            
            this.updateGhost()
            this.dropCounter = 0
            this.wasLanded = false // 重置落地状态
        }
        
        this.holdDirty = true 
        this.canHold = false
    }

    hardDrop() {
        if (!this.currentPiece) return

        if (this.ghostY > this.currentPiece.y) {
            this.particleSystem.createHardDropTrail(this.currentPiece, this.currentPiece.y, this.ghostY)
            
            this.currentPiece.y = this.ghostY
            this.lastMoveWasRotate = false
            this.lastMoveWasRotate180 = false
            if (this.haptics) this.haptics.heavy() 
        }
        this.drop(false, true) 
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
            
            if (this.isLanded()) {
                if (!wasLanded) this.sound.land() 
                
                if ((this.currentPiece.lockResetCount || 0) < MAX_LOCK_RESETS) {
                    this.lockDelayCounter = 0 
                    this.currentPiece.lockResetCount = (this.currentPiece.lockResetCount || 0) + 1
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
            clone.y = p.y + dy 
            
            if (!CollisionDetector.check(this.board, clone.matrix, clone.x, clone.y)) {
                this.currentPiece.matrix = clone.matrix
                this.currentPiece.rotation = newRotation
                this.currentPiece.x = clone.x
                this.currentPiece.y = clone.y
                this.currentPiece.lastKickIndex = kickIndex 
                this.sound.rotate()
                if (this.haptics) this.haptics.light() 
                this.lastMoveWasRotate = true
                this.lastMoveWasRotate180 = (dir === 2)
                this.updateGhost() 
                if (this.isLanded()) {
                    if (!wasLanded) this.sound.land() 

                    if ((this.currentPiece.lockResetCount || 0) < MAX_LOCK_RESETS) {
                        this.lockDelayCounter = 0 
                        this.currentPiece.lockResetCount = (this.currentPiece.lockResetCount || 0) + 1
                    }
                }
                this.wasLanded = this.isLanded()
                return
            }
            kickIndex++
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

        if (isOffScreen) {
            this.gameOver()
            return { hasExploded: bombs.length > 0 }
        }
        
        return { hasExploded: bombs.length > 0 }
    }



    gameOver() {
        this.state = GAME_STATES.GAMEOVER
        this.sound.gameOver()
        cancelAnimationFrame(this.animationId)
        this.callbacks.onGameOver(this.scoring.score)
    }
}
