import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'

export function drawInkStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                const cx = px + blockSize / 2
                const cy = py + blockSize / 2
                const r = blockSize / 1.8

                // 1. 墨晕 (径向渐变)
                const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
                grad.addColorStop(0, color)
                grad.addColorStop(0.7, hexToRgba(color, 0.8))
                grad.addColorStop(1, 'rgba(0,0,0,0)') // 边缘羽化
                
                ctx.fillStyle = grad
                ctx.beginPath()
                // 不规则圆形 (模拟墨点)
                ctx.arc(cx, cy, r, 0, Math.PI * 2)
                ctx.fill()
                
                // 2. 随机飞白 (噪点)
                if (Math.random() > 0.7) {
                    ctx.fillStyle = hexToRgba(color, 0.4)
                    ctx.beginPath()
                    ctx.arc(cx + (Math.random()-0.5)*10, cy + (Math.random()-0.5)*10, 2, 0, Math.PI*2)
                    ctx.fill()
                }
            }
        })
    })
}
