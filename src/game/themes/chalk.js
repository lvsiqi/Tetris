import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'

export function drawChalkStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 粉笔线条：稍微抖动
                ctx.strokeStyle = color
                ctx.lineWidth = 2
                ctx.lineCap = 'round'
                
                // 模拟手绘边框
                ctx.beginPath()
                const jitter = () => (Math.random() - 0.5) * 2
                ctx.moveTo(px + jitter(), py + jitter())
                ctx.lineTo(px + blockSize + jitter(), py + jitter())
                ctx.lineTo(px + blockSize + jitter(), py + blockSize + jitter())
                ctx.lineTo(px + jitter(), py + blockSize + jitter())
                ctx.closePath()
                ctx.stroke()
                
                // 内部涂抹：斜线填充
                ctx.save()
                ctx.clip()
                ctx.strokeStyle = hexToRgba(color, 0.5)
                ctx.lineWidth = 1
                ctx.beginPath()
                for(let i = -blockSize; i < blockSize * 2; i += 4) {
                    ctx.moveTo(px + i, py)
                    ctx.lineTo(px + i - blockSize, py + blockSize)
                }
                ctx.stroke()
                ctx.restore()
            }
        })
    })
}
