import { COLS, ROWS, BLOCK_SIZE, NEXT_BLOCK_SIZE, COLORS } from './constants'

export class TetrisRenderer {
    constructor(canvas, nextCanvas, holdCanvas) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.nextCanvas = nextCanvas
        this.nextCtx = nextCanvas.getContext('2d')
        this.holdCanvas = holdCanvas
        this.holdCtx = holdCanvas.getContext('2d')

        // 静态层 Canvas (离屏缓存)
        this.staticCanvas = document.createElement('canvas')
        this.staticCtx = this.staticCanvas.getContext('2d')
        
        this.initCanvas()
        this.isDirty = true // 标记静态层是否需要重绘
        this.hasBombs = false // 标记是否有炸弹需要动画
    }

    initCanvas() {
        // 设置主画布尺寸
        this.canvas.width = COLS * BLOCK_SIZE
        this.canvas.height = ROWS * BLOCK_SIZE
        
        // 设置静态画布尺寸
        this.staticCanvas.width = this.canvas.width
        this.staticCanvas.height = this.canvas.height

        // 设置预览画布尺寸
        this.nextCanvas.width = 4 * NEXT_BLOCK_SIZE
        this.nextCanvas.height = 4 * NEXT_BLOCK_SIZE
        this.holdCanvas.width = 4 * NEXT_BLOCK_SIZE
        this.holdCanvas.height = 4 * NEXT_BLOCK_SIZE
    }

    markDirty() {
        this.isDirty = true
    }

    render(game, particleSystem) {
        // 1. 仅当静态层脏了才重绘 (炸弹不再导致重绘)
        if (this.isDirty) {
            this.renderStaticLayer(game.board)
            this.isDirty = false
        }

        // 2. 清空主画布
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)

        // 3. 绘制静态层到主画布
        this.ctx.drawImage(this.staticCanvas, 0, 0)

        // 3.5 绘制炸弹 (动态闪烁效果，独立于静态层)
        // 仅绘制 board 中的炸弹 (type === 8)
        this.drawMatrix(this.ctx, game.board, { x: 0, y: 0 }, BLOCK_SIZE, (val) => val === 8)

        // 4. 绘制动态元素 (当前方块、幽灵方块)
        if (game.currentPiece) {
            this.drawGhostPiece(game)
            this.drawMatrix(this.ctx, game.currentPiece.matrix, { 
                x: game.currentPiece.x, 
                y: game.currentPiece.y 
            })
        }

        // 5. 绘制粒子特效
        if (particleSystem) {
            particleSystem.draw(this.ctx)
        }

        // 6. 绘制预览和暂存 (每一帧都绘制，确保状态同步)
        this.drawNextPiece(game.nextPiece)
        this.drawHoldPiece(game.holdPiece)
    }
    
    renderStaticLayer(board) {
        this.staticCtx.clearRect(0, 0, this.staticCanvas.width, this.staticCanvas.height)
        
        // 绘制已锁定的方块，但跳过炸弹 (type 8)
        // 炸弹由主循环每一帧单独绘制以实现动画效果
        this.drawMatrix(this.staticCtx, board, { x: 0, y: 0 }, BLOCK_SIZE, (val) => val !== 8)
    }

    // 增量绘制：仅将新锁定的方块绘制到静态层，避免全量重绘
    drawStaticPiece(piece) {
        this.drawMatrix(this.staticCtx, piece.matrix, { x: piece.x, y: piece.y }, BLOCK_SIZE, (val) => val !== 8)
    }

    drawMatrix(ctx, matrix, offset, blockSize = BLOCK_SIZE, filter = null) {
        // 提取公共样式设置，减少循环内的状态切换开销
        ctx.lineWidth = 2
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'

        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    // 如果提供了过滤器且不满足条件，则跳过
                    if (filter && !filter(value)) return

                    // 绘制方块
                    if (value === 8) {
                        const time = Date.now()
                        ctx.fillStyle = (Math.floor(time / 150) % 2 === 0) ? '#ffffff' : COLORS[value]
                    } else {
                        ctx.fillStyle = COLORS[value] || '#ffffff'
                    }

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize

                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 绘制高光/阴影效果 (简单的斜面效果)
                    ctx.strokeRect(px, py, blockSize, blockSize)
                }
            })
        })
    }

    drawGhostPiece(game) {
        // 优化：直接使用引擎计算好的 ghostY，避免重复计算
        if (game.ghostY === undefined) return // 安全检查

        this.ctx.save()
        this.ctx.globalAlpha = 0.4
        this.drawMatrix(this.ctx, game.currentPiece.matrix, { x: game.currentPiece.x, y: game.ghostY })
        this.ctx.restore()
    }

    drawNextPiece(piece) {
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height)
        if (!piece) return
        this.drawPreviewMatrix(this.nextCtx, piece.matrix)
    }

    drawHoldPiece(piece) {
        this.holdCtx.clearRect(0, 0, this.holdCanvas.width, this.holdCanvas.height)
        if (!piece) return
        this.drawPreviewMatrix(this.holdCtx, piece.matrix)
    }

    drawPreviewMatrix(ctx, matrix) {
        // 居中计算
        const blockSize = NEXT_BLOCK_SIZE
        const offsetX = (4 - matrix[0].length) / 2
        const offsetY = (4 - matrix.length) / 2
        
        this.drawMatrix(ctx, matrix, { x: offsetX, y: offsetY }, blockSize)
    }
}
