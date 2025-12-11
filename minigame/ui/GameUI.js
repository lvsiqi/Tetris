/**
 * 游戏 UI 绘制
 * 负责绘制分数、等级、虚拟按键等界面元素
 */

import { getDevicePixelRatio, getWindowWidth, getWindowHeight, requestAnimationFrame } from '../adapters/device'
import { COLS, ROWS, BLOCK_SIZE, NEXT_BLOCK_SIZE } from '../game/config/constants'

/**
 * 绘制圆角矩形路径（兼容微信小游戏）
 */
function drawRoundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath()
    ctx.moveTo(x + radius, y)
    ctx.lineTo(x + width - radius, y)
    ctx.arcTo(x + width, y, x + width, y + radius, radius)
    ctx.lineTo(x + width, y + height - radius)
    ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius)
    ctx.lineTo(x + radius, y + height)
    ctx.arcTo(x, y + height, x, y + height - radius, radius)
    ctx.lineTo(x, y + radius)
    ctx.arcTo(x, y, x + radius, y, radius)
    ctx.closePath()
}

// 颜色配置
const COLORS = {
    background: '#1a1a2e',
    panel: 'rgba(255, 255, 255, 0.1)',
    text: '#ffffff',
    textSecondary: '#888888',
    button: 'rgba(255, 255, 255, 0.15)',
    buttonActive: 'rgba(255, 255, 255, 0.3)',
    buttonBorder: 'rgba(255, 255, 255, 0.3)'
}

// 按钮配置（与 TouchControls 保持一致）
const BUTTON_CONFIG = {
    left: { x: 0.05, y: 0.75, width: 0.12, height: 0.1, label: '←' },
    right: { x: 0.22, y: 0.75, width: 0.12, height: 0.1, label: '→' },
    down: { x: 0.135, y: 0.87, width: 0.12, height: 0.1, label: '↓' },
    hardDrop: { x: 0.78, y: 0.87, width: 0.17, height: 0.1, label: '⬇' },
    rotateCW: { x: 0.83, y: 0.75, width: 0.12, height: 0.1, label: '↻' },
    rotateCCW: { x: 0.66, y: 0.75, width: 0.12, height: 0.1, label: '↺' },
    hold: { x: 0.745, y: 0.63, width: 0.12, height: 0.1, label: 'H' },
    pause: { x: 0.05, y: 0.02, width: 0.1, height: 0.05, label: '||' }
}

export class GameUI {
    constructor(mainCanvas, gameCanvas, nextCanvas, holdCanvas) {
        this.mainCanvas = mainCanvas
        this.ctx = mainCanvas.getContext('2d')
        this.gameCanvas = gameCanvas
        this.nextCanvas = nextCanvas
        this.holdCanvas = holdCanvas

        // 逻辑尺寸（用于布局计算和触摸坐标）
        this.screenWidth = getWindowWidth()
        this.screenHeight = getWindowHeight()
        this.dpr = getDevicePixelRatio()

        // 对主画布 context 进行 DPR 缩放，使绘制时使用逻辑坐标
        this.ctx.scale(this.dpr, this.dpr)

        // 游戏区域位置（居中偏上）
        const gameWidth = COLS * BLOCK_SIZE
        const gameHeight = ROWS * BLOCK_SIZE
        this.gameX = (this.screenWidth - gameWidth) / 2
        this.gameY = this.screenHeight * 0.08

        // 预览区域位置
        const previewSize = 4 * NEXT_BLOCK_SIZE
        this.nextX = this.gameX + gameWidth + 10
        this.nextY = this.gameY
        this.holdX = this.gameX - previewSize - 10
        this.holdY = this.gameY

        // 游戏状态
        this.state = 'ready'  // ready, playing, paused, gameover
        this.stats = { score: 0, level: 1, lines: 0, combo: 0 }

        // 开始渲染循环
        this.render()
    }

    setGameState(state) {
        this.state = state
    }

    updateStats(stats) {
        this.stats = { ...this.stats, ...stats }
    }

    render() {
        // 清空画布
        this.ctx.fillStyle = COLORS.background
        this.ctx.fillRect(0, 0, this.screenWidth, this.screenHeight)

        // 绘制游戏区域边框
        this.drawGameBorder()

        // 绘制游戏画面
        this.drawGameCanvas()

        // 绘制预览区域
        this.drawPreviewAreas()

        // 绘制统计信息
        this.drawStats()

        // 绘制虚拟按键
        this.drawButtons()

        // 绘制状态覆盖层
        if (this.state === 'ready') {
            this.drawStartOverlay()
        } else if (this.state === 'paused') {
            this.drawPauseOverlay()
        } else if (this.state === 'gameover') {
            this.drawGameOverOverlay()
        }

        // 继续渲染循环
        requestAnimationFrame(() => this.render())
    }

    drawGameBorder() {
        const gameWidth = COLS * BLOCK_SIZE
        const gameHeight = ROWS * BLOCK_SIZE

        this.ctx.strokeStyle = COLORS.buttonBorder
        this.ctx.lineWidth = 2
        this.ctx.strokeRect(this.gameX - 2, this.gameY - 2, gameWidth + 4, gameHeight + 4)
    }

    drawGameCanvas() {
        const gameWidth = COLS * BLOCK_SIZE
        const gameHeight = ROWS * BLOCK_SIZE

        // 将游戏画布绘制到主画布
        this.ctx.drawImage(
            this.gameCanvas,
            0, 0, this.gameCanvas.width, this.gameCanvas.height,
            this.gameX, this.gameY, gameWidth, gameHeight
        )
    }

