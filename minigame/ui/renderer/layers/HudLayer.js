/**
 * HudLayer - 顶部信息面板层 (Layer 4)
 *
 * 视觉风格：科幻机甲仪表盘
 * 新布局：[NEXT预览] [信息区:分数/行数/等级] [HOLD预览]
 *
 * 更新频率：中频（数据变化时更新）
 *
 * 特性：
 * 1. 金属质感机甲边框
 * 2. 霓虹发光效果
 * 3. 紧凑型三栏布局
 * 4. 左右预览区等大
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

        // 颜色配置（科幻机甲主题）
        this.colors = {
            // 机甲金属色
            metalDark: '#1a1f2e',
            metalMid: '#2a3142',
            metalLight: '#3a4155',
            metalHighlight: '#4a5268',

            // 霓虹发光色
            neonCyan: '#00ffff',
            neonBlue: '#00aaff',
            neonGreen: '#00ff88',
            neonOrange: '#ff8800',

            // 边框和装饰
            borderMain: '#00ccff',
            borderSub: 'rgba(0, 200, 255, 0.3)',

            // 文字
            textPrimary: '#ffffff',
            textSecondary: '#88aacc',
            textHighlight: '#00ffcc',
            textGold: '#ffcc00'
        }

        // 预览方块数据
        this.nextPiece = null
        this.holdPiece = null
    }

    /**
     * 绘制机甲风格面板背景
     */
    _drawPanelBackground() {
        const { ctx, width, height, colors } = this

        // 主背景 - 金属渐变
        const bgGradient = ctx.createLinearGradient(0, 0, 0, height)
        bgGradient.addColorStop(0, colors.metalLight)
        bgGradient.addColorStop(0.3, colors.metalMid)
        bgGradient.addColorStop(0.7, colors.metalDark)
        bgGradient.addColorStop(1, '#0a0f18')

        ctx.fillStyle = bgGradient
        ctx.fillRect(0, 0, width, height)

        // 顶部金属高光条
        const topHighlight = ctx.createLinearGradient(0, 0, width, 0)
        topHighlight.addColorStop(0, 'transparent')
        topHighlight.addColorStop(0.2, 'rgba(100, 200, 255, 0.2)')
        topHighlight.addColorStop(0.5, 'rgba(100, 200, 255, 0.4)')
        topHighlight.addColorStop(0.8, 'rgba(100, 200, 255, 0.2)')
        topHighlight.addColorStop(1, 'transparent')

        ctx.fillStyle = topHighlight
        ctx.fillRect(0, 0, width, 2)

        // 底部分割线（霓虹发光）
        ctx.shadowColor = colors.neonCyan
        ctx.shadowBlur = 8
        ctx.strokeStyle = colors.borderMain
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(0, height - 1)
        ctx.lineTo(width, height - 1)
        ctx.stroke()
        ctx.shadowBlur = 0

        // 机甲装饰角
        this._drawMechaCorner(0, 0, 'top-left')
        this._drawMechaCorner(width, 0, 'top-right')
    }

    /**
     * 绘制机甲装饰角
     */
    _drawMechaCorner(x, y, position) {
        const { ctx, colors } = this
        const size = 12

        ctx.save()
        ctx.strokeStyle = colors.borderSub
        ctx.lineWidth = 2

        if (position === 'top-left') {
            ctx.beginPath()
            ctx.moveTo(x, y + size)
            ctx.lineTo(x, y)
            ctx.lineTo(x + size, y)
            ctx.stroke()
        } else if (position === 'top-right') {
            ctx.beginPath()
            ctx.moveTo(x - size, y)
            ctx.lineTo(x, y)
            ctx.lineTo(x, y + size)
            ctx.stroke()
        }

        ctx.restore()
    }

    /**
     * 绘制预览方块区域（机甲风格）
     */
    _drawPreviewPanel(x, y, size, label, piece, isLeft) {
        const { ctx, colors } = this

        // 背景框
        ctx.fillStyle = 'rgba(0, 15, 30, 0.8)'
        this._roundRect(x, y, size, size, 4)
        ctx.fill()

        // 边框发光
        ctx.strokeStyle = colors.borderMain
        ctx.lineWidth = 1.5
        ctx.shadowColor = colors.neonCyan
        ctx.shadowBlur = 6
        this._roundRect(x, y, size, size, 4)
        ctx.stroke()
        ctx.shadowBlur = 0

        // 标签（在框上方）
        ctx.fillStyle = colors.textSecondary
        ctx.font = `bold 9px "Courier New", monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.fillText(label, x + size / 2, y - 2)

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
        const cellSize = panelSize * 0.75 / Math.max(rows, cols)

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
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)'
                    ctx.fillRect(x + 1, y + 1, cellSize - 2, 2)
                    ctx.fillRect(x + 1, y + 1, 2, cellSize - 2)

                    // 阴影
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
                    ctx.fillRect(x + 1, y + cellSize - 3, cellSize - 2, 2)
                    ctx.fillRect(x + cellSize - 3, y + 1, 2, cellSize - 2)
                }
            })
        })
    }

    /**
     * 绘制中央信息区（科幻仪表风格）
     */
    _drawInfoPanel(gameState) {
        const { ctx, layout, colors, width, height } = this
        const center = layout.hudCenter
        const localX = center.x - layout.hud.x
        const localY = center.y - layout.hud.y
        const panelWidth = center.width
        const panelHeight = center.height

        // 信息区背景
        ctx.fillStyle = 'rgba(0, 20, 40, 0.6)'
        this._roundRect(localX + 5, localY, panelWidth - 10, panelHeight, 6)
        ctx.fill()

        // 边框
        ctx.strokeStyle = colors.borderSub
        ctx.lineWidth = 1
        this._roundRect(localX + 5, localY, panelWidth - 10, panelHeight, 6)
        ctx.stroke()

        // 三个数据指标横向排列
        const itemWidth = (panelWidth - 20) / 3
        const itemHeight = panelHeight - 4
        const startX = localX + 10

        // 分数
        this._drawDataItem(
            startX,
            localY + 2,
            itemWidth,
            itemHeight,
            'SCORE',
            this._formatNumber(gameState.score || 0),
            colors.textHighlight
        )

        // 行数
        this._drawDataItem(
            startX + itemWidth,
            localY + 2,
            itemWidth,
            itemHeight,
            'LINES',
            String(gameState.lines || 0),
            colors.textPrimary
        )

        // 等级
        this._drawDataItem(
            startX + itemWidth * 2,
            localY + 2,
            itemWidth,
            itemHeight,
            'LV',
            String(gameState.level || 1),
            colors.textGold
        )
    }

    /**
     * 绘制单个数据项
     */
    _drawDataItem(x, y, w, h, label, value, valueColor) {
        const { ctx, colors } = this

        ctx.textAlign = 'center'

        // 标签
        ctx.fillStyle = colors.textSecondary
        ctx.font = '8px "Courier New", monospace'
        ctx.textBaseline = 'top'
        ctx.fillText(label, x + w / 2, y + 2)

        // 数值
        ctx.fillStyle = valueColor
        ctx.font = `bold 14px "Courier New", monospace`
        ctx.textBaseline = 'middle'
        ctx.fillText(value, x + w / 2, y + h / 2 + 4)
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
        if (num >= 10000) {
            return (num / 1000).toFixed(1) + 'K'
        }
        return num.toLocaleString()
    }

    /**
     * 主渲染方法
     * @param {Object} gameState - { score, lines, level, highScore, combo }
     */
    render(gameState) {
        const { ctx, width, height, layout } = this

        // 清空画布
        ctx.clearRect(0, 0, width, height)

        // 1. 绘制面板背景
        this._drawPanelBackground()

        // 2. 左侧 NEXT 预览
        const nextX = layout.nextPreview.x - layout.hud.x
        const nextY = layout.nextPreview.y - layout.hud.y
        const nextSize = layout.nextPreview.size
        this._drawPreviewPanel(nextX, nextY, nextSize, 'NEXT', this.nextPiece, true)

        // 3. 中央信息区
        this._drawInfoPanel(gameState)

        // 4. 右侧 HOLD 预览
        const holdX = layout.holdPreview.x - layout.hud.x
        const holdY = layout.holdPreview.y - layout.hud.y
        const holdSize = layout.holdPreview.size
        this._drawPreviewPanel(holdX, holdY, holdSize, 'HOLD', this.holdPiece, false)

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

        // 在底部居中显示
        const centerX = width / 2
        const y = height - 8

        ctx.save()
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        // 脉动效果
        const pulse = Math.sin(Date.now() / 100) * 0.1 + 1

        ctx.font = `bold ${11 * pulse}px "Courier New", monospace`
        ctx.fillStyle = colors.textGold
        ctx.shadowColor = colors.neonOrange
        ctx.shadowBlur = 8
        ctx.fillText(`${combo}x COMBO`, centerX, y)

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
