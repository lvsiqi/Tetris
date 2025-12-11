/**
 * 俄罗斯方块渲染器 - 微信小游戏适配版
 * 主要修改：
 * 1. document.createElement('canvas') → createOffscreenCanvas
 * 2. window.devicePixelRatio → getDevicePixelRatio
 * 3. window.requestIdleCallback → requestIdleCallback (适配层)
 */

import { COLS, ROWS, BLOCK_SIZE, NEXT_BLOCK_SIZE, COLORS, BLOCK_TYPES } from '../config/constants'
import { GHOST_ALPHA, GHOST_HIDE_HEIGHT } from '../config/config'
import { THEME_THRESHOLDS } from '../config/gameConfig'
import { isDynamic, getRenderColor } from '../utils/BlockBehavior'
import { drawClassicStyle, drawClassicLock } from '../themes/classic'
import { drawJellyStyle, drawJellyLock } from '../themes/jelly'
import { drawNeonStyle, drawNeonLock } from '../themes/neon'
import { drawOrigamiStyle, drawOrigamiLock } from '../themes/origami'
import { drawPixelStyle, drawPixelLock } from '../themes/pixel'
import { drawBlueprintStyle, drawBlueprintLock } from '../themes/blueprint'
import { drawBubbleStyle, drawBubbleLock } from '../themes/bubble'
import { drawSteampunkStyle, drawSteampunkLock } from '../themes/steampunk'
import { drawRunesStyle, drawRunesLock } from '../themes/runes'
import { drawChalkStyle, drawChalkLock } from '../themes/chalk'
import { drawAsciiStyle, drawAsciiLock } from '../themes/ascii'
import { drawConstellationStyle, drawConstellationLock } from '../themes/constellation'
import { drawUniverseStyle, drawUniverseLock } from '../themes/universe'
import { drawGlitchStyle, drawGlitchLock } from '../themes/glitch'
import { drawGoStyle, drawGoLock } from '../themes/go'
import { drawCrystalStyle, drawCrystalLock } from '../themes/crystal'
import { drawLegoStyle, drawLegoLock } from '../themes/lego'
import { drawHologramStyle, drawHologramLock } from '../themes/hologram'
import { drawCircuitStyle, drawCircuitLock } from '../themes/circuit'
import { drawComicStyle, drawComicLock } from '../themes/comic'
import { drawAlchemyStyle, drawAlchemyLock } from '../themes/alchemy'
import { drawPorcelainStyle, drawPorcelainLock } from '../themes/porcelain'
import { drawStainedglassStyle, drawStainedglassLock } from '../themes/stainedglass'
import { drawChineseChessStyle, drawChineseChessLock } from '../themes/chineseChess'
// 引入适配层
import { createOffscreenCanvas } from '../../adapters/canvas'
import { getDevicePixelRatio, requestIdleCallback } from '../../adapters/device'

export class TetrisRenderer {
    constructor(canvas, nextCanvas, holdCanvas) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.nextCanvas = nextCanvas
        this.nextCtx = nextCanvas.getContext('2d')
        this.holdCanvas = holdCanvas
        this.holdCtx = holdCanvas.getContext('2d')

        // 静态层 Canvas (离屏缓存) - 使用适配层创建
        const dpr = getDevicePixelRatio()
        const logicalWidth = COLS * BLOCK_SIZE
        const logicalHeight = ROWS * BLOCK_SIZE
        this.staticCanvas = createOffscreenCanvas(logicalWidth * dpr, logicalHeight * dpr)
        this.staticCtx = this.staticCanvas.getContext('2d')

        this.initCanvas()
        this.isDirty = true
        this.hasBombs = false
        this.currentTheme = 'classic'
        this.bombLocations = []

        this._temp3x3Matrix = [
            [0, 0, 0],
            [0, 0, 0],
            [0, 0, 0]
        ]

        this.initThemeStrategies()
        this.setTheme('classic')