    drawPreviewAreas() {
        const previewSize = 4 * NEXT_BLOCK_SIZE

        // Next 区域
        this.ctx.fillStyle = COLORS.panel
        this.ctx.fillRect(this.nextX, this.nextY, previewSize, previewSize)
        this.ctx.strokeStyle = COLORS.buttonBorder
        this.ctx.strokeRect(this.nextX, this.nextY, previewSize, previewSize)

        // Next 标签
        this.ctx.fillStyle = COLORS.textSecondary
        this.ctx.font = '12px Arial'
        this.ctx.textAlign = 'center'
        this.ctx.fillText('NEXT', this.nextX + previewSize / 2, this.nextY - 5)

        // 绘制 Next 画布内容
        this.ctx.drawImage(
            this.nextCanvas,
            0, 0, this.nextCanvas.width, this.nextCanvas.height,
            this.nextX, this.nextY, previewSize, previewSize
        )

        // Hold 区域
        this.ctx.fillStyle = COLORS.panel
        this.ctx.fillRect(this.holdX, this.holdY, previewSize, previewSize)
        this.ctx.strokeStyle = COLORS.buttonBorder
        this.ctx.strokeRect(this.holdX, this.holdY, previewSize, previewSize)

        // Hold 标签
        this.ctx.fillStyle = COLORS.textSecondary
        this.ctx.fillText('HOLD', this.holdX + previewSize / 2, this.holdY - 5)

        // 绘制 Hold 画布内容
        this.ctx.drawImage(
            this.holdCanvas,
            0, 0, this.holdCanvas.width, this.holdCanvas.height,
            this.holdX, this.holdY, previewSize, previewSize
        )
    }

    drawStats() {
        const previewSize = 4 * NEXT_BLOCK_SIZE
        const statsX = this.nextX
        const statsY = this.nextY + previewSize + 20

        this.ctx.fillStyle = COLORS.text
        this.ctx.font = 'bold 14px Arial'
        this.ctx.textAlign = 'left'

        // 分数
        this.ctx.fillText('SCORE', statsX, statsY)
        this.ctx.font = 'bold 20px Arial'
        this.ctx.fillText(this.stats.score.toLocaleString(), statsX, statsY + 22)

        // 等级
        this.ctx.font = 'bold 14px Arial'
        this.ctx.fillText('LEVEL', statsX, statsY + 50)
        this.ctx.font = 'bold 20px Arial'
        this.ctx.fillText(this.stats.level.toString(), statsX, statsY + 72)

        // 行数
        this.ctx.font = 'bold 14px Arial'
        this.ctx.fillText('LINES', statsX, statsY + 100)
        this.ctx.font = 'bold 20px Arial'
        this.ctx.fillText(this.stats.lines.toString(), statsX, statsY + 122)

        // Combo
        if (this.stats.combo > 1) {
            this.ctx.font = 'bold 14px Arial'
            this.ctx.fillStyle = '#ffcc00'
            this.ctx.fillText(`${this.stats.combo} COMBO!`, statsX, statsY + 150)
        }
    }

    drawButtons() {
        Object.entries(BUTTON_CONFIG).forEach(([name, cfg]) => {
            const x = cfg.x * this.screenWidth
            const y = cfg.y * this.screenHeight
            const width = cfg.width * this.screenWidth
            const height = cfg.height * this.screenHeight

            // 按钮背景（使用兼容的圆角矩形）
            this.ctx.fillStyle = COLORS.button
            drawRoundRect(this.ctx, x, y, width, height, 8)
            this.ctx.fill()

            // 按钮边框
            this.ctx.strokeStyle = COLORS.buttonBorder
            this.ctx.lineWidth = 1
            this.ctx.stroke()

            // 按钮文字
            this.ctx.fillStyle = COLORS.text
            this.ctx.font = 'bold 20px Arial'
            this.ctx.textAlign = 'center'
            this.ctx.textBaseline = 'middle'
            this.ctx.fillText(cfg.label, x + width / 2, y + height / 2)
        })
    }

    drawStartOverlay() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
        this.ctx.fillRect(0, 0, this.screenWidth, this.screenHeight)

        this.ctx.fillStyle = COLORS.text
        this.ctx.font = 'bold 32px Arial'
        this.ctx.textAlign = 'center'
        this.ctx.fillText('俄罗斯方块', this.screenWidth / 2, this.screenHeight / 2 - 30)

        this.ctx.font = '18px Arial'
        this.ctx.fillText('点击屏幕开始游戏', this.screenWidth / 2, this.screenHeight / 2 + 20)
    }

    drawPauseOverlay() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
        this.ctx.fillRect(0, 0, this.screenWidth, this.screenHeight)

        this.ctx.fillStyle = COLORS.text
        this.ctx.font = 'bold 32px Arial'
        this.ctx.textAlign = 'center'
        this.ctx.fillText('暂停', this.screenWidth / 2, this.screenHeight / 2)
    }

    drawGameOverOverlay() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'
        this.ctx.fillRect(0, 0, this.screenWidth, this.screenHeight)

        this.ctx.fillStyle = COLORS.text
        this.ctx.font = 'bold 32px Arial'
        this.ctx.textAlign = 'center'
        this.ctx.fillText('游戏结束', this.screenWidth / 2, this.screenHeight / 2 - 50)

        this.ctx.font = '20px Arial'
        this.ctx.fillText(`最终得分: ${this.stats.score.toLocaleString()}`, this.screenWidth / 2, this.screenHeight / 2)

        this.ctx.font = '16px Arial'
        this.ctx.fillText('点击屏幕重新开始', this.screenWidth / 2, this.screenHeight / 2 + 50)
    }

    drawStartScreen() {
        this.state = 'ready'
    }

    showGameOver(score) {
        this.stats.score = score
        this.state = 'gameover'
    }
}
