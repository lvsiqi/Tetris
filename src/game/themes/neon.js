import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'

export function drawNeonStyle(ctx, matrix, offset, blockSize, filter) {
    ctx.save()
    // 检测是否为投影 (根据透明度判断)
    const isGhost = ctx.globalAlpha < 0.9

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. 内部填充 (深色半透明，透出背景)
                // 投影时让填充更淡
                ctx.fillStyle = hexToRgba(color, isGhost ? 0.1 : 0.1)
                ctx.fillRect(px + 2, py + 2, blockSize - 4, blockSize - 4)

                // 2. 强力发光边框
                // 投影时大幅降低发光强度
                ctx.shadowBlur = isGhost ? 5 : 10
                ctx.shadowColor = color
                // 关键：投影时降低线条本身的透明度
                ctx.strokeStyle = isGhost ? hexToRgba(color, 0.6) : color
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
