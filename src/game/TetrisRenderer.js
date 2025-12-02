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
        // 1. 如果静态层脏了，或者有炸弹(需要闪烁动画)，重绘静态层
        if (this.isDirty || this.hasBombs) {
            this.renderStaticLayer(game.board)
            this.isDirty = false
        }

        // 2. 清空主画布
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)

        // 3. 绘制静态层到主画布
        this.ctx.drawImage(this.staticCanvas, 0, 0)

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
        
        // Check for bombs to enable continuous rendering
        this.hasBombs = board.some(row => row.includes(8))

        // 绘制已锁定的方块
        this.drawMatrix(this.staticCtx, board, { x: 0, y: 0 })
    }

    drawMatrix(ctx, matrix, offset, blockSize = BLOCK_SIZE) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    // 绘制方块
                    if (value === 8) {
                        const time = Date.now()
                        ctx.fillStyle = (Math.floor(time / 150) % 2 === 0) ? '#ffffff' : COLORS[value]
                    } else {
                        ctx.fillStyle = COLORS[value] || '#ffffff'
                    }

                    ctx.fillRect(
                        (x + offset.x) * blockSize,
                        (y + offset.y) * blockSize,
                        blockSize,
                        blockSize
                    )
                    
                    // 绘制高光/阴影效果 (简单的斜面效果)
                    ctx.lineWidth = 2
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
                    ctx.strokeRect(
                        (x + offset.x) * blockSize,
                        (y + offset.y) * blockSize,
                        blockSize,
                        blockSize
                    )
                }
            })
        })
    }

    drawGhostPiece(game) {
        const ghost = { ...game.currentPiece, y: game.currentPiece.y }
        while (!game.collide(game.board, ghost)) {
            ghost.y++
        }
        ghost.y--

        this.ctx.save()
        this.ctx.globalAlpha = 0.4
        this.drawMatrix(this.ctx, ghost.matrix, { x: ghost.x, y: ghost.y })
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