        this.loadingThemes = new Set()
    }

    initThemeStrategies() {
        this.loadedStrategies = {
            'classic': { draw: drawClassicStyle, lock: drawClassicLock },
            'jelly': { draw: drawJellyStyle, lock: drawJellyLock },
            'neon': { draw: drawNeonStyle, lock: drawNeonLock },
            'origami': { draw: drawOrigamiStyle, lock: drawOrigamiLock },
            'pixel': { draw: drawPixelStyle, lock: drawPixelLock },
            'blueprint': { draw: drawBlueprintStyle, lock: drawBlueprintLock },
            'bubble': { draw: drawBubbleStyle, lock: drawBubbleLock },
            'steampunk': { draw: drawSteampunkStyle, lock: drawSteampunkLock },
            'runes': { draw: drawRunesStyle, lock: drawRunesLock },
            'chalk': { draw: drawChalkStyle, lock: drawChalkLock },
            'ascii': { draw: drawAsciiStyle, lock: drawAsciiLock },
            'constellation': { draw: drawConstellationStyle, lock: drawConstellationLock },
            'universe': { draw: drawUniverseStyle, lock: drawUniverseLock },
            'glitch': { draw: drawGlitchStyle, lock: drawGlitchLock },
            'go': { draw: drawGoStyle, lock: drawGoLock },
            'crystal': { draw: drawCrystalStyle, lock: drawCrystalLock },
            'lego': { draw: drawLegoStyle, lock: drawLegoLock },
            'hologram': { draw: drawHologramStyle, lock: drawHologramLock },
            'circuit': { draw: drawCircuitStyle, lock: drawCircuitLock },
            'comic': { draw: drawComicStyle, lock: drawComicLock },
            'alchemy': { draw: drawAlchemyStyle, lock: drawAlchemyLock },
            'porcelain': { draw: drawPorcelainStyle, lock: drawPorcelainLock },
            'stainedglass': { draw: drawStainedglassStyle, lock: drawStainedglassLock },
            'chineseChess': { draw: drawChineseChessStyle, lock: drawChineseChessLock }
        }

        this.themeLoaders = {}
    }

    setParticleSystem(particleSystem) {
        this.particleSystem = particleSystem
        if (this.loadedStrategies[this.currentTheme] && this.loadedStrategies[this.currentTheme].lock) {
            this.particleSystem.setLockStrategy(this.loadedStrategies[this.currentTheme].lock)
        }
    }

    setTheme(theme) {
        if (this.currentTheme === theme && this.currentDrawStrategy) return

        this.currentTheme = theme

        if (this.loadedStrategies[theme]) {
            this._applyThemeStrategy(theme)
            return
        }

        if (this.themeLoaders[theme] && !this.loadingThemes.has(theme)) {
            this._loadTheme(theme, true)
        }

        if (!this.currentDrawStrategy) {
            this.currentDrawStrategy = this.loadedStrategies['classic'].draw
        }
    }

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

    preloadByScore(currentScore) {
        const nextThreshold = THEME_THRESHOLDS.find(t => t.score > currentScore)
        if (!nextThreshold) return

        const preloadAt = nextThreshold.score * 0.7
        if (currentScore >= preloadAt) {
            this._preloadTheme(nextThreshold.theme)
        }
    }

    _preloadTheme(theme) {
        if (this.loadedStrategies[theme] || this.loadingThemes.has(theme)) return
        if (!this.themeLoaders[theme]) return

        // 使用适配层的 requestIdleCallback
        requestIdleCallback(() => {
            this._loadTheme(theme, false)
        })
    }

    preloadAdjacentThemes(currentTheme) {
        const themeIndex = THEME_THRESHOLDS.findIndex(t => t.theme === currentTheme)
        if (themeIndex === -1) return

        const neighbors = [
            THEME_THRESHOLDS[themeIndex - 1]?.theme,
            THEME_THRESHOLDS[themeIndex + 1]?.theme
        ].filter(Boolean)

        neighbors.forEach(theme => this._preloadTheme(theme))
    }

    initCanvas() {
        // 使用适配层获取设备像素比
        const dpr = getDevicePixelRatio()

        // 注意：Canvas 尺寸已在 game.js 中设置为物理像素尺寸
        // 这里只需要对 context 进行缩放，使绘制时使用逻辑坐标

        // 主画布 context 缩放
        this.ctx.scale(dpr, dpr)

        // 静态层 Canvas context 缩放
        this.staticCtx.scale(dpr, dpr)

        // 预览画布 context 缩放
        this.nextCtx.scale(dpr, dpr)

        // 暂存画布 context 缩放
        this.holdCtx.scale(dpr, dpr)
    }

    markDirty() {
        this.isDirty = true
    }

    render(game, particleSystem) {
        const logicalWidth = COLS * BLOCK_SIZE
        const logicalHeight = ROWS * BLOCK_SIZE

        if (this.isDirty) {
            this.renderStaticLayer(game.board)
            this.isDirty = false
        }

        this.ctx.clearRect(0, 0, logicalWidth, logicalHeight)
        this.ctx.drawImage(this.staticCanvas, 0, 0, logicalWidth, logicalHeight)

        if (this.bombLocations.length > 0) {
            this.bombLocations.forEach(bomb => {
                if (game.board[bomb.y] && isDynamic(game.board[bomb.y][bomb.x])) {
                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            const ny = bomb.y + dy
                            const nx = bomb.x + dx
                            const val = (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS)
                                ? game.board[ny][nx]
                                : 0
                            this._temp3x3Matrix[dy + 1][dx + 1] = val
                        }
                    }

                    this.ctx.save()
                    this.ctx.beginPath()
                    this.ctx.rect(
                        bomb.x * BLOCK_SIZE,
                        bomb.y * BLOCK_SIZE,
                        BLOCK_SIZE,
                        BLOCK_SIZE
                    )
                    this.ctx.clip()

                    this.drawMatrix(
                        this.ctx,
                        this._temp3x3Matrix,
                        { x: bomb.x - 1, y: bomb.y - 1 }
                    )

                    this.ctx.restore()
                }
            })
        }

        if (game.currentPiece) {
            this.drawGhostPiece(game)
            this.drawMatrix(this.ctx, game.currentPiece.matrix, {
                x: game.currentPiece.x,
                y: game.currentPiece.y
            })
        }

        if (particleSystem) {
            particleSystem.draw(this.ctx)
        }

        const hasBomb = (piece) => piece && piece.matrix && piece.matrix.some(row => row.some(val => isDynamic(val)))

        if (game.nextDirty || hasBomb(game.nextPiece) || this.forceRedrawNext) {
            this.drawNextPiece(game.nextPiece)
        }
        if (game.holdDirty || hasBomb(game.holdPiece) || this.forceRedrawNext) {
            this.drawHoldPiece(game.holdPiece)
        }

        this.forceRedrawNext = false
    }

    renderStaticLayer(board) {
        this.staticCtx.clearRect(0, 0, COLS * BLOCK_SIZE, ROWS * BLOCK_SIZE)
        this.bombLocations = []

        for (let y = 0; y < ROWS; y++) {
            for (let x = 0; x < COLS; x++) {
                if (isDynamic(board[y][x])) {
                    this.bombLocations.push({ x, y })
                }
            }
        }

        this.drawMatrix(this.staticCtx, board, { x: 0, y: 0 }, BLOCK_SIZE, (val) => !isDynamic(val))
    }

    drawStaticPiece(piece) {
        piece.matrix.forEach((row, py) => {
            row.forEach((val, px) => {
                if (isDynamic(val)) {
                    this.bombLocations.push({
                        x: piece.x + px,
                        y: piece.y + py
                    })
                }
            })
        })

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
        if (GHOST_HIDE_HEIGHT === 0) return
        if (game.ghostY === undefined) return

        let stackHeight = 0
        for (let y = 0; y < ROWS; y++) {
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
        const previewSize = 4 * NEXT_BLOCK_SIZE
        this.nextCtx.clearRect(0, 0, previewSize, previewSize)
        if (!piece) return
        this.drawPreviewMatrix(this.nextCtx, piece.matrix)
    }

    drawHoldPiece(piece) {
        const previewSize = 4 * NEXT_BLOCK_SIZE
        this.holdCtx.clearRect(0, 0, previewSize, previewSize)
        if (!piece) return
        this.drawPreviewMatrix(this.holdCtx, piece.matrix)
    }

    drawPreviewMatrix(ctx, matrix) {
        const blockSize = NEXT_BLOCK_SIZE
        const offsetX = (4 - matrix[0].length) / 2
        const offsetY = (4 - matrix.length) / 2

        this.drawMatrix(ctx, matrix, { x: offsetX, y: offsetY }, blockSize)
    }
}
