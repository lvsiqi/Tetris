import { COLS, ROWS, BLOCK_SIZE, NEXT_BLOCK_SIZE, COLORS, BLOCK_TYPES } from '../config/constants'
import { GHOST_ALPHA, GHOST_HIDE_HEIGHT } from '../config/config'
import { isDynamic, getRenderColor } from '../utils/BlockBehavior'
import { drawClassicStyle } from '../themes/classic'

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
        this.loadedStrategies = {
            'classic': drawClassicStyle
        }
        
        this.themeLoaders = {
            'classic': () => Promise.resolve({ drawClassicStyle }),
            'jelly': () => import('../themes/jelly'),
            'neon': () => import('../themes/neon'),
            'origami': () => import('../themes/origami'),
            'pixel': () => import('../themes/pixel'),
            'blueprint': () => import('../themes/blueprint'),
            'bubble': () => import('../themes/bubble'),
            'steampunk': () => import('../themes/steampunk'),
            'runes': () => import('../themes/runes'),
            'chalk': () => import('../themes/chalk'),
            'ascii': () => import('../themes/ascii'),
            'constellation': () => import('../themes/constellation'),
            'universe': () => import('../themes/universe'),
            'glitch': () => import('../themes/glitch'),
            'ink': () => import('../themes/ink'),
            'crystal': () => import('../themes/crystal')
        }
    }

    setTheme(theme) {
        if (this.currentTheme === theme && this.currentDrawStrategy) return

        this.currentTheme = theme
        
        // 1. 如果已经加载，直接使用
        if (this.loadedStrategies[theme]) {
            this.currentDrawStrategy = this.loadedStrategies[theme]
            this.markDirty()
            return
        }

        // 2. 如果未加载，发起加载
        if (this.themeLoaders[theme]) {
            this.themeLoaders[theme]().then(module => {
                // 构造导出函数名: drawThemeStyle
                const exportName = `draw${theme.charAt(0).toUpperCase() + theme.slice(1)}Style`
                const strategy = module[exportName]
                
                if (strategy) {
                    this.loadedStrategies[theme] = strategy
                    // 只有当用户仍然停留在该主题时才应用
                    if (this.currentTheme === theme) {
                        this.currentDrawStrategy = strategy
                        this.markDirty()
                    }
                } else {
                    console.error(`Theme strategy ${exportName} not found in module`)
                }
            }).catch(err => {
                console.error(`Failed to load theme: ${theme}`, err)
            })
        }
        
        // 3. 加载期间保持当前策略，或者回退到 classic (如果当前策略为空)
        if (!this.currentDrawStrategy) {
            this.currentDrawStrategy = this.loadedStrategies['classic']
        }
    }

    initCanvas() {
        const dpr = window.devicePixelRatio || 1
        
        // 1. 计算逻辑尺寸
        const logicalWidth = COLS * BLOCK_SIZE
        const logicalHeight = ROWS * BLOCK_SIZE
        const previewSize = 4 * NEXT_BLOCK_SIZE

        // 2. 设置主画布 (物理尺寸 * dpr)
        this.canvas.width = logicalWidth * dpr
        this.canvas.height = logicalHeight * dpr
        // 3. 缩放坐标系
        this.ctx.scale(dpr, dpr)
        
        // --- 静态层 Canvas (离屏) ---
        this.staticCanvas.width = this.canvas.width
        this.staticCanvas.height = this.canvas.height
        // 静态层不需要 style 尺寸，因为它不直接上屏
        this.staticCtx.scale(dpr, dpr)
        
        // --- 预览画布 (Next) ---
        this.nextCanvas.width = previewSize * dpr
        this.nextCanvas.height = previewSize * dpr
        this.nextCtx.scale(dpr, dpr)
        
        // --- 暂存画布 (Hold) ---
        this.holdCanvas.width = previewSize * dpr
        this.holdCanvas.height = previewSize * dpr
        this.holdCtx.scale(dpr, dpr)
    }

    markDirty() {
        this.isDirty = true
    }
    render(game, particleSystem) {
        const logicalWidth = COLS * BLOCK_SIZE
        const logicalHeight = ROWS * BLOCK_SIZE

        // 1. 仅当静态层脏了才重绘 (炸弹不再导致重绘)
        if (this.isDirty) {
            this.renderStaticLayer(game.board)
            this.isDirty = false
        }

        // 2. 清空主画布
        this.ctx.clearRect(0, 0, logicalWidth, logicalHeight)

        // 3. 绘制静态层到主画布
        // 关键修复：指定目标尺寸为逻辑尺寸，因为 ctx 已经缩放了 dpr 倍
        // 而 staticCanvas 本身已经是 dpr 倍的物理尺寸
        this.ctx.drawImage(this.staticCanvas, 0, 0, logicalWidth, logicalHeight)

        // 3.5 绘制炸弹 (动态闪烁效果，独立于静态层)
        // Optimization: Use cached bomb locations instead of scanning the whole board
        if (this.bombLocations.length > 0) {
            this.bombLocations.forEach(bomb => {
                // Re-verify bomb is still there (safety check)
                if (game.board[bomb.y] && isDynamic(game.board[bomb.y][bomb.x])) {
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
                    if (!this._bombMatrix) this._bombMatrix = [[BLOCK_TYPES.BOMB]];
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
        const hasBomb = (piece) => piece && piece.matrix && piece.matrix.some(row => row.some(val => isDynamic(val)));

        if (game.nextDirty || hasBomb(game.nextPiece)) {
            this.drawNextPiece(game.nextPiece)
        }
        if (game.holdDirty || hasBomb(game.holdPiece)) {
            this.drawHoldPiece(game.holdPiece)
        }
    }
    
    renderStaticLayer(board) {
        // 使用逻辑尺寸清空，因为 staticCtx 已经缩放
        this.staticCtx.clearRect(0, 0, COLS * BLOCK_SIZE, ROWS * BLOCK_SIZE)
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
                if (isDynamic(board[y][x])) {
                    this.bombLocations.push({x, y});
                }
            }
        }
        
        this.drawMatrix(this.staticCtx, board, { x: 0, y: 0 }, BLOCK_SIZE, (val) => !isDynamic(val))
    }

    // 增量绘制：仅将新锁定的方块绘制到静态层，避免全量重绘
    drawStaticPiece(piece) {
        // Update bomb cache incrementally
        piece.matrix.forEach((row, py) => {
            row.forEach((val, px) => {
                if (isDynamic(val)) {
                    this.bombLocations.push({
                        x: piece.x + px,
                        y: piece.y + py
                    });
                }
            });
        });
        
        this.drawMatrix(this.staticCtx, piece.matrix, { x: piece.x, y: piece.y }, BLOCK_SIZE, (val) => !isDynamic(val))
    }

    drawMatrix(ctx, matrix, offset, blockSize = BLOCK_SIZE, filter = null) {
        if (this.currentDrawStrategy) {
            this.currentDrawStrategy(ctx, matrix, offset, blockSize, filter)
        } else {
            drawClassicStyle(ctx, matrix, offset, blockSize, filter)
        }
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
