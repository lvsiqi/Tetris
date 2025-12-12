/**
 * GameRenderer - 核心渲染管理器
 *
 * 职责：
 * 1. 创建和管理所有 Canvas 层级
 * 2. 协调各层的渲染时机和顺序
 * 3. 统一处理 DPR 缩放
 *
 * 层级架构（Z-index 从低到高）：
 * Layer 1: BackgroundLayer   - 动态星空背景（低频更新）
 * Layer 2: GameBoardLayer    - 游戏主画面（高频更新）
 * Layer 3: EffectsLayer      - 特效层（高频更新）
 * Layer 4: HudLayer          - 顶部信息面板（中频更新）
 * Layer 5: ControlsLayer     - 底部控制按钮（低频更新）
 */

import { getMainCanvas, createOffscreenCanvas } from '../../adapters/canvas'
import { getDevicePixelRatio, requestAnimationFrame, cancelAnimationFrame } from '../../adapters/device'
import { LayoutManager } from './LayoutManager'
import { BackgroundLayer } from './layers/BackgroundLayer'
import { GameBoardLayer } from './layers/GameBoardLayer'
import { EffectsLayer } from './layers/EffectsLayer'
import { HudLayer } from './layers/HudLayer'
import { ControlsLayer } from './layers/ControlsLayer'

export class GameRenderer {
    constructor() {
        // 布局管理器
        this.layout = new LayoutManager()
        this.dpr = getDevicePixelRatio()

        // 主屏 Canvas（上屏显示）
        this.mainCanvas = getMainCanvas()
        this.mainCtx = this.mainCanvas.getContext('2d')

        // 设置主 Canvas 物理尺寸
        const { width, height } = this.layout.getPhysicalSize()
        this.mainCanvas.width = width
        this.mainCanvas.height = height

        // 逻辑尺寸
        this.logicalWidth = this.layout.screenWidth
        this.logicalHeight = this.layout.screenHeight

        // 初始化各渲染层
        this._initLayers()

        // 渲染状态
        this.animationId = null
        this.lastTime = 0
        this.isRunning = false

        // 游戏状态数据（由外部更新）
        this.gameState = {
            status: 'ready',      // ready | playing | paused | gameover
            score: 0,
            lines: 0,
            level: 1,
            highScore: 0,
            combo: 0
        }

        // 按钮按下状态（用于视觉反馈）
        this.pressedButtons = new Set()
    }

    /**
     * 初始化所有渲染层
     */
    _initLayers() {
        const { logicalWidth, logicalHeight, dpr, layout } = this

        // Layer 1: 背景层（离屏，低频更新）
        this.backgroundLayer = new BackgroundLayer(
            createOffscreenCanvas(logicalWidth * dpr, logicalHeight * dpr),
            layout,
            dpr
        )

        // Layer 2: 游戏主画面层（离屏，高频更新）
        const boardWidth = layout.gameBoard.width * dpr
        const boardHeight = layout.gameBoard.height * dpr
        this.gameBoardLayer = new GameBoardLayer(
            createOffscreenCanvas(boardWidth, boardHeight),
            layout,
            dpr
        )

        // Layer 3: 特效层（离屏，高频更新，透明背景）
        this.effectsLayer = new EffectsLayer(
            createOffscreenCanvas(boardWidth, boardHeight),
            layout,
            dpr
        )

        // Layer 4: HUD 层（离屏，中频更新）
        const hudWidth = layout.hud.width * dpr
        const hudHeight = layout.hud.height * dpr
        this.hudLayer = new HudLayer(
            createOffscreenCanvas(hudWidth, hudHeight),
            layout,
            dpr
        )

        // Layer 5: 控制层（离屏，低频更新）
        const ctrlWidth = layout.controls.width * dpr
        const ctrlHeight = layout.controls.height * dpr
        this.controlsLayer = new ControlsLayer(
            createOffscreenCanvas(ctrlWidth, ctrlHeight),
            layout,
            dpr
        )
    }

    /**
     * 初始化渲染（首次绘制静态内容）
     */
    init() {
        // 绘制背景（星空 - 只绘制一次）
        this.backgroundLayer.render()

        // 绘制控制按钮（静态 - 只在按钮状态变化时更新）
        this.controlsLayer.render(this.pressedButtons)

        // 绘制 HUD（需要游戏数据）
        this.hudLayer.render(this.gameState)

        // 首次合成
        this._composite()
    }

    /**
     * 启动渲染循环
     */
    start() {
        if (this.isRunning) return
        this.isRunning = true
        this.lastTime = Date.now()
        this._renderLoop()
    }

    /**
     * 停止渲染循环
     */
    stop() {
        this.isRunning = false
        if (this.animationId) {
            cancelAnimationFrame(this.animationId)
            this.animationId = null
        }
    }

    /**
     * 主渲染循环
     */
    _renderLoop() {
        if (!this.isRunning) return

        const now = Date.now()
        const deltaTime = now - this.lastTime
        this.lastTime = now

        // 更新各层
        this._update(deltaTime)

        // 合成到主屏
        this._composite()

        // 继续循环
        this.animationId = requestAnimationFrame(() => this._renderLoop())
    }

    /**
     * 更新各层内容
     */
    _update(deltaTime) {
        // 背景层：低频更新（星星闪烁）
        this.backgroundLayer.update(deltaTime)

        // 特效层：高频更新（粒子动画）
        this.effectsLayer.update(deltaTime)
    }

