import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawNeonLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Neon Style: 爆闪 + 残影
    ctx.save()
    ctx.globalCompositeOperation = 'lighter' // 叠加发光
    
    // 爆闪：亮度随时间快速衰减
    const flashAlpha = alpha * alpha // 指数衰减，开始亮，后面暗得快
    
    ctx.shadowBlur = 20 * flashAlpha
    ctx.shadowColor = effect.color
    ctx.strokeStyle = `rgba(255, 255, 255, ${flashAlpha})` // 核心白光
    ctx.lineWidth = 3
    
    // 稍微放大一点产生冲击感
    const scale = 1 + (1 - alpha) * 0.2
    const offset = (scale - 1) * BLOCK_SIZE / 2
    
    ctx.strokeRect(x - offset, y - offset, BLOCK_SIZE * scale, BLOCK_SIZE * scale)
    
    ctx.restore()
}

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
                // 保持一致的填充度，让 globalAlpha 控制最终透明度
                ctx.fillStyle = hexToRgba(color, 0.1)
                ctx.fillRect(px + 2, py + 2, blockSize - 4, blockSize - 4)

                // 2. 强力发光边框
                // 投影时移除发光，避免过度叠加
                ctx.shadowBlur = isGhost ? 0 : 10
                ctx.shadowColor = color
                
                // 恢复线条颜色，让 globalAlpha 控制透明度
                ctx.strokeStyle = color
                ctx.lineWidth = 2
                ctx.strokeRect(px + 2, py + 2, blockSize - 4, blockSize - 4)
                
                // 3. 核心高亮 (增加层次)
                ctx.shadowBlur = 0
                // 投影时也可以保留高亮，但因为 globalAlpha 的存在，它会自动变暗
                // 为了保持 Neon 的通透感，我们保留它
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
                ctx.fillRect(px + 8, py + 8, blockSize - 16, blockSize - 16)
            }
        })
    })
    ctx.restore()
}
