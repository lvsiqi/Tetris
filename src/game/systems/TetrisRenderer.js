import { COLS, ROWS, BLOCK_SIZE, NEXT_BLOCK_SIZE, COLORS, BLOCK_TYPES } from '../config/constants'
import { GHOST_ALPHA, GHOST_HIDE_HEIGHT } from '../config/config'
import { EFFECT_TUNING } from '../config/effectsConfig'
import { THEME_THRESHOLDS } from '../config/gameConfig'
import { isDynamic, getRenderColor } from '../utils/BlockBehavior'
import { drawClassicStyle, drawClassicLock } from '../themes/classic'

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

        this.renderScale = 1
        this.lastDpr = window.devicePixelRatio || 1
        this.initCanvas()
        this.setupAutoResize()
        this.isDirty = true // 标记静态层是否需要重绘
        this.hasBombs = false // 标记是否有炸弹需要动画
        this.currentTheme = 'classic' // 默认主题
        this.bombLocations = [] // Cache for bomb locations to avoid full board scan

        // 抖动/下沉效果
        this.yOffset = 0
        this.yVelocity = 0
        this.springK = EFFECT_TUNING.impulse.springK
        this.friction = EFFECT_TUNING.impulse.friction
        this.maxOffset = EFFECT_TUNING.impulse.maxOffset

        // Optimization: Reusable 3x3 matrix for bomb rendering with context
        this._temp3x3Matrix = [
            [0, 0, 0],
            [0, 0, 0],
            [0, 0, 0]
        ]

        // Optimization: Strategy Pattern for rendering
        this.initThemeStrategies()
        this.setTheme('classic')

        // 智能预加载：记录正在加载中的主题，防止重复请求
        this.loadingThemes = new Set()
    }

    initThemeStrategies() {
        this.loadedStrategies = {
            'classic': {
                draw: drawClassicStyle,
                lock: drawClassicLock
            }
        }
        
        this.themeLoaders = {
            'classic': () => Promise.resolve({ drawClassicStyle, drawClassicLock }),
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
            'go': () => import('../themes/go'),
            'crystal': () => import('../themes/crystal'),
            'lego': () => import('../themes/lego'),
            'hologram': () => import('../themes/hologram'),
            'circuit': () => import('../themes/circuit'),
            'comic': () => import('../themes/comic'),
            'alchemy': () => import('../themes/alchemy'),
            'porcelain': () => import('../themes/porcelain'),
            'stainedglass': () => import('../themes/stainedglass'),
            'chineseChess': () => import('../themes/chineseChess'),
            'cosmicGlow': () => import('../themes/cosmicGlow'),
            'abyss': () => import('../themes/abyss')
        }
    }

    setParticleSystem(particleSystem) {
        this.particleSystem = particleSystem
        // Apply current theme's lock strategy if available
        if (this.loadedStrategies[this.currentTheme] && this.loadedStrategies[this.currentTheme].lock) {
            this.particleSystem.setLockStrategy(this.loadedStrategies[this.currentTheme].lock)
        }
    }

    setTheme(theme) {
        if (this.currentTheme === theme && this.currentDrawStrategy) return

        this.currentTheme = theme

        // 1. 如果已经加载，直接使用
        if (this.loadedStrategies[theme]) {
            this._applyThemeStrategy(theme)
            return
        }

        // 2. 如果未加载且不在加载中，发起加载
        if (this.themeLoaders[theme] && !this.loadingThemes.has(theme)) {
            this._loadTheme(theme, true)
        }

        // 3. 加载期间保持当前策略，或者回退到 classic
        if (!this.currentDrawStrategy) {
            this.currentDrawStrategy = this.loadedStrategies['classic'].draw
        }
    }

    // 应用已加载的主题策略
    _applyThemeStrategy(theme) {
        const strategy = this.loadedStrategies[theme]
        if (!strategy) return

        this.currentDrawStrategy = strategy.draw
        if (this.particleSystem && strategy.lock) {
            this.particleSystem.setLockStrategy(strategy.lock)
        }
        this.markDirty()
        this.forceRedrawNext = true
    }

    // 加载主题（内部方法）
    _loadTheme(theme, applyWhenDone = false) {
        if (this.loadedStrategies[theme] || this.loadingThemes.has(theme)) return

        this.loadingThemes.add(theme)

        this.themeLoaders[theme]().then(module => {
            const themeName = theme.charAt(0).toUpperCase() + theme.slice(1)
            const drawExportName = `draw${themeName}Style`
            const lockExportName = `draw${themeName}Lock`

            const drawStrategy = module[drawExportName]
            const lockStrategy = module[lockExportName]

            if (drawStrategy) {
                this.loadedStrategies[theme] = {
                    draw: drawStrategy,
                    lock: lockStrategy
                }
                // 只有当需要应用且用户仍停留在该主题时才应用
                if (applyWhenDone && this.currentTheme === theme) {
                    this._applyThemeStrategy(theme)
                }
            }
        }).catch(err => {
            console.error(`Failed to load theme: ${theme}`, err)
        }).finally(() => {
            this.loadingThemes.delete(theme)
        })
    }

    // 智能预加载：根据当前分数预加载下一个即将解锁的主题
    preloadByScore(currentScore) {
        // 找到下一个未解锁的主题
        const nextThreshold = THEME_THRESHOLDS.find(t => t.score > currentScore)
        if (!nextThreshold) return

        // 当分数达到阈值的 70% 时开始预加载
        const preloadAt = nextThreshold.score * 0.7
        if (currentScore >= preloadAt) {
            this._preloadTheme(nextThreshold.theme)
        }
    }

    // 预加载主题（使用 requestIdleCallback 在空闲时加载）
    _preloadTheme(theme) {
        if (this.loadedStrategies[theme] || this.loadingThemes.has(theme)) return
        if (!this.themeLoaders[theme]) return

        // 使用 requestIdleCallback 在浏览器空闲时加载，不影响游戏性能
        const idleCallback = window.requestIdleCallback || ((cb) => setTimeout(cb, 1))
        idleCallback(() => {
            this._loadTheme(theme, false)
        })
    }

    // 预加载相邻主题（用于手动切换场景）
    preloadAdjacentThemes(currentTheme) {
        const themeIndex = THEME_THRESHOLDS.findIndex(t => t.theme === currentTheme)
        if (themeIndex === -1) return

        const neighbors = [
            THEME_THRESHOLDS[themeIndex - 1]?.theme,
            THEME_THRESHOLDS[themeIndex + 1]?.theme
        ].filter(Boolean)

        neighbors.forEach(theme => this._preloadTheme(theme))
    }

    initCanvas(scale = this.renderScale) {
        // 渲染缩放：CSS 尺寸可能大于/小于 300x660 的逻辑尺寸，
        // 按实际显示宽度提升/降低像素密度，避免棋盘被拉伸后发虚。
        const ratio = window.devicePixelRatio || 1
        const dpr = Math.min(4, Math.max(0.5, ratio * scale))
        this.renderScale = scale
        this.lastDpr = ratio

        // 1. 计算逻辑尺寸
        // 增加 2 格高度作为“缓冲区”（Vanishing Zone），模拟主流游戏的 22 格高度
        this.bufferRows = 2
        const logicalWidth = COLS * BLOCK_SIZE
        const logicalHeight = (ROWS + this.bufferRows) * BLOCK_SIZE
        const previewSize = 4 * NEXT_BLOCK_SIZE

        // 2. 设置主画布 (物理尺寸 * dpr)
        this.canvas.width = logicalWidth * dpr
        this.canvas.height = logicalHeight * dpr
        // 3. 缩放坐标系
        this.ctx.scale(dpr, dpr)
        
        // --- 静态层 Canvas (离屏) ---
        this.staticCanvas.width = this.canvas.width
        this.staticCanvas.height = this.canvas.height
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

    setupAutoResize() {
        if (typeof ResizeObserver === 'undefined') return
        this._resizeObserver = new ResizeObserver(() => this.syncDisplayScale())
        this._resizeObserver.observe(this.canvas.parentElement || this.canvas)
        this._onWindowResize = () => this.syncDisplayScale()
        window.addEventListener('resize', this._onWindowResize)
    }

    syncDisplayScale() {
        const rect = this.canvas.getBoundingClientRect()
        if (!rect.width) return
        const logicalWidth = COLS * BLOCK_SIZE
        const scale = Math.max(0.4, Math.min(2.5, rect.width / logicalWidth))
        const dpr = window.devicePixelRatio || 1
        if (Math.abs(scale - this.renderScale) < 0.02 && dpr === this.lastDpr) return
        this.initCanvas(scale)
        this.isDirty = true
        this.forceRedrawNext = true
    }

    destroy() {
        this._resizeObserver?.disconnect()
        if (this._onWindowResize) {
            window.removeEventListener('resize', this._onWindowResize)
        }
    }

    markDirty() {
        this.isDirty = true
    }

    /**
     * 应用一个垂直方向的冲量（用于下沉效果）
     * @param {number} amount 冲量大小
     */
    applyImpulse(amount) {
        this.yVelocity += amount
    }

    /**
     * 更新偏移量（弹簧物理）
     */
    updateOffset() {
        if (this.yOffset === 0 && this.yVelocity === 0) return

        const force = -this.springK * this.yOffset
        this.yVelocity += force
        this.yVelocity *= this.friction
        this.yOffset += this.yVelocity

        // 核心修改：允许双向位移（下沉或抬起），但回到原位时必须干脆
        // 如果速度极小且接近原位，直接归零
        if (Math.abs(this.yOffset) < 0.1 && Math.abs(this.yVelocity) < 0.1) {
            this.yOffset = 0
            this.yVelocity = 0
        }

        // 限制最大位移
        if (Math.abs(this.yOffset) > this.maxOffset) {
            this.yOffset = Math.sign(this.yOffset) * this.maxOffset
            this.yVelocity = 0
        }
    }

    render(game, particleSystem) {
        const logicalWidth = COLS * BLOCK_SIZE
        const logicalHeight = (ROWS + this.bufferRows) * BLOCK_SIZE

        // 物理偏移由引擎固定步长调用 updateOffset()，避免 120Hz 下变快

        // 1. 仅当静态层脏了才重绘
        if (this.isDirty) {
            this.renderStaticLayer(game.board)
            this.isDirty = false
        }

        // 2. 清空主画布
        this.ctx.clearRect(0, 0, logicalWidth, logicalHeight)

        // 应用偏移（下沉效果 + 缓冲区偏移）
        this.ctx.save()
        
        // 基础偏移：将游戏区域下移，留出顶部的缓冲区
        this.ctx.translate(0, this.bufferRows * BLOCK_SIZE + this.yOffset)

        // 3. 绘制静态层到主画布
        // 注意：staticCanvas 也是包含缓冲区的，所以从 -bufferRows * BLOCK_SIZE 开始画
        this.ctx.drawImage(this.staticCanvas, 0, -this.bufferRows * BLOCK_SIZE, logicalWidth, logicalHeight)

        // 3.2 绘制缓冲区视觉提示（Vanishing Zone）
        this.drawVanishingZone()

        // 3.5 绘制炸弹
        if (this.bombLocations.length > 0) {
            this.bombLocations.forEach(bomb => {
                // Re-verify bomb is still there (safety check)
                if (game.board[bomb.y] && isDynamic(game.board[bomb.y][bomb.x])) {
                    // Context-aware rendering:
                    // 1. Fill reusable 3x3 matrix with neighbors to support connected textures
                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            const ny = bomb.y + dy
                            const nx = bomb.x + dx
                            // Boundary check: if out of bounds, use 0 (Empty)
                            const val = (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) 
                                ? game.board[ny][nx] 
                                : 0
                            this._temp3x3Matrix[dy + 1][dx + 1] = val
                        }
                    }

                    // 2. Clip to the specific bomb cell to avoid drawing neighbors
                    this.ctx.save()
                    this.ctx.beginPath()
                    this.ctx.rect(
                        bomb.x * BLOCK_SIZE, 
                        bomb.y * BLOCK_SIZE, 
                        BLOCK_SIZE, 
                        BLOCK_SIZE
                    )
                    this.ctx.clip()

                    // 3. Draw the 3x3 matrix centered on the bomb
                    // Offset is (bomb.x - 1, bomb.y - 1) so that the center of 3x3 (1,1) lands on (bomb.x, bomb.y)
                    this.drawMatrix(
                        this.ctx, 
                        this._temp3x3Matrix, 
                        { x: bomb.x - 1, y: bomb.y - 1 }
                    )

                    this.ctx.restore()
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

        this.ctx.restore() // 恢复偏移

        // 6. 绘制预览和暂存 (仅当需要时重绘，或者包含炸弹时需要持续重绘以显示闪烁动画)
        const hasBomb = (piece) => piece && piece.matrix && piece.matrix.some(row => row.some(val => isDynamic(val)));

        if (game.nextDirty || hasBomb(game.nextPiece) || this.forceRedrawNext) {
            this.drawNextPiece(game.nextPiece)
        }
        if (game.holdDirty || hasBomb(game.holdPiece) || this.forceRedrawNext) {
            this.drawHoldPiece(game.holdPiece)
        }
        
        // 重置强制重绘标志
        this.forceRedrawNext = false;
    }
    
    drawVanishingZone() {
        const width = COLS * BLOCK_SIZE
        const height = this.bufferRows * BLOCK_SIZE
        const y = -height

        this.ctx.save()
        // 绘制一个半透明的遮罩或渐变，表示这是缓冲区
        const gradient = this.ctx.createLinearGradient(0, y, 0, 0)
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0.5)')
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
        
        this.ctx.fillStyle = gradient
        this.ctx.fillRect(0, y, width, height)

        // 绘制一条虚线分隔缓冲区和正式区域
        this.ctx.beginPath()
        this.ctx.setLineDash([5, 5])
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'
        this.ctx.moveTo(0, 0)
        this.ctx.lineTo(width, 0)
        this.ctx.stroke()
        this.ctx.restore()
    }

    renderStaticLayer(board) {
        const logicalWidth = COLS * BLOCK_SIZE
        const logicalHeight = (ROWS + this.bufferRows) * BLOCK_SIZE
        
        this.staticCtx.clearRect(0, 0, logicalWidth, logicalHeight)
        this.bombLocations = [] 
        
        // 静态层也需要平移，以便 y=0 对应到正确位置
        this.staticCtx.save()
        this.staticCtx.translate(0, this.bufferRows * BLOCK_SIZE)

        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (isDynamic(board[y][x])) {
                    this.bombLocations.push({x, y});
                }
            }
        }
        
        this.drawMatrix(this.staticCtx, board, { x: 0, y: 0 }, BLOCK_SIZE, (val) => !isDynamic(val))
        this.staticCtx.restore()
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
        
        this.staticCtx.save()
        this.staticCtx.translate(0, this.bufferRows * BLOCK_SIZE)
        this.drawMatrix(this.staticCtx, piece.matrix, { x: piece.x, y: piece.y }, BLOCK_SIZE, (val) => !isDynamic(val))
        this.staticCtx.restore()
    }

    drawMatrix(ctx, matrix, offset, blockSize = BLOCK_SIZE, filter = null) {
        if (this.currentDrawStrategy) {
            this.currentDrawStrategy(ctx, matrix, offset, blockSize, filter)
        } else {
            drawClassicStyle(ctx, matrix, offset, blockSize, filter)
        }
    }

    /**
     * 获取当前主题的绘制策略函数
     * 供外部组件（如 NextQueue）使用，以保持主题一致性
     * @returns {Function} 当前主题的绘制函数
     */
    getDrawStrategy() {
        return this.currentDrawStrategy || drawClassicStyle
    }

    drawGhostPiece(game) {
        // 如果配置为 0，或者游戏已结束，则隐藏投影
        if (GHOST_HIDE_HEIGHT === 0 || game.state === 'GAMEOVER') return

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
        
        // 计算实际占据的边界以实现精确居中
        let minX = matrix[0].length, maxX = -1, minY = matrix.length, maxY = -1
        let hasBlocks = false
        
        matrix.forEach((row, y) => {
            row.forEach((val, x) => {
                if (val !== 0) {
                    minX = Math.min(minX, x)
                    maxX = Math.max(maxX, x)
                    minY = Math.min(minY, y)
                    maxY = Math.max(maxY, y)
                    hasBlocks = true
                }
            })
        })

        if (!hasBlocks) return

        const pieceWidth = maxX - minX + 1
        const pieceHeight = maxY - minY + 1
        
        // 预览画布逻辑尺寸固定为 4 * NEXT_BLOCK_SIZE = 100
        const previewSize = 4 * NEXT_BLOCK_SIZE
        
        const offsetX = (previewSize / blockSize - pieceWidth) / 2 - minX
        const offsetY = (previewSize / blockSize - pieceHeight) / 2 - minY
        
        this.drawMatrix(ctx, matrix, { x: offsetX, y: offsetY }, blockSize)
    }
}
