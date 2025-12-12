/**
 * HudLayer - 顶部信息面板层 (Layer 4)
 *
 * 视觉风格：科幻仪表盘
 * 布局：横向三栏 [分数/行数] [下一个方块] [暂存/最高分]
 *
 * 更新频率：中频（数据变化时更新）
 *
 * 特性：
 * 1. 半透明玻璃质感背景
 * 2. 霓虹色边框发光效果
 * 3. 数字动态增长动画
 * 4. 方块预览（Next/Hold）
 */

import { COLORS, SHAPES } from '../../../game/config/constants'

export class HudLayer {
    constructor(canvas, layout, dpr) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.layout = layout
        this.dpr = dpr

        // 缩放 context
        this.ctx.scale(dpr, dpr)

        // 逻辑尺寸
        this.width = layout.hud.width
        this.height = layout.hud.height

        // 颜色配置（科幻主题）
        this.colors = {
            panelBg: 'rgba(10, 20, 40, 0.85)',
            panelBorder: 'rgba(100, 200, 255, 0.4)',
            glowColor: '#00aaff',
            textPrimary: '#ffffff',
            textSecondary: '#88ccff',
            textHighlight: '#00ffcc',
            textGold: '#ffcc00'
        }

        // 当前显示的数据（用于动画插值）
        this.displayScore = 0
        this.targetScore = 0

