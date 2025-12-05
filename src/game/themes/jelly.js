import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'

export function drawJellyStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                
                let color = getRenderColor(value)

                // 1. 绘制圆角底色 (半透明)
                ctx.fillStyle = hexToRgba(color, 0.85)
                ctx.beginPath()
                // 兼容性处理：如果不支持 roundRect，回退到 rect
                if (ctx.roundRect) {
                    ctx.roundRect(px + 1, py + 1, blockSize - 2, blockSize - 2, 6)
                } else {
                    ctx.rect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                }
                ctx.fill()

                // 2. 绘制高光 (模拟Q弹质感)
                const grad = ctx.createLinearGradient(px, py, px, py + blockSize)
                grad.addColorStop(0, 'rgba(255,255,255,0.7)')
                grad.addColorStop(0.4, 'rgba(255,255,255,0)')
                ctx.fillStyle = grad
                ctx.fill()
                
                // 3. 绘制内发光边框
                ctx.strokeStyle = 'rgba(255,255,255,0.5)'
                ctx.lineWidth = 1.5
                ctx.stroke()
            }
        })
    })
}
