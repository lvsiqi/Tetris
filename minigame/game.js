/**
 * 俄罗斯方块微信小游戏入口
 *
 * 重构版本 v2.0：
 * - 使用新的 5 层分层渲染系统 (GameRenderer)
 * - 使用统一的输入控制器 (InputController)
 * - 游戏逻辑与渲染完全分离
 * - 视觉风格：宇宙星空背景 + 科幻 HUD + 复古掌机控制
 */

import { TetrisEngine } from './game/core/TetrisEngine'
import { TetrisRenderer } from './game/systems/TetrisRenderer'
import { SoundManager } from './game/systems/SoundManager'
import { HapticManager } from './game/systems/HapticManager'
import { GameRenderer } from './ui/renderer/GameRenderer'
import { InputController } from './ui/renderer/InputController'
import { createOffscreenCanvas } from './adapters/canvas'
import { getDevicePixelRatio, requestAnimationFrame } from './adapters/device'
import { initAudio } from './adapters/audio'
import { COLS, ROWS, BLOCK_SIZE, NEXT_BLOCK_SIZE, GAME_STATES } from './game/config/constants'
import { THEME_THRESHOLDS, SCORE_MILESTONES } from './game/config/gameConfig'

class Game {
    constructor() {
        // 游戏状态
        this.engine = null
        this.score = 0
        this.level = 1
        this.lines = 0

        // UI 系统
        this.uiRenderer = null
        this.inputController = null

        // 游戏核心渲染器（处理方块绘制逻辑/主题）
        this.coreRenderer = null

        // 游戏循环 ID
        this.gameLoopId = null

        // 主题管理
        this.currentThemeIndex = 0
        this.isThemeLocked = false
    }

    /**
     * 初始化游戏
     */
    init() {
        console.log('[Game] Initializing...')

        // 1. 初始化音效系统
        initAudio()

        // 2. 初始化 UI 渲染系统（5 层 Canvas 架构）
        this.uiRenderer = new GameRenderer()
        const layout = this.uiRenderer.getLayout()
        const dpr = getDevicePixelRatio()

        console.log('[Game] Layout calculated:', {
            screen: `${layout.screenWidth}x${layout.screenHeight}`,
            gameBoard: `${layout.gameBoard.width}x${layout.gameBoard.height}`,
            cellSize: layout.gameBoard.cellSize
        })

        // 3. 创建游戏核心所需的离屏 Canvas
        const gameWidth = COLS * BLOCK_SIZE
        const gameHeight = ROWS * BLOCK_SIZE
        const previewSize = 4 * NEXT_BLOCK_SIZE

        const gameCanvas = createOffscreenCanvas(gameWidth * dpr, gameHeight * dpr)
        const nextCanvas = createOffscreenCanvas(previewSize * dpr, previewSize * dpr)
        const holdCanvas = createOffscreenCanvas(previewSize * dpr, previewSize * dpr)

        // 4. 初始化游戏核心渲染器（主题系统）
        this.coreRenderer = new TetrisRenderer(gameCanvas, nextCanvas, holdCanvas)

        // 5. 初始化音效和震动
        const sound = new SoundManager()
        sound.init()
        const haptics = new HapticManager()

        // 6. 初始化游戏引擎
        this.engine = new TetrisEngine(
            gameCanvas,
            nextCanvas,
            holdCanvas,
            {
                onScore: (result) => this.onScoreUpdate(result),
                onGameOver: (score) => this.onGameOver(score)
            },
            {
                renderer: this.coreRenderer,
                sound,
                haptics
            }
        )

        // 7. 初始化输入控制器
        this._initInputController()

        // 8. 连接 UI 渲染器和游戏引擎
        this._connectRenderers()

        // 9. 初始化 UI 并启动渲染循环
        this.uiRenderer.init()
        this.uiRenderer.start()

        // 10. 设置游戏状态为就绪
        this.uiRenderer.updateGameState({ status: 'ready' })

        console.log('[Game] Initialization complete')
    }

    /**
     * 初始化输入控制器
     */
    _initInputController() {
        const layout = this.uiRenderer.getLayout()

        this.inputController = new InputController(layout, {
            // 动作触发回调
            onAction: (action) => this._handleAction(action),

            // 按钮按下回调（视觉反馈）
            onButtonDown: (action) => {
                this.uiRenderer.setButtonPressed(action, true)
            },

            // 按钮释放回调
            onButtonUp: (action) => {
                this.uiRenderer.setButtonPressed(action, false)
            },

            // 样式切换回调
            onStyleChange: (mode) => {
                if (this.uiRenderer.controlsLayer) {
                    this.uiRenderer.controlsLayer.setStyleMode(mode)
                }
            }
        })

        this.inputController.init()
    }

