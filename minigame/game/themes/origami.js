import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawOrigamiLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Origami Style: 盖章式放大 (Stamp)
    const t = 1 - alpha
    // 瞬间放大然后迅速恢复
    const scale = 1 + Math.sin(t * Math.PI) * 0.15
    
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(scale, scale)
    
    // 绘制折纸样式覆盖
    ctx.fillStyle = hexToRgba(effect.color, alpha)
    
    // 左上
    ctx.beginPath()
    ctx.moveTo(-BLOCK_SIZE/2, -BLOCK_SIZE/2)
    ctx.lineTo(BLOCK_SIZE/2, -BLOCK_SIZE/2)
    ctx.lineTo(-BLOCK_SIZE/2, BLOCK_SIZE/2)
    ctx.fill()
    
    // 右下 (深色)
    ctx.fillStyle = hexToRgba(effect.color, alpha * 0.6)
    ctx.beginPath()
    ctx.moveTo(BLOCK_SIZE/2, -BLOCK_SIZE/2)
    ctx.lineTo(BLOCK_SIZE/2, BLOCK_SIZE/2)
    ctx.lineTo(-BLOCK_SIZE/2, BLOCK_SIZE/2)
    ctx.fill()
    
    ctx.restore()
}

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
