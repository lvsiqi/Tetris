/**
 * GameBoardLayer - 游戏主画面层 (Layer 2)
 *
 * 职责：
 * 1. 渲染游戏网格边框
 * 2. 渲染已锁定的方块
 * 3. 渲染当前活动方块
 * 4. 渲染幽灵方块（预览落点）
 *
 * 更新频率：高频（每帧更新）
 *
 * 注意：
 * - 方块绘制函数由外部主题系统提供（drawBlock 占位符）
 * - 此层保持 1:2 的宽高比
 */

import { COLS, ROWS, COLORS } from '../../../game/config/constants'

export class GameBoardLayer {
    constructor(canvas, layout, dpr) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.layout = layout
        this.dpr = dpr

        // 缩放 context
        this.ctx.scale(dpr, dpr)

        // 游戏区域尺寸（逻辑像素）
        this.width = layout.gameBoard.width
        this.height = layout.gameBoard.height
        this.cellSize = layout.gameBoard.cellSize

        // 网格配置
        this.gridConfig = {
            borderColor: 'rgba(100, 200, 255, 0.3)',
            gridColor: 'rgba(100, 200, 255, 0.08)',
            borderWidth: 2,
            cornerRadius: 4
        }

        // 外部绘制策略（由主题系统设置）
        this.drawBlockStrategy = null
    }

    /**
     * 设置方块绘制策略（由主题系统调用）
     * @param {Function} strategy - drawBlock(ctx, x, y, type, cellSize) 函数
     */
    setDrawBlockStrategy(strategy) {
        this.drawBlockStrategy = strategy
    }

    /**
     * 绘制单个方块（使用策略模式）
     * @param {number} col - 列索引
     * @param {number} row - 行索引
     * @param {number} type - 方块类型 (1-8)
     * @param {number} alpha - 透明度 (0-1)
     */
    drawBlock(col, row, type, alpha = 1.0) {
        if (type === 0) return

        const { ctx, cellSize } = this
        const x = col * cellSize
        const y = row * cellSize

        ctx.save()
        ctx.globalAlpha = alpha

        // 如果有外部绘制策略，使用它
        if (this.drawBlockStrategy) {
            this.drawBlockStrategy(ctx, [[type]], { x: col, y: row }, cellSize)
        } else {
            // 默认绘制方式（简单填充）
            this._drawDefaultBlock(x, y, type)
        }

        ctx.restore()
    }

    /**
     * 默认方块绘制（当没有设置主题时使用）
     */
    _drawDefaultBlock(x, y, type) {
        const { ctx, cellSize } = this
        const color = COLORS[type] || '#ffffff'
        const padding = 1

        // 主体
        ctx.fillStyle = color
        ctx.fillRect(x + padding, y + padding, cellSize - padding * 2, cellSize - padding * 2)

        // 高光（左上）
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
        ctx.fillRect(x + padding, y + padding, cellSize - padding * 2, 3)
        ctx.fillRect(x + padding, y + padding, 3, cellSize - padding * 2)

        // 阴影（右下）
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
        ctx.fillRect(x + padding, y + cellSize - padding - 3, cellSize - padding * 2, 3)
        ctx.fillRect(x + cellSize - padding - 3, y + padding, 3, cellSize - padding * 2)
    }

    /**
     * 绘制游戏网格边框和背景
     */
    _drawGrid() {
        const { ctx, width, height, cellSize, gridConfig } = this
        const { borderColor, gridColor, borderWidth, cornerRadius } = gridConfig

        // 半透明背景
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)'
        this._roundRect(0, 0, width, height, cornerRadius)
        ctx.fill()

        // 绘制网格线
        ctx.strokeStyle = gridColor
        ctx.lineWidth = 0.5

        // 垂直线
        for (let col = 1; col < COLS; col++) {
            const x = col * cellSize
            ctx.beginPath()
            ctx.moveTo(x, 0)
            ctx.lineTo(x, height)
            ctx.stroke()
        }

        // 水平线
        for (let row = 1; row < ROWS; row++) {
            const y = row * cellSize
            ctx.beginPath()
            ctx.moveTo(0, y)
            ctx.lineTo(width, y)
            ctx.stroke()
        }

        // 边框
        ctx.strokeStyle = borderColor
        ctx.lineWidth = borderWidth
        this._roundRect(0, 0, width, height, cornerRadius)
        ctx.stroke()

        // 顶部发光效果
        const topGlow = ctx.createLinearGradient(0, 0, 0, 20)
        topGlow.addColorStop(0, 'rgba(100, 200, 255, 0.15)')
        topGlow.addColorStop(1, 'transparent')
        ctx.fillStyle = topGlow
        ctx.fillRect(0, 0, width, 20)
    }

    /**
     * 绘制圆角矩形路径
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
     * 渲染已锁定的方块（静态层）
     * @param {Array<Array<number>>} board - 游戏棋盘数据
     */
    renderGrid(board) {
        if (!board) return

        for (let row = 0; row < ROWS; row++) {
            for (let col = 0; col < COLS; col++) {
                const type = board[row][col]
                if (type !== 0) {
                    this.drawBlock(col, row, type)
                }
            }
        }
    }

    /**
     * 渲染当前活动方块
     * @param {Object} piece - { matrix, x, y, type }
     */
    renderActivePiece(piece) {
        if (!piece || !piece.matrix) return

        const { matrix, x: offsetX, y: offsetY } = piece

        matrix.forEach((row, py) => {
            row.forEach((type, px) => {
                if (type !== 0) {
                    this.drawBlock(offsetX + px, offsetY + py, type)
                }
            })
        })
    }

    /**
     * 渲染幽灵方块（落点预览）
     * @param {Object} piece - 当前方块
     * @param {number} ghostY - 幽灵方块的 Y 坐标
     */
    renderGhostPiece(piece, ghostY) {
        if (!piece || !piece.matrix || ghostY === undefined) return
        if (ghostY === piece.y) return  // 如果幽灵和当前方块重合，不绘制

        const { matrix, x: offsetX } = piece

        matrix.forEach((row, py) => {
            row.forEach((type, px) => {
                if (type !== 0) {
                    this.drawBlock(offsetX + px, ghostY + py, type, 0.25)
                }
            })
        })
    }

    /**
     * 主渲染方法
     * @param {Object} engine - 游戏引擎实例
     */
    render(engine) {
        const { ctx, width, height } = this

        // 清空画布
        ctx.clearRect(0, 0, width, height)

        // 1. 绘制网格
        this._drawGrid()

        if (!engine) return

        // 2. 绘制已锁定的方块
        this.renderGrid(engine.board)

        // 3. 绘制幽灵方块
        if (engine.currentPiece && engine.ghostY !== undefined) {
            this.renderGhostPiece(engine.currentPiece, engine.ghostY)
        }

        // 4. 绘制当前活动方块
        if (engine.currentPiece) {
            this.renderActivePiece(engine.currentPiece)
        }
    }

    /**
     * 强制重绘（主题切换时调用）
     */
    forceRedraw(engine) {
        this.render(engine)
    }
}
