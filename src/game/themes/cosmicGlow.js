import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

// 宇宙霓虹色调映射 - 更亮更绚烂的颜色
const COSMIC_COLORS = {
    '#00f0f0': '#00ffff', // I - 青色极光
    '#f0f000': '#fff200', // O - 亮金色
    '#a000f0': '#df00ff', // T - 亮紫色
    '#00f000': '#00ff66', // S - 翠绿极光
    '#f00000': '#ff1a75', // Z - 亮粉红
    '#0000f0': '#1a8cff', // J - 亮蓝色
    '#f0a000': '#ff8800', // L - 亮橙色
}

function getCosmicColor(hex) {
    return COSMIC_COLORS[hex] || hex
}

/**
 * 查找连通区域 - 将相同颜色的相邻方块识别为一个整体
 */
function findConnectedRegions(matrix, filter) {
    const rows = matrix.length
    const cols = matrix[0].length
    const visited = Array(rows).fill(null).map(() => Array(cols).fill(false))
    const regions = []

    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            if (matrix[y][x] !== 0 && !visited[y][x]) {
                if (filter && !filter(matrix[y][x])) {
                    visited[y][x] = true
                    continue
                }

                const region = []
                const value = matrix[y][x]
                const color = getRenderColor(value)
                const stack = [{ x, y }]

                while (stack.length > 0) {
                    const { x: cx, y: cy } = stack.pop()

                    if (cx < 0 || cx >= cols || cy < 0 || cy >= rows) continue
                    if (visited[cy][cx]) continue
                    if (matrix[cy][cx] === 0) continue

                    const cellColor = getRenderColor(matrix[cy][cx])
                    if (cellColor !== color) continue
                    if (filter && !filter(matrix[cy][cx])) continue

                    visited[cy][cx] = true
                    region.push({ x: cx, y: cy })

                    stack.push({ x: cx + 1, y: cy })
                    stack.push({ x: cx - 1, y: cy })
                    stack.push({ x: cx, y: cy + 1 })
                    stack.push({ x: cx, y: cy - 1 })
                }

                if (region.length > 0) {
                    regions.push({ cells: region, color })
                }
            }
        }
    }

    return regions
}

/**
 * 构建连通区域的外轮廓路径
 */
function buildRegionPath(ctx, cells, offset, blockSize, matrix) {
    const rows = matrix.length
    const cols = matrix[0].length
    const regionColor = cells.length > 0 ? getRenderColor(matrix[cells[0].y][cells[0].x]) : null

    ctx.beginPath()

    cells.forEach(({ x, y }) => {
        const px = (x + offset.x) * blockSize
        const py = (y + offset.y) * blockSize

        const hasTop = y > 0 && matrix[y - 1][x] !== 0 && getRenderColor(matrix[y - 1][x]) === regionColor
        const hasBottom = y < rows - 1 && matrix[y + 1][x] !== 0 && getRenderColor(matrix[y + 1][x]) === regionColor
        const hasLeft = x > 0 && matrix[y][x - 1] !== 0 && getRenderColor(matrix[y][x - 1]) === regionColor
        const hasRight = x < cols - 1 && matrix[y][x + 1] !== 0 && getRenderColor(matrix[y][x + 1]) === regionColor

        if (!hasTop) {
            ctx.moveTo(px, py)
            ctx.lineTo(px + blockSize, py)
        }
        if (!hasBottom) {
            ctx.moveTo(px, py + blockSize)
            ctx.lineTo(px + blockSize, py + blockSize)
        }
        if (!hasLeft) {
            ctx.moveTo(px, py)
            ctx.lineTo(px, py + blockSize)
        }
        if (!hasRight) {
            ctx.moveTo(px + blockSize, py)
            ctx.lineTo(px + blockSize, py + blockSize)
        }
    })
}

/**
 * 绘制整个连通区域的填充
 */
function fillRegion(ctx, cells, offset, blockSize) {
    ctx.beginPath()
    cells.forEach(({ x, y }) => {
        const px = (x + offset.x) * blockSize
        const py = (y + offset.y) * blockSize
        ctx.rect(px, py, blockSize, blockSize)
    })
    ctx.fill()
}

/**
 * 锁定特效 - 整个方块整体闪一下
 */
export function drawCosmicGlowLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'

    // 整体白色闪光覆盖
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.7})`
    ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE)

    ctx.restore()
}

export function drawCosmicGlowStyle(ctx, matrix, offset, blockSize, filter) {
    const isGhost = ctx.globalAlpha < 0.9

    // 1. 找到所有连通区域
    const regions = findConnectedRegions(matrix, filter)

    // 2. 逐区域绘制
    regions.forEach(({ cells, color }) => {
        const cosmicColor = getCosmicColor(color)

        // 计算区域的包围盒
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
        cells.forEach(({ x, y }) => {
            const px = (x + offset.x) * blockSize
            const py = (y + offset.y) * blockSize
            minX = Math.min(minX, px)
            minY = Math.min(minY, py)
            maxX = Math.max(maxX, px + blockSize)
            maxY = Math.max(maxY, py + blockSize)
        })

        ctx.save()

        // ========== 1. 主体填充（整体渐变，更亮）==========
        const bodyGrad = ctx.createLinearGradient(minX, minY, maxX, maxY)
        bodyGrad.addColorStop(0, cosmicColor) // 完全不透明，更亮
        bodyGrad.addColorStop(0.5, hexToRgba(cosmicColor, 0.92))
        bodyGrad.addColorStop(1, hexToRgba(cosmicColor, 0.85))

        ctx.fillStyle = bodyGrad
        fillRegion(ctx, cells, offset, blockSize)

        // ========== 2. 顶部高光带（增强立体感）==========
        const highlightGrad = ctx.createLinearGradient(minX, minY, minX, minY + (maxY - minY) * 0.35)
        highlightGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)')
        highlightGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.15)')
        highlightGrad.addColorStop(1, 'rgba(255, 255, 255, 0)')

        ctx.fillStyle = highlightGrad
        fillRegion(ctx, cells, offset, blockSize)

        // ========== 3. 底部阴影（增强立体感）==========
        const shadowGrad = ctx.createLinearGradient(minX, maxY - (maxY - minY) * 0.3, minX, maxY)
        shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0)')
        shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0.2)')

        ctx.fillStyle = shadowGrad
        fillRegion(ctx, cells, offset, blockSize)

        // ========== 4. 外轮廓描边（只描外边缘，亮色边框）==========
        if (!isGhost) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'
            ctx.lineWidth = 1.5
            buildRegionPath(ctx, cells, offset, blockSize, matrix)
            ctx.stroke()
        }

        ctx.restore()
    })
}