    /**
     * 连接 UI 渲染器和游戏引擎
     * 让 UI 渲染器能够使用主题系统的绘制方法
     */
    _connectRenderers() {
        // 设置方块绘制策略（从主题系统获取）
        const gameBoardLayer = this.uiRenderer.gameBoardLayer

        gameBoardLayer.setDrawBlockStrategy((ctx, matrix, offset, blockSize, filter) => {
            // 使用核心渲染器的当前主题绘制
            if (this.coreRenderer.currentDrawStrategy) {
                this.coreRenderer.currentDrawStrategy(ctx, matrix, offset, blockSize, filter)
            }
        })
    }

    /**
     * 处理输入动作
     */
    _handleAction(action) {
        // 游戏未开始时
        if (this.engine.state === GAME_STATES.READY) {
            if (action === 'gameArea' || action === 'hardDrop' || action === 'rotate') {
                this.start()
            }
            return
        }

        // 游戏结束时
        if (this.engine.state === GAME_STATES.GAMEOVER) {
            if (action === 'gameArea' || action === 'hardDrop' || action === 'rotate') {
                this.restart()
            }
            return
        }

        // 暂停状态下只响应暂停键和游戏区域点击
        if (this.engine.state === GAME_STATES.PAUSED) {
            if (action === 'pause' || action === 'gameArea') {
                this.togglePause()
            }
            return
        }

        // 游戏进行中
        switch (action) {
            case 'moveLeft':
                this.engine.move(-1)
                break
            case 'moveRight':
                this.engine.move(1)
                break
            case 'softDrop':
                this.engine.drop(true)
                break
            case 'hardDrop':
                this.engine.hardDrop()
                break
            case 'rotate':
                this.engine.rotate(1)
                break
            case 'rotateLeft':
                this.engine.rotate(-1)
                break
            case 'hold':
                this.engine.hold()
                break
            case 'pause':
            case 'gameArea': // 点击游戏区域也触发暂停
                this.togglePause()
                break
            case 'lockTheme':
                this.lockTheme()
                break
            case 'prevTheme':
                this.switchTheme(-1)
                break
            case 'nextTheme':
                this.switchTheme(1)
                break
        }
    }

    /**
     * 获取当前已解锁的主题列表
     */
    getUnlockedThemes() {
        return THEME_THRESHOLDS.filter(t => this.score >= t.score).map(t => t.theme)
    }

    /**
     * 锁定当前主题
     */
    lockTheme() {
        this.isThemeLocked = !this.isThemeLocked
        const status = this.isThemeLocked ? '已锁定' : '已解锁'
        wx.showToast({
            title: `主题${status}`,
            icon: 'none',
            duration: 1500
        })
        // 震动反馈
        wx.vibrateShort({ type: 'medium' })
    }

    /**
     * 切换主题
     * @param {number} direction - 1 (Next) or -1 (Prev)
     */
    switchTheme(direction) {
        const unlockedThemes = this.getUnlockedThemes()
        if (unlockedThemes.length <= 1) {
             wx.showToast({
                title: '暂无更多主题',
                icon: 'none'
            })
            return
        }

        // 找到当前主题在解锁列表中的索引
        let currentIndex = unlockedThemes.indexOf(this.coreRenderer.currentTheme)
        if (currentIndex === -1) currentIndex = 0

        // 计算新索引
        let newIndex = (currentIndex + direction + unlockedThemes.length) % unlockedThemes.length
        const newTheme = unlockedThemes[newIndex]
        
        this.coreRenderer.setTheme(newTheme)
        
        // 切换后自动锁定，防止分数变化时自动跳回
        this.isThemeLocked = true
        
        wx.showToast({
            title: `主题: ${newTheme}`,
            icon: 'none',
            duration: 1000
        })
    }

    /**
     * 检查并切换主题
     */
    checkThemeUpdate(score) {
        // 如果主题已锁定，则不自动切换
        if (this.isThemeLocked) return

        let targetTheme = 'classic'

        for (const threshold of THEME_THRESHOLDS) {
            if (score >= threshold.score) {
                targetTheme = threshold.theme
            } else {
                break
            }
        }

        if (this.coreRenderer.currentTheme !== targetTheme) {
            console.log(`[Game] Score ${score}: Switching theme to ${targetTheme}`)
            this.engine.setTheme(targetTheme)
        }
    }

    /**
     * 开始游戏
     */
    start() {
        console.log('[Game] Starting...')
        this.engine.start()
        this.uiRenderer.updateGameState({ status: 'playing' })

        // 启动游戏渲染同步循环
        this._startGameLoop()
    }

