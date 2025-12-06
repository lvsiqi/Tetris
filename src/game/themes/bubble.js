import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawBubbleLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Bubble Style: 气泡破裂 (波纹)
    // 调整：降低亮度和线条粗细，更柔和
    const t = 1 - alpha
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)' // 降低亮度 0.8 -> 0.4
    ctx.lineWidth = 1.5 * alpha // 变细 2 -> 1.5
    
    // 扩散圆环
    // 调整：减小扩散范围 (1 + t) -> (1 + t * 0.5)
    ctx.beginPath()
    ctx.arc(cx, cy, (BLOCK_SIZE/2) * (1 + t * 0.5), 0, Math.PI * 2)
    ctx.stroke()
    
    // 几个小气泡飞出
    if (t < 0.5) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)' // 降低亮度 0.6 -> 0.3
        ctx.beginPath()
        // 调整：减小飞出距离
        ctx.arc(cx - 3 - t*5, cy - 3 - t*5, 2, 0, Math.PI*2)
        ctx.arc(cx + 3 + t*5, cy - 5 - t*8, 3, 0, Math.PI*2)
        ctx.fill()
    }
    
    ctx.restore()
}

export function drawBubbleStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                const cx = px + blockSize / 2
                const cy = py + blockSize / 2
                const r = blockSize / 2 - 1

                // 气泡本体 (半透明)
                ctx.fillStyle = hexToRgba(color, 0.3)
                ctx.beginPath()
                ctx.arc(cx, cy, r, 0, Math.PI * 2)
                ctx.fill()
                
                // 边缘光晕 (彩虹色模拟薄膜干涉)
                const grad = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r)
                grad.addColorStop(0, 'rgba(255,255,255,0)')
                grad.addColorStop(0.8, hexToRgba(color, 0.6))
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
