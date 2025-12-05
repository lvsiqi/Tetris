import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'

export function drawOrigamiStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 极简折纸：对角线分割
                
                // 左上三角形 (亮色)
                ctx.fillStyle = color
                ctx.beginPath()
                ctx.moveTo(px, py)
                ctx.lineTo(px + blockSize, py)
                ctx.lineTo(px, py + blockSize)
                ctx.fill()

                // 右下三角形 (暗色 - 模拟折叠阴影)
                ctx.fillStyle = hexToRgba(color, 0.6) // 变暗
                ctx.beginPath()
                ctx.moveTo(px + blockSize, py)
                ctx.lineTo(px + blockSize, py + blockSize)
                ctx.lineTo(px, py + blockSize)
                ctx.fill()
                
                // 细微的折痕线
                ctx.strokeStyle = 'rgba(0,0,0,0.1)'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(px + blockSize, py)
                ctx.lineTo(px, py + blockSize)
                ctx.stroke()
            }
        })
    })
}