    /**
     * 切换暂停状态
     */
    togglePause() {
        const isPaused = this.engine.pause()
        this.uiRenderer.updateGameState({
            status: isPaused ? 'paused' : 'playing'
        })
    }

    /**
     * 重新开始
     */
    restart() {
        console.log('[Game] Restarting...')
        this.score = 0
        this.level = 1
        this.lines = 0

        // 清空里程碑记录
        this._reachedMilestones = new Set()

        // 清空特效
        this.uiRenderer.effectsLayer.clear()

        this.engine.start()
        this.uiRenderer.updateGameState({
            status: 'playing',
            score: 0,
            level: 1,
            lines: 0,
            combo: 0
        })

        this._startGameLoop()
    }

    /**
     * 启动游戏渲染同步循环
     * 将游戏引擎的数据同步到 UI 渲染器
     */
    _startGameLoop() {
        // 取消之前的循环
        if (this.gameLoopId) {
            // 不需要显式取消，通过状态判断即可
        }

        const gameLoop = () => {
            // 游戏结束时停止
            if (this.engine.state === GAME_STATES.GAMEOVER) {
                return
            }

            // 暂停时继续循环但不更新游戏画面
            if (this.engine.state !== GAME_STATES.PAUSED) {
                // 渲染游戏画面到 UI 层
                this.uiRenderer.renderGame(this.engine)

                // 更新预览方块并触发重新渲染
                this.uiRenderer.hudLayer.updatePreview(
                    this.engine.nextPiece,
                    this.engine.holdPiece
                )
                // 始终刷新 HUD（因为预览可能变化）
                this.uiRenderer.hudLayer.render(this.uiRenderer.gameState)
            }

            this.gameLoopId = requestAnimationFrame(gameLoop)
        }

        gameLoop()
    }

    /**
     * 分数更新回调
     */
    onScoreUpdate(result) {
        this.score = result.score
        this.level = result.level
        this.lines = result.lines

        // 更新 UI
        this.uiRenderer.updateGameState({
            score: result.score,
            level: result.level,
            lines: result.lines,
            combo: result.combo
        })

        // 检查主题切换
        this.checkThemeUpdate(this.score)

        // 添加特效
        // 添加特效
        const effectsLayer = this.uiRenderer.effectsLayer
        
        // 使用方块落点作为特效中心，如果没有则使用屏幕中心
        const effectCol = (result.x !== undefined) ? result.x + 1 : COLS / 2
        const effectRow = (result.y !== undefined) ? result.y : ROWS / 3

        // 有得分或特殊事件时显示飘字
        if (result.roundScore > 0) {
            effectsLayer.addFloatingText(result.roundScore, effectCol, effectRow, result.event)
        }
        // 连击提示（combo > 1 时显示）
        if (result.combo > 1) {
            effectsLayer.setCombo(result.combo)
        }

        // 消除行闪光
        if (result.rowCount > 0) {
            // 从中间位置添加闪光效果
            for (let i = 0; i < result.rowCount; i++) {
                effectsLayer.addClearFlash(centerRow + i)
            }
        }

        // 里程碑提示（检查分数里程碑）
        this._checkMilestone(result.score)
    }

    /**
     * 检查分数里程碑
     */
    _checkMilestone(score) {
        for (const m of SCORE_MILESTONES) {
            // 检查是否刚好达到里程碑（在一定范围内）
            if (score >= m.score && score < m.score + 500 && !this._reachedMilestones?.has(m.score)) {
                if (!this._reachedMilestones) {
                    this._reachedMilestones = new Set()
                }
                this._reachedMilestones.add(m.score)
                this.uiRenderer.effectsLayer.showMilestone(m.text)
                break
            }
        }
    }

    /**
     * 检查并切换主题
     */
    checkThemeUpdate(score) {
        let targetTheme = 'classic'

        for (const threshold of THEME_THRESHOLDS) {
            if (score >= threshold.score) {
                targetTheme = threshold.theme
            } else {
                break
            }
        }

        if (this.coreRenderer.currentTheme !== targetTheme) {
            console.log(`[Game] Score ${score}: Switching theme to ${targetTheme}`)
            this.engine.setTheme(targetTheme)
        }
    }

    /**
     * 游戏结束回调
     */
    onGameOver(finalScore) {
        console.log(`[Game] Game Over! Final Score: ${finalScore}`)

        // 清空预览方块
        this.uiRenderer.hudLayer.updatePreview(null, null)
        this.uiRenderer.hudLayer.render({
            score: finalScore,
            lines: this.lines,
            level: this.level,
            combo: 0
        })

        this.uiRenderer.updateGameState({
            status: 'gameover',
            score: finalScore
        })
    }
}

// ========== 启动游戏 ==========

const game = new Game()
game.init()

// 导出游戏实例供调试
export default game
