/**
 * 俄罗斯方块微信小游戏入口
 */

import { TetrisEngine } from './game/core/TetrisEngine'
import { TetrisRenderer } from './game/systems/TetrisRenderer'
import { SoundManager } from './game/systems/SoundManager'
import { HapticManager } from './game/systems/HapticManager'
import { TouchControls } from './ui/TouchControls'
import { GameUI } from './ui/GameUI'
import { getMainCanvas, createOffscreenCanvas } from './adapters/canvas'
import { getWindowWidth, getWindowHeight, getDevicePixelRatio } from './adapters/device'
import { initAudio } from './adapters/audio'
import { COLS, ROWS, BLOCK_SIZE, NEXT_BLOCK_SIZE } from './game/config/constants'
import { THEME_THRESHOLDS } from './game/config/gameConfig'

class Game {
    constructor() {
        this.engine = null
        this.ui = null
        this.touchControls = null
        this.score = 0
        this.level = 1
        this.lines = 0
    }

    init() {
        // 初始化音效
        initAudio()

        // 获取屏幕信息
        const screenWidth = getWindowWidth()
        const screenHeight = getWindowHeight()
        const dpr = getDevicePixelRatio()

        console.log('Screen:', screenWidth, 'x', screenHeight, 'DPR:', dpr)

        // 计算游戏区域尺寸
        const gameWidth = COLS * BLOCK_SIZE
        const gameHeight = ROWS * BLOCK_SIZE
        const previewSize = 4 * NEXT_BLOCK_SIZE

        // 创建主画布（全屏上屏 Canvas）
        const mainCanvas = getMainCanvas()
        mainCanvas.width = screenWidth * dpr
        mainCanvas.height = screenHeight * dpr
        // 注意：不在这里缩放，由 GameUI 统一处理

        // 创建游戏区域画布（离屏）
        const gameCanvas = createOffscreenCanvas(gameWidth * dpr, gameHeight * dpr)

        // 创建预览画布（离屏）
        const nextCanvas = createOffscreenCanvas(previewSize * dpr, previewSize * dpr)
        const holdCanvas = createOffscreenCanvas(previewSize * dpr, previewSize * dpr)

        // 初始化渲染器
        const renderer = new TetrisRenderer(gameCanvas, nextCanvas, holdCanvas)

        // 初始化音效和震动
        const sound = new SoundManager()
        sound.init()
        const haptics = new HapticManager()

        // 初始化游戏引擎
        this.engine = new TetrisEngine(
            gameCanvas,
            nextCanvas,
            holdCanvas,
            {
                onScore: (result) => this.onScoreUpdate(result),
                onGameOver: (score) => this.onGameOver(score)
            },
            { renderer, sound, haptics }
        )

        // 初始化 UI
        this.ui = new GameUI(mainCanvas, gameCanvas, nextCanvas, holdCanvas)

        // 初始化触摸控制（不调用 init，由 game.js 统一处理触摸事件）
        this.touchControls = new TouchControls(this.engine, screenWidth, screenHeight)

        // 绑定触摸事件（统一处理）
        this.bindTouchEvents()

        // 绘制初始界面
        this.ui.drawStartScreen()
    }

    bindTouchEvents() {
        const { GAME_STATES } = require('./game/config/constants')

        wx.onTouchStart((e) => {
            // 游戏未开始或结束时，点击任意位置开始/重开
            if (this.engine.state === GAME_STATES.READY) {
                this.start()
                return
            }
            if (this.engine.state === GAME_STATES.GAMEOVER) {
                this.restart()
                return
            }

            // 游戏进行中，处理按钮点击
            if (this.engine.state === GAME_STATES.PLAYING || this.engine.state === GAME_STATES.PAUSED) {
                this.touchControls.onTouchStart(e)
            }
        })

        wx.onTouchMove((e) => {
            if (this.engine.state === GAME_STATES.PLAYING) {
                this.touchControls.onTouchMove(e)
            }
        })

        wx.onTouchEnd((e) => {
            this.touchControls.onTouchEnd(e)
        })

        wx.onTouchCancel((e) => {
            this.touchControls.onTouchEnd(e)
        })
    }

    start() {
        this.engine.start()
        this.ui.setGameState('playing')
    }

    pause() {
        const isPaused = this.engine.pause()
        this.ui.setGameState(isPaused ? 'paused' : 'playing')
        return isPaused
    }

    restart() {
        this.score = 0
        this.level = 1
        this.lines = 0
        this.engine.start()
        this.ui.setGameState('playing')
    }

    onScoreUpdate(result) {
        this.score = result.score
        this.level = result.level
        this.lines = result.lines
        this.ui.updateStats(result)

        // 检查是否需要切换主题
        this.checkThemeUpdate(this.score)
    }

    checkThemeUpdate(score) {
        let targetTheme = 'classic'
        // 找到当前分数对应的最高级主题
        for (const threshold of THEME_THRESHOLDS) {
            if (score >= threshold.score) {
                targetTheme = threshold.theme
            } else {
                break
            }
        }

        // 如果主题发生变化，调用引擎切换
        // 注意：engine.renderer.currentTheme 可能为空或默认值
        if (this.engine && this.engine.renderer && this.engine.renderer.currentTheme !== targetTheme) {
            console.log(`Score ${score}: Switching theme to ${targetTheme}`)
            this.engine.setTheme(targetTheme)
        }
    }

    onGameOver(finalScore) {
        this.ui.setGameState('gameover')
        this.ui.showGameOver(finalScore)
    }
}

// 创建游戏实例
const game = new Game()

// 游戏初始化
game.init()

// 导出游戏实例供调试
export default game
