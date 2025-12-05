import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'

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
