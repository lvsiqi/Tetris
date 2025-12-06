import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawChalkLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Chalk Style: 粉笔灰 (白色粉尘)
    const t = 1 - alpha
    
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
    
    // 随机散落的粉尘点
    for(let i=0; i<5; i++) {
        const px = x + BLOCK_SIZE/2 + (Math.random()-0.5) * BLOCK_SIZE * 1.5 * t
        const py = y + BLOCK_SIZE/2 + (Math.random()-0.5) * BLOCK_SIZE * 1.5 * t
        const size = Math.random() * 2
        
        ctx.fillRect(px, py, size, size)
    }
}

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