        // 预览方块数据
        this.nextPiece = null
        this.holdPiece = null
    }

    /**
     * 绘制面板背景（玻璃质感）
     */
    _drawPanelBackground() {
        const { ctx, width, height, colors } = this

        // 主背景渐变
        const bgGradient = ctx.createLinearGradient(0, 0, 0, height)
        bgGradient.addColorStop(0, 'rgba(20, 40, 60, 0.9)')
        bgGradient.addColorStop(0.5, 'rgba(10, 25, 45, 0.95)')
        bgGradient.addColorStop(1, 'rgba(5, 15, 30, 0.9)')

        ctx.fillStyle = bgGradient
        ctx.fillRect(0, 0, width, height)

        // 顶部高光线
        const topHighlight = ctx.createLinearGradient(0, 0, width, 0)
        topHighlight.addColorStop(0, 'transparent')
        topHighlight.addColorStop(0.3, 'rgba(100, 200, 255, 0.3)')
        topHighlight.addColorStop(0.7, 'rgba(100, 200, 255, 0.3)')
        topHighlight.addColorStop(1, 'transparent')

        ctx.strokeStyle = topHighlight
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(0, 1)
        ctx.lineTo(width, 1)
        ctx.stroke()

        // 底部分割线（发光效果）
        ctx.shadowColor = colors.glowColor
        ctx.shadowBlur = 10
        ctx.strokeStyle = colors.panelBorder
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, height - 1)
        ctx.lineTo(width, height - 1)
        ctx.stroke()
        ctx.shadowBlur = 0
    }

    /**
     * 绘制仪表盘样式的数据框
     */
    _drawDataPanel(x, y, w, h, label, value, color = this.colors.textPrimary) {
        const { ctx, colors } = this

        // 背景框
        ctx.fillStyle = 'rgba(0, 20, 40, 0.6)'
        this._roundRect(x, y, w, h, 6)
        ctx.fill()

        // 边框发光
        ctx.strokeStyle = colors.panelBorder
        ctx.lineWidth = 1
        ctx.shadowColor = colors.glowColor
        ctx.shadowBlur = 5
        this._roundRect(x, y, w, h, 6)
        ctx.stroke()
        ctx.shadowBlur = 0

        // 标签
        ctx.fillStyle = colors.textSecondary
        ctx.font = '10px "Courier New", monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'top'
        ctx.fillText(label, x + w / 2, y + 5)

        // 数值
        ctx.fillStyle = color
        ctx.font = 'bold 18px "Courier New", monospace'
        ctx.textBaseline = 'middle'
        ctx.fillText(value, x + w / 2, y + h / 2 + 6)
    }

    /**
     * 绘制预览方块区域
     */
    _drawPreviewPanel(x, y, size, label, piece) {
        const { ctx, colors } = this

        // 标签
        ctx.fillStyle = colors.textSecondary
        ctx.font = '10px "Courier New", monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText(label, x + size / 2, y - 3)

        // 背景框
        ctx.fillStyle = 'rgba(0, 20, 40, 0.7)'
        this._roundRect(x, y, size, size, 6)
        ctx.fill()

        // 边框
        ctx.strokeStyle = colors.panelBorder
        ctx.lineWidth = 1
        ctx.shadowColor = colors.glowColor
        ctx.shadowBlur = 5
        this._roundRect(x, y, size, size, 6)
        ctx.stroke()
        ctx.shadowBlur = 0

        // 绘制方块
        if (piece && piece.matrix) {
            this._drawPreviewPiece(x, y, size, piece)
        }
    }

    /**
     * 绘制预览方块
     */
    _drawPreviewPiece(panelX, panelY, panelSize, piece) {
        const { ctx } = this
        const matrix = piece.matrix

        // 计算方块大小（让方块居中）
        const rows = matrix.length
        const cols = matrix[0].length
        const cellSize = panelSize * 0.8 / Math.max(rows, cols)

        // 计算偏移使方块居中
        const pieceWidth = cols * cellSize
        const pieceHeight = rows * cellSize
        const offsetX = panelX + (panelSize - pieceWidth) / 2
        const offsetY = panelY + (panelSize - pieceHeight) / 2

        // 绘制每个方块单元
        matrix.forEach((row, py) => {
            row.forEach((type, px) => {
                if (type !== 0) {
                    const x = offsetX + px * cellSize
                    const y = offsetY + py * cellSize
                    const color = COLORS[type] || '#ffffff'

                    // 方块主体
                    ctx.fillStyle = color
                    ctx.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2)

                    // 高光
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
                    ctx.fillRect(x + 1, y + 1, cellSize - 2, 2)
                    ctx.fillRect(x + 1, y + 1, 2, cellSize - 2)

                    // 阴影
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
                    ctx.fillRect(x + 1, y + cellSize - 3, cellSize - 2, 2)
                    ctx.fillRect(x + cellSize - 3, y + 1, 2, cellSize - 2)
                }
            })
        })
    }

    /**
     * 圆角矩形路径
     */
    _roundRect(x, y, w, h, r) {
        const { ctx } = this
        ctx.beginPath()
        ctx.moveTo(x + r, y)
        ctx.lineTo(x + w - r, y)
        ctx.arcTo(x + w, y, x + w, y + r, r)
        ctx.lineTo(x + w, y + h - r)
        ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
        ctx.lineTo(x + r, y + h)
        ctx.arcTo(x, y + h, x, y + h - r, r)
        ctx.lineTo(x, y + r)
        ctx.arcTo(x, y, x + r, y, r)
        ctx.closePath()
    }

    /**
     * 格式化数字（添加千位分隔符）
     */
    _formatNumber(num) {
        return num.toLocaleString()
    }

    /**
     * 主渲染方法
     * @param {Object} gameState - { score, lines, level, highScore, combo }
     */
    render(gameState) {
        const { ctx, width, height, layout, colors } = this

        // 清空画布
        ctx.clearRect(0, 0, width, height)

        // 1. 绘制面板背景
        this._drawPanelBackground()

        // 获取布局信息（相对于 HUD 层的坐标）
        const padding = layout.hud.padding

        // 2. 左侧区域：分数和行数
        const leftX = padding
        const leftWidth = layout.hudLeft.width - padding
        const dataHeight = (height - padding * 3) / 2

        // 分数
        this._drawDataPanel(
            leftX, padding,
            leftWidth, dataHeight,
            'SCORE',
            this._formatNumber(gameState.score || 0),
            colors.textHighlight
        )

        // 行数
        this._drawDataPanel(
            leftX, padding * 2 + dataHeight,
            leftWidth, dataHeight,
            'LINES',
            String(gameState.lines || 0),
            colors.textPrimary
        )

        // 3. 中间区域：下一个方块
        const nextX = layout.nextPreview.x - layout.hud.x
        const nextY = layout.nextPreview.y - layout.hud.y
        const nextSize = layout.nextPreview.size
        this._drawPreviewPanel(nextX, nextY, nextSize, 'NEXT', this.nextPiece)

        // 4. 右侧区域：暂存和等级/最高分
        const rightX = layout.hudRight.x - layout.hud.x + padding / 2
        const rightWidth = layout.hudRight.width - padding

        // 等级
        this._drawDataPanel(
            rightX, padding,
            rightWidth * 0.9, dataHeight * 0.8,
            'LEVEL',
            String(gameState.level || 1),
            colors.textGold
        )

        // 暂存方块
        const holdX = layout.holdPreview.x - layout.hud.x
        const holdY = layout.holdPreview.y - layout.hud.y
        const holdSize = layout.holdPreview.size
        this._drawPreviewPanel(holdX, holdY, holdSize, 'HOLD', this.holdPiece)

        // 5. 连击提示（如果有）
        if (gameState.combo > 1) {
            this._drawComboIndicator(gameState.combo)
        }
    }

    /**
     * 绘制连击指示器
     */
    _drawComboIndicator(combo) {
        const { ctx, width, height, colors } = this

        // 在中间区域上方显示连击数
        const centerX = width / 2
        const y = height - 15

        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        // 脉动效果
        const pulse = Math.sin(Date.now() / 100) * 0.1 + 1

        ctx.font = `bold ${14 * pulse}px "Courier New", monospace`
        ctx.fillStyle = colors.textGold
        ctx.shadowColor = '#ff6600'
        ctx.shadowBlur = 10
        ctx.fillText(`${combo} COMBO!`, centerX, y)

        ctx.restore()
    }

    /**
     * 更新预览方块
     */
    updatePreview(nextPiece, holdPiece) {
        this.nextPiece = nextPiece
        this.holdPiece = holdPiece
    }
}
