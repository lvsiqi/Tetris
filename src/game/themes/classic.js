import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawClassicLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Classic Style
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.25})`
    ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE)
    
    const scale = 1 + (1 - alpha) * 0.4
    const offset = (scale - 1) * BLOCK_SIZE / 2
    
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`
    ctx.lineWidth = 2
    ctx.strokeRect(x - offset, y - offset, BLOCK_SIZE * scale, BLOCK_SIZE * scale)
    ctx.globalCompositeOperation = 'source-over'
}

export function drawClassicStyle(ctx, matrix, offset, blockSize, filter) {
    // 批量渲染优化：按颜色分组
    const batches = {}
    const allRects = [] // 统一描边路径数据

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize

                // 1. 收集描边路径 (所有方块统一描边)
                allRects.push({ x: px, y: py, w: blockSize, h: blockSize })

                // 2. 收集填充路径 (按颜色分组)
                let color = getRenderColor(value)

                if (!batches[color]) {
                    batches[color] = []
                }
                batches[color].push({ x: px, y: py, w: blockSize, h: blockSize })
            }
        })
    })

    // 3. 批量绘制填充 (减少 fillStyle 切换和 draw calls)
    for (const [color, rects] of Object.entries(batches)) {
        ctx.fillStyle = color
        ctx.beginPath()
        rects.forEach(r => {
            ctx.rect(r.x, r.y, r.w, r.h)
        })
        ctx.fill()
    }

    // 4. 统一绘制描边 (浮在所有填充之上，效果更清晰)
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
    ctx.beginPath()
    allRects.forEach(r => {
        ctx.rect(r.x, r.y, r.w, r.h)
    })
    ctx.stroke()
}
