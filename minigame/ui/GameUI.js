/**
 * 游戏 UI 绘制
 * 负责绘制分数、等级、虚拟按键等界面元素
 * 布局方案：顶部信息栏 + 中间游戏区 + 底部控制区
 */

import { getDevicePixelRatio, getWindowWidth, getWindowHeight, requestAnimationFrame } from '../adapters/device'
import { COLS, ROWS } from '../game/config/constants'
import { BUTTON_LAYOUT } from './TouchControls'

/**
 * 绘制圆角矩形路径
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
    panel: 'rgba(255, 255, 255, 0.08)',
    panelBorder: 'rgba(255, 255, 255, 0.15)',
    text: '#ffffff',
    textSecondary: '#aaaaaa',
    textHighlight: '#ffcc00',
    button: 'rgba(255, 255, 255, 0.12)',
    buttonPrimary: 'rgba(255, 200, 0, 0.2)', // 硬降按钮高亮
    buttonBorder: 'rgba(255, 255, 255, 0.25)'
}

export class GameUI {
    constructor(mainCanvas, gameCanvas, nextCanvas, holdCanvas) {
        this.mainCanvas = mainCanvas
        this.ctx = mainCanvas.getContext('2d')
        this.gameCanvas = gameCanvas
        this.nextCanvas = nextCanvas
        this.holdCanvas = holdCanvas

        // 逻辑尺寸
        this.screenWidth = getWindowWidth()
        this.screenHeight = getWindowHeight()
        this.dpr = getDevicePixelRatio()

        // 缩放 Context
        this.ctx.scale(this.dpr, this.dpr)

        // 计算布局
        this.calculateLayout()

        // 游戏状态
        this.state = 'ready'
        this.stats = { score: 0, level: 1, lines: 0, combo: 0 }

        // 启动渲染循环
        this.render()
    }

    calculateLayout() {
        // 1. 顶部信息面板 (Top Panel)
        // 高度占比约 12%，最小 80px
        this.topPanelHeight = Math.max(this.screenHeight * 0.12, 80)
        
        // 2. 底部控制区域 (Control Panel)
        // 高度占比压缩至 22% (原 30%)，给游戏区腾出空间
        this.controlPanelHeight = this.screenHeight * 0.22

        // 3. 中间游戏区域 (Game Area)
        // 剩余高度，上下留出一点间距
        const verticalMargin = 10
        const availableHeight = this.screenHeight - this.topPanelHeight - this.controlPanelHeight - (verticalMargin * 2)
        const availableWidth = this.screenWidth * 0.9 // 左右留 5% 边距

        // 计算方块大小 (保持 1:2 比例，COLS=10, ROWS=20)
        const blockSizeByHeight = Math.floor(availableHeight / ROWS)
        const blockSizeByWidth = Math.floor(availableWidth / COLS)
        
        // 最终方块大小
        this.renderBlockSize = Math.min(blockSizeByHeight, blockSizeByWidth)
        
        // 游戏区实际尺寸
        this.renderGameWidth = COLS * this.renderBlockSize
        this.renderGameHeight = ROWS * this.renderBlockSize

        // 游戏区居中定位
        this.gameX = (this.screenWidth - this.renderGameWidth) / 2
        this.gameY = this.topPanelHeight + verticalMargin

        // 预览区域 (Next/Hold) 大小
        // 放在顶部面板内
        this.previewBlockSize = Math.floor(this.renderBlockSize * 0.6) // 稍微小一点
        const previewSize = 4 * this.previewBlockSize
        this.previewSize = previewSize

        // Hold (左上)
        this.holdX = 15
        this.holdY = (this.topPanelHeight - previewSize) / 2 + 5

        // Next (右上)
        this.nextX = this.screenWidth - previewSize - 15
        this.nextY = this.holdY
    }

    setGameState(state) {
        this.state = state
    }

    updateStats(stats) {
        this.stats = { ...this.stats, ...stats }
    }

    render() {
        // 清空背景
        this.ctx.fillStyle = COLORS.background
        this.ctx.fillRect(0, 0, this.screenWidth, this.screenHeight)

        // 1. 绘制顶部信息面板
        this.drawTopPanel()

        // 2. 绘制游戏区域
        this.drawGameArea()

        // 3. 绘制底部控制按钮
        this.drawControls()

        // 4. 绘制状态覆盖层 (暂停/结束)
        this.drawOverlays()

        requestAnimationFrame(() => this.render())
    }

    drawTopPanel() {
        // 背景条
        this.ctx.fillStyle = COLORS.panel
        this.ctx.fillRect(0, 0, this.screenWidth, this.topPanelHeight)
        
        // 底部分割线
        this.ctx.strokeStyle = COLORS.panelBorder
        this.ctx.lineWidth = 1
        this.ctx.beginPath()
        this.ctx.moveTo(0, this.topPanelHeight)
        this.ctx.lineTo(this.screenWidth, this.topPanelHeight)
        this.ctx.stroke()

        // === Hold 区域 (左) ===
        this.drawPreviewBox(this.holdX, this.holdY, 'HOLD', this.holdCanvas)

        // === Next 区域 (右) ===
        this.drawPreviewBox(this.nextX, this.nextY, 'NEXT', this.nextCanvas)

        // === 中间统计信息 (Score, Level, Lines) ===
        const centerX = this.screenWidth / 2
        const centerY = this.topPanelHeight / 2
        
        this.ctx.textAlign = 'center'
        this.ctx.textBaseline = 'middle'

        // 分数 (大)
        this.ctx.fillStyle = COLORS.text
        this.ctx.font = 'bold 26px Arial'
        this.ctx.fillText(this.stats.score.toLocaleString(), centerX, centerY - 5)
        
        this.ctx.fillStyle = COLORS.textSecondary
        this.ctx.font = '10px Arial'
        this.ctx.fillText('SCORE', centerX, centerY - 25)

        // Level & Lines (下方左右并排)
        const subInfoY = centerY + 20
        const gap = 40

        // Level
        this.ctx.textAlign = 'right'
        this.ctx.fillStyle = COLORS.text
        this.ctx.font = 'bold 14px Arial'
        this.ctx.fillText(`LV ${this.stats.level}`, centerX - 10, subInfoY)

        // Lines
        this.ctx.textAlign = 'left'
        this.ctx.fillText(`${this.stats.lines} L`, centerX + 10, subInfoY)
    }

    drawPreviewBox(x, y, label, canvas) {
        const size = this.previewSize
        
        // 背景框
        this.ctx.fillStyle = 'rgba(0,0,0,0.2)'
        this.ctx.fillRect(x, y, size, size)
        this.ctx.strokeStyle = COLORS.panelBorder
        this.ctx.strokeRect(x, y, size, size)

        // 标签
        this.ctx.fillStyle = COLORS.textSecondary
        this.ctx.font = '10px Arial'
        this.ctx.textAlign = 'center'
        this.ctx.textBaseline = 'bottom'
        this.ctx.fillText(label, x + size / 2, y - 2)

        // 内容
        if (canvas) {
            this.ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, x, y, size, size)
        }
    }

    drawGameArea() {
        // 边框
        this.ctx.strokeStyle = COLORS.panelBorder
        this.ctx.lineWidth = 2
        this.ctx.strokeRect(this.gameX - 2, this.gameY - 2, this.renderGameWidth + 4, this.renderGameHeight + 4)

        // 游戏内容
        if (this.gameCanvas) {
            this.ctx.drawImage(
                this.gameCanvas,
                0, 0, this.gameCanvas.width, this.gameCanvas.height,
                this.gameX, this.gameY, this.renderGameWidth, this.renderGameHeight
            )
        }

        // Combo 提示 (悬浮在游戏区上方)
        if (this.stats.combo > 1) {
            this.ctx.textAlign = 'center'
            this.ctx.textBaseline = 'bottom'
            this.ctx.font = 'bold 20px Arial'
            this.ctx.fillStyle = COLORS.textHighlight
            this.ctx.fillText(`${this.stats.combo} COMBO!`, this.screenWidth / 2, this.gameY - 10)
        }
    }

    drawControls() {
        this.ctx.textAlign = 'center'
        this.ctx.textBaseline = 'middle'
        this.ctx.font = 'bold 20px Arial'

        Object.values(BUTTON_LAYOUT).forEach(cfg => {
            // 跳过装饰性元素
            if (cfg.style === 'decoration') return

            const x = cfg.x * this.screenWidth
            const y = cfg.y * this.screenHeight
            const w = cfg.width * this.screenWidth
            const h = cfg.height * this.screenHeight

            // 按钮样式
            this.ctx.fillStyle = cfg.style === 'primary' ? COLORS.buttonPrimary : COLORS.button
            
            if (cfg.type === 'circle') {
                // 圆形按钮
                const radius = Math.min(w, h) / 2
                drawRoundRect(this.ctx, x, y, w, h, radius)
            } else {
                // 普通圆角矩形 (十字键)
                drawRoundRect(this.ctx, x, y, w, h, 8)
            }
            this.ctx.fill()

            // 边框
            this.ctx.strokeStyle = COLORS.buttonBorder
            this.ctx.lineWidth = 1
            this.ctx.stroke()

            // 图标/文字
            this.ctx.fillStyle = COLORS.text
            // 针对特殊符号调整字体大小
            if (['↻', '↺', '←', '→', '↓', '⚡'].includes(cfg.label)) {
                this.ctx.font = 'bold 24px Arial'
            } else {
                this.ctx.font = 'bold 16px Arial'
            }
            this.ctx.fillText(cfg.label, x + w / 2, y + h / 2)
        })
    }

    drawOverlays() {
        if (this.state === 'ready') {
            this.drawOverlayBg()
            this.ctx.fillStyle = COLORS.text
            this.ctx.font = 'bold 32px Arial'
            this.ctx.textAlign = 'center'
            this.ctx.fillText('TETRIS', this.screenWidth / 2, this.screenHeight / 2 - 20)
            this.ctx.font = '16px Arial'
            this.ctx.fillText('Tap to Start', this.screenWidth / 2, this.screenHeight / 2 + 30)
        } else if (this.state === 'paused') {
            this.drawOverlayBg()
            this.ctx.fillStyle = COLORS.text
            this.ctx.font = 'bold 32px Arial'
            this.ctx.textAlign = 'center'
            this.ctx.fillText('PAUSED', this.screenWidth / 2, this.screenHeight / 2)
        } else if (this.state === 'gameover') {
            this.drawOverlayBg()
            this.ctx.fillStyle = COLORS.text
            this.ctx.font = 'bold 32px Arial'
            this.ctx.textAlign = 'center'
            this.ctx.fillText('GAME OVER', this.screenWidth / 2, this.screenHeight / 2 - 40)
            
            this.ctx.font = '20px Arial'
            this.ctx.fillText(`Score: ${this.stats.score}`, this.screenWidth / 2, this.screenHeight / 2 + 10)
            
            this.ctx.font = '16px Arial'
            this.ctx.fillText('Tap to Restart', this.screenWidth / 2, this.screenHeight / 2 + 60)
        }
    }

    drawOverlayBg() {
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
        this.ctx.fillRect(0, 0, this.screenWidth, this.screenHeight)
    }

    drawStartScreen() {
        this.state = 'ready'
    }

    showGameOver(score) {
        this.stats.score = score
        this.state = 'gameover'
    }
}
