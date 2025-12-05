import { COLS, ROWS, BLOCK_SIZE, NEXT_BLOCK_SIZE, COLORS, GHOST_ALPHA, GHOST_HIDE_HEIGHT } from './constants'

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
        this.bombLocations = [] // Cache for bomb locations to avoid full board scan
        
        // Optimization: Strategy Pattern for rendering
        this.initThemeStrategies()
        this.setTheme('classic')
    }

    initThemeStrategies() {
        this.themeStrategies = {
            'classic': this.drawClassicStyle.bind(this),
            'jelly': this.drawJellyStyle.bind(this),
            'neon': this.drawNeonStyle.bind(this),
            'origami': this.drawOrigamiStyle.bind(this),
            'pixel': this.drawPixelStyle.bind(this),
            'blueprint': this.drawBlueprintStyle.bind(this),
            'bubble': this.drawBubbleStyle.bind(this),
            'steampunk': this.drawSteampunkStyle.bind(this),
            'runes': this.drawRunesStyle.bind(this),
            'chalk': this.drawChalkStyle.bind(this),
            'ascii': this.drawAsciiStyle.bind(this),
            'constellation': this.drawConstellationStyle.bind(this),
            'universe': this.drawUniverseStyle.bind(this),
            'glitch': this.drawGlitchStyle.bind(this),
            'ink': this.drawInkStyle.bind(this),
            'crystal': this.drawCrystalStyle.bind(this)
        }
    }

    setTheme(theme) {
        if (this.currentTheme !== theme) {
            this.currentTheme = theme
            this.currentDrawStrategy = this.themeStrategies[theme] || this.themeStrategies['classic']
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
        // Optimization: Use cached bomb locations instead of scanning the whole board
        if (this.bombLocations.length > 0) {
            this.bombLocations.forEach(bomb => {
                // Re-verify bomb is still there (safety check)
                if (game.board[bomb.y] && game.board[bomb.y][bomb.x] === 8) {
                    // Draw single bomb
                    // We can reuse drawMatrix logic but for single cell
                    // Or just call strategy directly if we want to be super fast
                    // But drawMatrix expects a matrix. Let's make a mini matrix or just call strategy.
                    // Calling strategy directly is complex because it expects matrix.
                    // Let's use a helper or just call drawMatrix with a 1x1 matrix? No, overhead.
                    // Actually drawMatrix iterates.
                    // Let's just call the strategy with a 1x1 matrix constructed on the fly? No, GC.
                    // Best way: The strategy methods iterate the matrix.
                    // We should probably expose a method to draw a single block in the strategy.
                    // But for now, let's just use the strategy with a dummy 1x1 matrix or modify strategies.
                    // Modifying all strategies is too much change.
                    // Let's just use drawMatrix with a filter that matches only this bomb? No, that scans.
                    // Let's just use drawMatrix with a 1x1 matrix representing the bomb.
                    // const miniMatrix = [[8]];
                    // this.drawMatrix(this.ctx, miniMatrix, {x: bomb.x, y: bomb.y});
                    // This creates arrays every frame.
                    // Better: Just iterate the bombLocations and draw them manually?
                    // No, we want to respect themes.
                    // Let's look at drawMatrix again. It calls currentDrawStrategy.
                    // Strategies iterate matrix.
                    // We can't easily reuse strategies for single blocks without refactoring strategies.
                    // Wait, the user said "Bomb Scanning Optimization".
                    // The scan is the loop over 200 items.
                    // If I loop over bombLocations (e.g. 2 items), and for each item I call drawMatrix with 1x1 matrix.
                    // The overhead of creating [[8]] is small compared to 200 iterations?
                    // Actually, let's just use a shared static 1x1 matrix for bombs.
                    
                    // Reuse a static 1x1 matrix to avoid GC
                    if (!this._bombMatrix) this._bombMatrix = [[8]];
                    this.drawMatrix(this.ctx, this._bombMatrix, {x: bomb.x, y: bomb.y});
                }
            });
        }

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

        // 6. 绘制预览和暂存 (仅当需要时重绘，或者包含炸弹时需要持续重绘以显示闪烁动画)
        const hasBomb = (piece) => piece && piece.matrix && piece.matrix.some(row => row.some(val => val === 8));

        if (game.nextDirty || hasBomb(game.nextPiece)) {
            this.drawNextPiece(game.nextPiece)
        }
        if (game.holdDirty || hasBomb(game.holdPiece)) {
            this.drawHoldPiece(game.holdPiece)
        }
    }
    
    renderStaticLayer(board) {
        this.staticCtx.clearRect(0, 0, this.staticCanvas.width, this.staticCanvas.height)
        this.bombLocations = [] // Reset cache
        
        // 绘制已锁定的方块，但跳过炸弹 (type 8)
        // 炸弹由主循环每一帧单独绘制以实现动画效果
        // Optimization: Collect bombs while iterating
        // We can't use drawMatrix here because we need to hook into the loop to find bombs
        // But drawMatrix delegates to strategy.
        // We can iterate board manually to find bombs, THEN call drawMatrix to draw static blocks.
        // This adds one loop over board (200 items).
        // Is it worth it?
        // Yes, because renderStaticLayer is called rarely (only on lock/clear).
        // render() is called every frame (60fps).
        // So moving the O(N) scan from render() to renderStaticLayer() is a huge win.
        
        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (board[y][x] === 8) {
                    this.bombLocations.push({x, y});
                }
            }
        }
        
        this.drawMatrix(this.staticCtx, board, { x: 0, y: 0 }, BLOCK_SIZE, (val) => val !== 8)
    }

    // 增量绘制：仅将新锁定的方块绘制到静态层，避免全量重绘
    drawStaticPiece(piece) {
        // Update bomb cache incrementally
        piece.matrix.forEach((row, py) => {
            row.forEach((val, px) => {
                if (val === 8) {
                    this.bombLocations.push({
                        x: piece.x + px,
                        y: piece.y + py
                    });
                }
            });
        });
        
        this.drawMatrix(this.staticCtx, piece.matrix, { x: piece.x, y: piece.y }, BLOCK_SIZE, (val) => val !== 8)
    }

    drawMatrix(ctx, matrix, offset, blockSize = BLOCK_SIZE, filter = null) {
        if (this.currentDrawStrategy) {
            this.currentDrawStrategy(ctx, matrix, offset, blockSize, filter)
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
        // 检测是否为投影 (根据透明度判断)
        const isGhost = ctx.globalAlpha < 0.9

        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 1. 内部填充 (深色半透明，透出背景)
                    // 投影时让填充更淡
                    ctx.fillStyle = this.hexToRgba(color, isGhost ? 0.1 : 0.1)
                    ctx.fillRect(px + 2, py + 2, blockSize - 4, blockSize - 4)

                    // 2. 强力发光边框
                    // 投影时大幅降低发光强度
                    ctx.shadowBlur = isGhost ? 5 : 10
                    ctx.shadowColor = color
                    // 关键：投影时降低线条本身的透明度
                    ctx.strokeStyle = isGhost ? this.hexToRgba(color, 0.6) : color
                    ctx.lineWidth = isGhost ? 1 : 2
                    ctx.strokeRect(px + 2, py + 2, blockSize - 4, blockSize - 4)
                    
                    // 3. 核心高亮 (增加层次)
                    ctx.shadowBlur = 0
                    ctx.fillStyle = isGhost ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.3)'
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

    drawPixelStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 4x4 像素点阵
                    const pixelSize = blockSize / 4
                    ctx.fillStyle = color
                    
                    for(let i=0; i<4; i++) {
                        for(let j=0; j<4; j++) {
                            // 边缘像素稍微暗一点，模拟立体感
                            if (i===0 || i===3 || j===0 || j===3) {
                                ctx.fillStyle = this.hexToRgba(color, 0.8)
                            } else {
                                ctx.fillStyle = color
                            }
                            // 留一点间隙
                            ctx.fillRect(px + j*pixelSize + 0.5, py + i*pixelSize + 0.5, pixelSize - 1, pixelSize - 1)
                        }
                    }
                }
            })
        })
    }

    drawBlueprintStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    
                    // 蓝晒底色
                    ctx.fillStyle = 'rgba(0, 49, 83, 0.9)' // Prussian Blue
                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 白色虚线边框
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
                    ctx.lineWidth = 1.5
                    ctx.setLineDash([3, 2])
                    ctx.strokeRect(px + 2, py + 2, blockSize - 4, blockSize - 4)
                    ctx.setLineDash([]) // Reset
                    
                    // 内部辅助线 (对角线)
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.moveTo(px, py); ctx.lineTo(px + blockSize, py + blockSize)
                    ctx.moveTo(px + blockSize, py); ctx.lineTo(px, py + blockSize)
                    ctx.stroke()
                    
                    // 测量标注点
                    ctx.fillStyle = '#fff'
                    ctx.fillRect(px + blockSize/2 - 1, py + blockSize/2 - 1, 2, 2)
                }
            })
        })
    }

    drawBubbleStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    const cx = px + blockSize / 2
                    const cy = py + blockSize / 2
                    const r = blockSize / 2 - 1

                    // 气泡本体 (半透明)
                    ctx.fillStyle = this.hexToRgba(color, 0.3)
                    ctx.beginPath()
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                    ctx.fill()
                    
                    // 边缘光晕 (彩虹色模拟薄膜干涉)
                    const grad = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r)
                    grad.addColorStop(0, 'rgba(255,255,255,0)')
                    grad.addColorStop(0.8, this.hexToRgba(color, 0.6))
                    grad.addColorStop(1, 'rgba(255,255,255,0.8)')
                    
                    ctx.fillStyle = grad
                    ctx.beginPath()
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                    ctx.fill()
                    
                    // 新月形高光
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
                    ctx.beginPath()
                    ctx.ellipse(cx - r*0.4, cy - r*0.4, r*0.25, r*0.15, Math.PI/4, 0, Math.PI*2)
                    ctx.fill()
                }
            })
        })
    }

    drawSteampunkStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    
                    // 金属底色 (古铜色渐变)
                    const grad = ctx.createLinearGradient(px, py, px + blockSize, py + blockSize)
                    grad.addColorStop(0, '#cd7f32') // Bronze
                    grad.addColorStop(0.5, '#b87333') // Copper
                    grad.addColorStop(1, '#8b4513') // SaddleBrown
                    
                    ctx.fillStyle = grad
                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 内部齿轮纹理 (简化为同心圆环)
                    ctx.strokeStyle = 'rgba(0,0,0,0.3)'
                    ctx.lineWidth = 2
                    ctx.beginPath()
                    ctx.arc(px + blockSize/2, py + blockSize/2, blockSize/3, 0, Math.PI*2)
                    ctx.stroke()
                    
                    // 四角铆钉
                    ctx.fillStyle = '#333'
                    const rivetOffset = 4
                    ctx.beginPath()
                    ctx.arc(px + rivetOffset, py + rivetOffset, 2, 0, Math.PI*2)
                    ctx.arc(px + blockSize - rivetOffset, py + rivetOffset, 2, 0, Math.PI*2)
                    ctx.arc(px + rivetOffset, py + blockSize - rivetOffset, 2, 0, Math.PI*2)
                    ctx.arc(px + blockSize - rivetOffset, py + blockSize - rivetOffset, 2, 0, Math.PI*2)
                    ctx.fill()
                    
                    // 金属高光边框
                    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
                    ctx.lineWidth = 1
                    ctx.strokeRect(px, py, blockSize, blockSize)
                }
            })
        })
    }

    drawRunesStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    ctx.save() // 隔离状态
                    // 检测是否为投影
                    const isGhost = ctx.globalAlpha < 0.9

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 岩石底色
                    ctx.fillStyle = '#4a4a4a'
                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 岩石纹理 (随机裂纹)
                    ctx.strokeStyle = '#333'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.moveTo(px + Math.random()*blockSize, py)
                    ctx.lineTo(px + Math.random()*blockSize, py + blockSize)
                    ctx.stroke()
                    
                    // 发光符文 (简化为几何图形)
                    // 投影时移除发光效果
                    ctx.shadowBlur = isGhost ? 0 : 5
                    ctx.shadowColor = color
                    ctx.strokeStyle = color
                    ctx.lineWidth = 2
                    
                    const cx = px + blockSize/2
                    const cy = py + blockSize/2
                    const r = blockSize/4
                    
                    ctx.beginPath()
                    // 随机画圆、方或三角作为符文
                    const type = (x + y) % 3
                    if (type === 0) ctx.arc(cx, cy, r, 0, Math.PI*2)
                    else if (type === 1) ctx.strokeRect(cx-r, cy-r, r*2, r*2)
                    else {
                        ctx.moveTo(cx, cy-r); ctx.lineTo(cx+r, cy+r); ctx.lineTo(cx-r, cy+r); ctx.closePath()
                    }
                    ctx.stroke()
                    
                    ctx.restore() // 恢复状态
                }
            })
        })
    }

    drawChalkStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 粉笔线条：稍微抖动
                    ctx.strokeStyle = color
                    ctx.lineWidth = 2
                    ctx.lineCap = 'round'
                    
                    // 模拟手绘边框
                    ctx.beginPath()
                    const jitter = () => (Math.random() - 0.5) * 2
                    ctx.moveTo(px + jitter(), py + jitter())
                    ctx.lineTo(px + blockSize + jitter(), py + jitter())
                    ctx.lineTo(px + blockSize + jitter(), py + blockSize + jitter())
                    ctx.lineTo(px + jitter(), py + blockSize + jitter())
                    ctx.closePath()
                    ctx.stroke()
                    
                    // 内部涂抹：斜线填充
                    ctx.save()
                    ctx.clip()
                    ctx.strokeStyle = this.hexToRgba(color, 0.5)
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    for(let i = -blockSize; i < blockSize * 2; i += 4) {
                        ctx.moveTo(px + i, py)
                        ctx.lineTo(px + i - blockSize, py + blockSize)
                    }
                    ctx.stroke()
                    ctx.restore()
                }
            })
        })
    }

    drawAsciiStyle(ctx, matrix, offset, blockSize, filter) {
        ctx.font = `${blockSize * 0.8}px monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    
                    // 黑色背景
                    ctx.fillStyle = 'rgba(0, 20, 0, 0.9)'
                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 绿色字符
                    ctx.fillStyle = '#0f0'
                    // 随机字符：0, 1, 或片假名
                    const chars = '01XYZ@#&'
                    // 使用坐标作为种子，保证同一位置字符不变，除非刷新
                    const charIndex = (x + y + Math.floor(Date.now() / 200)) % chars.length
                    const char = chars[charIndex]
                    
                    ctx.fillText(char, px + blockSize/2, py + blockSize/2)
                    
                    // 边框
                    ctx.strokeStyle = '#0f0'
                    ctx.lineWidth = 1
                    ctx.strokeRect(px, py, blockSize, blockSize)
                }
            })
        })
    }

    drawConstellationStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    ctx.save() // 隔离状态，防止光效污染

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 优化：增强辨识度
                    // 1. 背景填充
                    ctx.fillStyle = this.hexToRgba(color, 0.25)
                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 2. 边框
                    ctx.strokeStyle = this.hexToRgba(color, 0.5)
                    ctx.lineWidth = 1
                    ctx.strokeRect(px, py, blockSize, blockSize)
                    
                    // 星星 (中心点)
                    const cx = px + blockSize/2
                    const cy = py + blockSize/2
                    
                    ctx.fillStyle = '#fff'
                    ctx.shadowBlur = 4
                    ctx.shadowColor = '#fff'
                    ctx.beginPath()
                    ctx.arc(cx, cy, 2, 0, Math.PI*2)
                    ctx.fill()
                    
                    // 连线 (向四周连接)
                    ctx.strokeStyle = this.hexToRgba(color, 0.8)
                    ctx.lineWidth = 1.5
                    ctx.shadowBlur = 0 // 连线不需要阴影
                    
                    // 简单的十字连线，模拟星座图
                    ctx.beginPath()
                    if (y > 0 && matrix[y-1][x]) { ctx.moveTo(cx, cy); ctx.lineTo(cx, py); } // Up
                    if (y < matrix.length-1 && matrix[y+1][x]) { ctx.moveTo(cx, cy); ctx.lineTo(cx, py + blockSize); } // Down
                    if (x > 0 && matrix[y][x-1]) { ctx.moveTo(cx, cy); ctx.lineTo(px, cy); } // Left
                    if (x < row.length-1 && matrix[y][x+1]) { ctx.moveTo(cx, cy); ctx.lineTo(px + blockSize, cy); } // Right
                    ctx.stroke()
                    
                    ctx.restore() // 恢复状态
                }
            })
        })
    }

    drawUniverseStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    ctx.save() // 隔离状态

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const cx = px + blockSize/2
                    const cy = py + blockSize/2
                    const baseAlpha = ctx.globalAlpha // 记录基础透明度(处理幽灵方块)
                    
                    // 获取方块颜色
                    const baseColor = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 1. 宇宙深空底色 (纯黑背景，增强对比度)
                    ctx.fillStyle = '#000000'
                    ctx.fillRect(px, py, blockSize, blockSize)

                    // 2. 星云辉光 (使用方块颜色，作为主要识别特征)
                    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, blockSize)
                    grad.addColorStop(0, this.hexToRgba(baseColor, 0.8))   // 核心亮
                    grad.addColorStop(0.5, this.hexToRgba(baseColor, 0.2)) // 扩散光
                    grad.addColorStop(1, 'rgba(0,0,0,0)')                  // 边缘黑
                    
                    ctx.fillStyle = grad
                    ctx.fillRect(px, py, blockSize, blockSize)

                    // 3. 内部恒星 (闪烁效果)
                    const seed = (x * 13 + y * 7)
                    const starCount = 3
                    
                    ctx.fillStyle = '#ffffff'
                    for(let i=0; i<starCount; i++) {
                        // 伪随机位置
                        const sx = px + ((Math.sin(seed + i * 100) + 1) / 2) * (blockSize - 6) + 3
                        const sy = py + ((Math.cos(seed * i * 100) + 1) / 2) * (blockSize - 6) + 3
                        const size = ((Math.sin(seed * i * 2) + 1) / 2) * 1.2 + 0.5
                        
                        // 闪烁计算
                        const blink = Math.sin(Date.now() / 200 + seed + i) * 0.4 + 0.6
                        ctx.globalAlpha = baseAlpha * blink
                        
                        ctx.beginPath()
                        ctx.arc(sx, sy, size, 0, Math.PI*2)
                        ctx.fill()
                    }
                    
                    // 恢复透明度绘制边框
                    ctx.globalAlpha = baseAlpha

                    // 4. 能量边框 (高亮，增强轮廓)
                    ctx.shadowBlur = 6
                    ctx.shadowColor = baseColor
                    ctx.strokeStyle = this.hexToRgba(baseColor, 0.9)
                    ctx.lineWidth = 1.5
                    ctx.strokeRect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                    
                    ctx.restore() // 恢复状态
                }
            })
        })
    }

    drawGlitchStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 1. RGB 分离 (色差残影)
                    ctx.globalCompositeOperation = 'screen'
                    
                    // 红色通道偏移
                    ctx.fillStyle = 'rgba(255, 0, 0, 0.7)'
                    ctx.fillRect(px - 2, py, blockSize, blockSize)
                    
                    // 青色通道偏移
                    ctx.fillStyle = 'rgba(0, 255, 255, 0.7)'
                    ctx.fillRect(px + 2, py, blockSize, blockSize)
                    
                    ctx.globalCompositeOperation = 'source-over'

                    // 2. 主体 (带扫描线)
                    ctx.fillStyle = color
                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 扫描线遮罩
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
                    for(let i=0; i<blockSize; i+=4) {
                        ctx.fillRect(px, py + i, blockSize, 1)
                    }
                    
                    // 3. 随机噪点块 (模拟信号丢失)
                    if (Math.random() > 0.95) {
                        ctx.fillStyle = '#fff'
                        ctx.fillRect(px + Math.random() * blockSize, py + Math.random() * blockSize, 4, 2)
                    }
                }
            })
        })
    }

    drawInkStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    const cx = px + blockSize / 2
                    const cy = py + blockSize / 2
                    const r = blockSize / 1.8

                    // 1. 墨晕 (径向渐变)
                    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
                    grad.addColorStop(0, color)
                    grad.addColorStop(0.7, this.hexToRgba(color, 0.8))
                    grad.addColorStop(1, 'rgba(0,0,0,0)') // 边缘羽化
                    
                    ctx.fillStyle = grad
                    ctx.beginPath()
                    // 不规则圆形 (模拟墨点)
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                    ctx.fill()
                    
                    // 2. 随机飞白 (噪点)
                    if (Math.random() > 0.7) {
                        ctx.fillStyle = this.hexToRgba(color, 0.4)
                        ctx.beginPath()
                        ctx.arc(cx + (Math.random()-0.5)*10, cy + (Math.random()-0.5)*10, 2, 0, Math.PI*2)
                        ctx.fill()
                    }
                }
            })
        })
    }

    drawCrystalStyle(ctx, matrix, offset, blockSize, filter) {
        matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    if (filter && !filter(value)) return

                    const px = (x + offset.x) * blockSize
                    const py = (y + offset.y) * blockSize
                    const color = (value === 8 && Math.floor(Date.now() / 150) % 2 === 0) ? '#ffffff' : (COLORS[value] || '#ffffff')

                    // 1. 底色
                    ctx.fillStyle = this.hexToRgba(color, 0.3)
                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 2. 晶体切面 (X形分割)
                    const cx = px + blockSize / 2
                    const cy = py + blockSize / 2
                    
                    // 上切面 (亮)
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
                    ctx.beginPath()
                    ctx.moveTo(px, py)
                    ctx.lineTo(px + blockSize, py)
                    ctx.lineTo(cx, cy)
                    ctx.fill()
                    
                    // 下切面 (暗)
                    ctx.fillStyle = this.hexToRgba(color, 0.6)
                    ctx.beginPath()
                    ctx.moveTo(px, py + blockSize)
                    ctx.lineTo(px + blockSize, py + blockSize)
                    ctx.lineTo(cx, cy)
                    ctx.fill()
                    
                    // 左切面 (中)
                    ctx.fillStyle = this.hexToRgba(color, 0.4)
                    ctx.beginPath()
                    ctx.moveTo(px, py)
                    ctx.lineTo(px, py + blockSize)
                    ctx.lineTo(cx, cy)
                    ctx.fill()
                    
                    // 右切面 (中)
                    ctx.fillStyle = this.hexToRgba(color, 0.4)
                    ctx.beginPath()
                    ctx.moveTo(px + blockSize, py)
                    ctx.lineTo(px + blockSize, py + blockSize)
                    ctx.lineTo(cx, cy)
                    ctx.fill()
                    
                    // 3. 锐利边框
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
                    ctx.lineWidth = 1
                    ctx.strokeRect(px, py, blockSize, blockSize)
                    
                    // 内部十字棱线
                    ctx.beginPath()
                    ctx.moveTo(px, py); ctx.lineTo(px + blockSize, py + blockSize)
                    ctx.moveTo(px + blockSize, py); ctx.lineTo(px, py + blockSize)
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

        // 检查堆叠高度，如果过高则隐藏幽灵方块，避免视觉干扰
        let stackHeight = 0
        for (let y = 0; y < ROWS; y++) {
            // 只要这一行有非0元素（且不是炸弹，炸弹通常也算占位），就算作堆叠高度
            // 注意：这里简单判断非0，如果炸弹(8)也算高度的话。通常炸弹也是障碍物。
            if (game.board[y].some(val => val !== 0)) {
                stackHeight = ROWS - y
                break
            }
        }
        
        if (stackHeight > GHOST_HIDE_HEIGHT) return

        this.ctx.save()
        this.ctx.globalAlpha = GHOST_ALPHA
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
