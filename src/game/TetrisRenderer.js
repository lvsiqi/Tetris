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
        this.currentTheme = 'classic' // 默认主题
    }

    setTheme(theme) {
        if (this.currentTheme !== theme) {
            this.currentTheme = theme
            this.markDirty() // 切换主题后强制重绘静态层
            // 同时也需要重绘预览和暂存
            // 注意：这里无法直接标记 game.nextDirty，因为 renderer 不持有 game 引用
            // 但由于静态层重绘会在下一帧 render 中触发，动态层也会重绘，所以主画面没问题
            // 预览和暂存的重绘依赖于外部调用或下一次 update
        }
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

        // 6. 绘制预览和暂存 (仅当需要时重绘)
        if (game.nextDirty) {
            this.drawNextPiece(game.nextPiece)
        }
        if (game.holdDirty) {
            this.drawHoldPiece(game.holdPiece)
        }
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
        if (this.currentTheme === 'jelly') {
            this.drawJellyStyle(ctx, matrix, offset, blockSize, filter)
        } else if (this.currentTheme === 'neon') {
            this.drawNeonStyle(ctx, matrix, offset, blockSize, filter)
        } else if (this.currentTheme === 'origami') {
            this.drawOrigamiStyle(ctx, matrix, offset, blockSize, filter)
        } else {
            this.drawClassicStyle(ctx, matrix, offset, blockSize, filter)
        }
    }

    drawClassicStyle(ctx, matrix, offset, blockSize, filter) {
        // 批量渲染优化：按颜色分组
        const batches = {}
        const strokePath = new Path2D() // 统一描边路径

        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize

                    // 1. 收集描边路径 (所有方块统一描边)
                    strokePath.rect(px, py, blockSize, blockSize)

                    // 2. 收集填充路径 (按颜色分组)
                    let color
                    if (value === 8) {
                        // 炸弹特殊处理：动态颜色
                        const time = Date.now()
                        color = (Math.floor(time / 150) % 2 === 0) ? '#ffffff' : COLORS[value]
                    } else {
                        color = COLORS[value] || '#ffffff'
                    }

                    if (!batches[color]) {
                        batches[color] = new Path2D()
                    }
                    batches[color].rect(px, py, blockSize, blockSize)
                }
            })
        })

        // 3. 批量绘制填充 (减少 fillStyle 切换和 draw calls)
        for (const [color, path] of Object.entries(batches)) {
            ctx.fillStyle = color
            ctx.fill(path)
        }

        // 4. 统一绘制描边 (浮在所有填充之上，效果更清晰)
        ctx.lineWidth = 2
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
        ctx.stroke(strokePath)
    }

    drawJellyStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    
                    let color
                    if (value === 8) {
                        const time = Date.now()
                        color = (Math.floor(time / 150) % 2 === 0) ? '#ffffff' : COLORS[value]
                    } else {
                        color = COLORS[value] || '#ffffff'
                    }

                    // 1. 绘制圆角底色 (半透明)
                    ctx.fillStyle = this.hexToRgba(color, 0.85)
                    ctx.beginPath()
                    // 兼容性处理：如果不支持 roundRect，回退到 rect
                    if (ctx.roundRect) {
                        ctx.roundRect(px + 1, py + 1, blockSize - 2, blockSize - 2, 6)
                    } else {
                        ctx.rect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                    }
                    ctx.fill()

                    // 2. 绘制高光 (模拟Q弹质感)
                    const grad = ctx.createLinearGradient(px, py, px, py + blockSize)
                    grad.addColorStop(0, 'rgba(255,255,255,0.7)')
                    grad.addColorStop(0.4, 'rgba(255,255,255,0)')
                    ctx.fillStyle = grad
                    ctx.fill()
                    
                    // 3. 绘制内发光边框
                    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
                    ctx.lineWidth = 1.5
                    ctx.stroke()
                }
            })
        })
    }

    drawNeonStyle(ctx, matrix, offset, blockSize, filter) {
        ctx.save()
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 1. 内部填充 (深色半透明，透出背景)
                    ctx.fillStyle = this.hexToRgba(color, 0.1)
                    ctx.fillRect(px + 2, py + 2, blockSize - 4, blockSize - 4)

                    // 2. 强力发光边框
                    ctx.shadowBlur = 10
                    ctx.shadowColor = color
                    ctx.strokeStyle = color
                    ctx.lineWidth = 2
                    ctx.strokeRect(px + 2, py + 2, blockSize - 4, blockSize - 4)
                    
                    // 3. 核心高亮 (增加层次)
                    ctx.shadowBlur = 0
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
                    ctx.fillRect(px + 8, py + 8, blockSize - 16, blockSize - 16)
                }
            })
        })
        ctx.restore()
    }

    drawOrigamiStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 极简折纸：对角线分割
                    
                    // 左上三角形 (亮色)
                    ctx.fillStyle = color
                    ctx.beginPath()
                    ctx.moveTo(px, py)
                    ctx.lineTo(px + blockSize, py)
                    ctx.lineTo(px, py + blockSize)
                    ctx.fill()

                    // 右下三角形 (暗色 - 模拟折叠阴影)
                    ctx.fillStyle = this.hexToRgba(color, 0.6) // 变暗
                    ctx.beginPath()
                    ctx.moveTo(px + blockSize, py)
                    ctx.lineTo(px + blockSize, py + blockSize)
                    ctx.lineTo(px, py + blockSize)
                    ctx.fill()
                    
                    // 细微的折痕线
                    ctx.strokeStyle = 'rgba(0,0,0,0.1)'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.moveTo(px + blockSize, py)
                    ctx.lineTo(px, py + blockSize)
                    ctx.stroke()
                }
            })
        })
    }

    hexToRgba(hex, alpha) {
        if (!hex) return `rgba(0,0,0,${alpha})`
        let r = 0, g = 0, b = 0
        if (hex.length === 4) {
            r = parseInt(hex[1] + hex[1], 16)
            g = parseInt(hex[2] + hex[2], 16)
            b = parseInt(hex[3] + hex[3], 16)
        } else if (hex.length === 7) {
            r = parseInt(hex.slice(1, 3), 16)
            g = parseInt(hex.slice(3, 5), 16)
            b = parseInt(hex.slice(5, 7), 16)
        }
        return `rgba(${r}, ${g}, ${b}, ${alpha})`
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