    /**
     * 合成所有层到主屏
     */
    _composite() {
        const { mainCtx, layout, dpr, logicalWidth, logicalHeight } = this

        // 清空主屏
        mainCtx.clearRect(0, 0, logicalWidth * dpr, logicalHeight * dpr)

        // Layer 1: 背景（全屏）
        mainCtx.drawImage(this.backgroundLayer.canvas, 0, 0)

        // Layer 4: HUD（顶部）
        mainCtx.drawImage(
            this.hudLayer.canvas,
            0, 0, layout.hud.width * dpr, layout.hud.height * dpr,
            layout.hud.x * dpr, layout.hud.y * dpr,
            layout.hud.width * dpr, layout.hud.height * dpr
        )

        // Layer 2: 游戏主画面（中间）
        mainCtx.drawImage(
            this.gameBoardLayer.canvas,
            0, 0, layout.gameBoard.width * dpr, layout.gameBoard.height * dpr,
            layout.gameBoard.x * dpr, layout.gameBoard.y * dpr,
            layout.gameBoard.width * dpr, layout.gameBoard.height * dpr
        )

        // Layer 3: 特效层（覆盖在游戏区上）
        mainCtx.drawImage(
            this.effectsLayer.canvas,
            0, 0, layout.gameBoard.width * dpr, layout.gameBoard.height * dpr,
            layout.gameBoard.x * dpr, layout.gameBoard.y * dpr,
            layout.gameBoard.width * dpr, layout.gameBoard.height * dpr
        )

        // Layer 5: 控制区（底部）
        mainCtx.drawImage(
            this.controlsLayer.canvas,
            0, 0, layout.controls.width * dpr, layout.controls.height * dpr,
            layout.controls.x * dpr, layout.controls.y * dpr,
            layout.controls.width * dpr, layout.controls.height * dpr
        )

        // 绘制游戏状态覆盖层（暂停/游戏结束等）
        this._drawOverlay()
    }

    /**
     * 绘制状态覆盖层
     */
    _drawOverlay() {
        const { mainCtx, dpr, layout, gameState } = this

        if (gameState.status === 'ready') {
            this._drawCenteredOverlay('TETRIS', 'Tap to Start', '#00ffff')
        } else if (gameState.status === 'paused') {
            this._drawCenteredOverlay('PAUSED', 'Tap to Resume', '#ffcc00')
        } else if (gameState.status === 'gameover') {
            this._drawCenteredOverlay(
                'GAME OVER',
                `Score: ${gameState.score}`,
                '#ff4444',
                'Tap to Restart'
            )
        }
    }

    /**
     * 绘制居中覆盖信息
     */
    _drawCenteredOverlay(title, subtitle, color, extra = null) {
        const { mainCtx, dpr, layout, logicalWidth, logicalHeight } = this

        // 半透明背景
        mainCtx.fillStyle = 'rgba(0, 0, 0, 0.75)'
        mainCtx.fillRect(0, 0, logicalWidth * dpr, logicalHeight * dpr)

        // 游戏区域中心
        const centerX = (layout.gameBoard.x + layout.gameBoard.width / 2) * dpr
        const centerY = (layout.gameBoard.y + layout.gameBoard.height / 2) * dpr

        mainCtx.textAlign = 'center'
        mainCtx.textBaseline = 'middle'

        // 主标题
        mainCtx.font = `bold ${36 * dpr}px "Courier New", monospace`
        mainCtx.fillStyle = color
        mainCtx.shadowColor = color
        mainCtx.shadowBlur = 20 * dpr
        mainCtx.fillText(title, centerX, centerY - 30 * dpr)

        // 副标题
        mainCtx.font = `${18 * dpr}px "Courier New", monospace`
        mainCtx.fillStyle = '#ffffff'
        mainCtx.shadowBlur = 0
        mainCtx.fillText(subtitle, centerX, centerY + 20 * dpr)

        // 额外信息
        if (extra) {
            mainCtx.font = `${14 * dpr}px "Courier New", monospace`
            mainCtx.fillStyle = '#888888'
            mainCtx.fillText(extra, centerX, centerY + 55 * dpr)
        }
    }

    // ========== 外部接口 ==========

    /**
     * 更新游戏状态
     */
    updateGameState(state) {
        Object.assign(this.gameState, state)
        // 更新 HUD
        this.hudLayer.render(this.gameState)
    }

    /**
     * 渲染游戏画面（由游戏引擎调用）
     * @param {Object} engine - 游戏引擎实例
     */
    renderGame(engine) {
        // 渲染游戏主画面
        this.gameBoardLayer.render(engine)

        // 渲染特效
        this.effectsLayer.render(engine.particleSystem)
    }

    /**
     * 设置按钮按下状态
     */
    setButtonPressed(action, pressed) {
        if (pressed) {
            this.pressedButtons.add(action)
        } else {
            this.pressedButtons.delete(action)
        }
        // 重绘控制层
        this.controlsLayer.render(this.pressedButtons)
    }

    /**
     * 触发 HUD 更新（预览方块变化时调用）
     */
    updatePreview(nextPiece, holdPiece) {
        this.hudLayer.updatePreview(nextPiece, holdPiece)
    }

    /**
     * 获取布局管理器（供外部使用）
     */
    getLayout() {
        return this.layout
    }
}
