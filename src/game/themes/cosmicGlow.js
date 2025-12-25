import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

// 宇宙极光色 - 每种方块有主色和辅色，形成极光渐变
const AURORA_COLORS = {
    '#00f0f0': { from: '#00ffff', to: '#ff00ff' }, // I - 青到粉紫
    '#f0f000': { from: '#ffff00', to: '#ff8800' }, // O - 金黄到橙
    '#a000f0': { from: '#ff00ff', to: '#00ffff' }, // T - 粉紫到青
    '#00f000': { from: '#00ff88', to: '#00ffff' }, // S - 翠绿到青
    '#f00000': { from: '#ff0088', to: '#ff8800' }, // Z - 玫红到橙
    '#0000f0': { from: '#0088ff', to: '#00ffcc' }, // J - 蓝到青绿
    '#f0a000': { from: '#ff8800', to: '#ffff00' }, // L - 橙到金黄
}

function getAuroraColors(hex) {
    return AURORA_COLORS[hex] || { from: hex, to: hex }
}

/**
 * 查找连通区域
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
 * 锁定特效 - 整体闪白
 */
export function drawCosmicGlowLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.6})`
    ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE)
    ctx.restore()
}

export function drawCosmicGlowStyle(ctx, matrix, offset, blockSize, filter) {
    const time = Date.now() * 0.001
    const isGhost = ctx.globalAlpha < 0.9

    // 找到所有连通区域
    const regions = findConnectedRegions(matrix, filter)

    regions.forEach(({ cells, color }) => {
        const aurora = getAuroraColors(color)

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

        // ========== 极光渐变填充 ==========
        // 动态角度，让极光有流动感
        const angle = time * 0.5
        const centerX = (minX + maxX) / 2
        const centerY = (minY + maxY) / 2
        const radius = Math.max(maxX - minX, maxY - minY)

        // 渐变方向随时间变化
        const gradX1 = centerX + Math.cos(angle) * radius
        const gradY1 = centerY + Math.sin(angle) * radius
        const gradX2 = centerX - Math.cos(angle) * radius
        const gradY2 = centerY - Math.sin(angle) * radius

        const auroraGrad = ctx.createLinearGradient(gradX1, gradY1, gradX2, gradY2)

        // 极光多色渐变
        auroraGrad.addColorStop(0, aurora.from)
        auroraGrad.addColorStop(0.5, aurora.to)
        auroraGrad.addColorStop(1, aurora.from)

        ctx.fillStyle = auroraGrad
        fillRegion(ctx, cells, offset, blockSize)

        // ========== 轻微立体感（不是镜面，是柔和的明暗）==========
        // 顶部稍亮
        const topGrad = ctx.createLinearGradient(minX, minY, minX, maxY)
        topGrad.addColorStop(0, 'rgba(255, 255, 255, 0.15)')
        topGrad.addColorStop(0.3, 'rgba(255, 255, 255, 0)')
        topGrad.addColorStop(0.7, 'rgba(0, 0, 0, 0)')
        topGrad.addColorStop(1, 'rgba(0, 0, 0, 0.15)')

        ctx.fillStyle = topGrad
        fillRegion(ctx, cells, offset, blockSize)

        // ========== 外轮廓（柔和的亮边）==========
        if (!isGhost) {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
            ctx.lineWidth = 1
            buildRegionPath(ctx, cells, offset, blockSize, matrix)
            ctx.stroke()
        }

        ctx.restore()
    })
}
