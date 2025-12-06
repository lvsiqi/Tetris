import { SoundManager } from '../systems/SoundManager'
import { ParticleSystem } from '../systems/ParticleSystem'
import { TetrisRenderer } from '../systems/TetrisRenderer'
import { HapticManager } from '../systems/HapticManager'
import { THEME_THRESHOLDS } from '../config/gameConfig'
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

export class TetrisEngine {
    constructor(canvas, nextCanvas, holdCanvas, callbacks = {}, dependencies = {}) {
        this.renderer = dependencies.renderer || new TetrisRenderer(canvas, nextCanvas, holdCanvas)
        this.particleSystem = dependencies.particleSystem || new ParticleSystem()
        this.sound = dependencies.sound || new SoundManager()
        this.haptics = dependencies.haptics || new HapticManager()
        this.scoring = dependencies.scoring || new ScoringSystem()
        this.randomizer = dependencies.randomizer || new Randomizer()
        this.callbacks = callbacks

        this.arena = dependencies.arena || new Arena(COLS, ROWS)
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
        
        this.isThemeLocked = false 

        this.resetBoard()
        this.nextPiece = null
        this.currentPiece = null
        this.ghostY = 0
        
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

    checkThemeUpdate() {
        if (this.isThemeLocked) return 

        const targetTheme = [...THEME_THRESHOLDS]
            .reverse()
            .find(t => this.scoring.score >= t.score)
            ?.theme || 'classic'
            
        if (this.renderer.currentTheme !== targetTheme) {
            this.renderer.setTheme(targetTheme)
            this.nextDirty = true
            this.holdDirty = true
            
            // 通知外部主题已变更
            this.callbacks.onScore({
                ...this.scoring.getStats(),
                theme: targetTheme
            })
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

    cycleTheme() {
        // 1. 获取当前分数已解锁的所有主题
        const unlockedThemes = THEME_THRESHOLDS
            .filter(t => this.scoring.score >= t.score)
            .map(t => t.theme)
        
        if (unlockedThemes.length <= 1) return // 只有一个主题，无需切换

        // 2. 找到当前主题的索引
        const currentIndex = unlockedThemes.indexOf(this.renderer.currentTheme)
        
        // 3. 计算下一个主题
        let nextIndex = 0
        if (currentIndex !== -1) {
            nextIndex = (currentIndex + 1) % unlockedThemes.length
        }
        
        const nextTheme = unlockedThemes[nextIndex]
        
        // 4. 切换主题
        if (this.renderer.currentTheme !== nextTheme) {
            this.renderer.setTheme(nextTheme)
            this.nextDirty = true
            this.holdDirty = true
            
            // 5. 手动切换后，自动开启锁定，防止被自动切回
            if (!this.isThemeLocked) {
                this.isThemeLocked = true
                if (this.callbacks.onThemeLockChange) {
                    this.callbacks.onThemeLockChange(this.isThemeLocked)
                }
            }
            
            // 通知外部主题已变更
            this.callbacks.onScore({
                ...this.scoring.getStats(),
                theme: nextTheme
            })
        }
    }

    start() {
        if (this.animationId) cancelAnimationFrame(this.animationId)
        this.resetBoard()
        this.particleSystem.clear()
        this.scoring.reset()
        
        this.dropInterval = DEFAULT_DROP_INTERVAL
        this.state = GAME_STATES.PLAYING
        
        // 如果用户没有手动锁定主题，则根据初始分数检查更新
        // 如果已经锁定（用户手动切换过），则保持当前主题
        if (!this.isThemeLocked) {
            this.checkThemeUpdate()
        }
        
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

    drop(isUserAction = false, forceLock = false) {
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
                this.sound.land() 
                if (this.haptics) this.haptics.medium() 
                this.dropCounter = 0 
            } else {
                this.sound.move()
            }
        } else if (isLanded) {
            this.sound.land()
            if (this.haptics) this.haptics.medium() 
            if (this.dropInterval > SOFT_DROP_THRESHOLD) {
                this.dropCounter = this.dropInterval - SOFT_DROP_THRESHOLD
            }
        }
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
        
        if (CollisionDetector.check(this.board, this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
            this.gameOver()
        }
        this.dropCounter = 0
    }

    arenaSweep(spinLabel = null, hasExploded = false) {
        const pieceX = this.currentPiece.x
        const pieceY = this.currentPiece.y
        const pieceMatrix = this.currentPiece.matrix

        const { rowCount, clearedRows, isPerfectClear } = this.arena.sweep()

        // 如果是炸弹爆炸导致的清屏，不算 Perfect Clear
        const validPerfectClear = isPerfectClear && !hasExploded
        
        if (clearedRows.length > 0) {
            clearedRows.forEach(({ index, data }) => {
                this.particleSystem.createRowExplosion(index, data)
            })
            this.renderer.markDirty()
        }
        
        const result = this.scoring.calculate(rowCount, spinLabel, validPerfectClear)
        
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
            this.checkThemeUpdate()
        } else {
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
            
            this.currentPiece.x = Math.floor((COLS - this.currentPiece.matrix[0].length) / 2)
            this.currentPiece.y = 0
            this.currentPiece.rotation = 0
            this.currentPiece.lockResetCount = 0
            this.currentPiece.lowestY = 0
            
            this.updateGhost()
            this.dropCounter = 0
        }
        
        this.holdDirty = true 
        this.canHold = false
    }

    hardDrop() {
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
        }
    }

    rotate(dir = 1) {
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
            this.triggerExplosion(bombs)
        }

        if (isOffScreen) {
            this.gameOver()
            return { hasExploded: bombs.length > 0 }
        }
        
        return { hasExploded: bombs.length > 0 }
    }

    triggerExplosion(bombs) {
        this.sound.explode()
        
        const explodedCells = this.arena.explode(bombs)
        
        explodedCells.forEach(cell => {
            this.particleSystem.createBlockExplosion(cell.x, cell.y, COLORS[cell.value])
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
