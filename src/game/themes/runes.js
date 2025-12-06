import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawRunesLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Runes Style: 魔法激活 (符文闪光上升)
    // 调整：降低整体亮度和线条粗细，减少晃眼感
    const t = 1 - alpha
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    ctx.strokeStyle = effect.color
    ctx.lineWidth = 1.5 // 变细 2 -> 1.5
    ctx.globalAlpha = alpha * 0.5 // 大幅降低不透明度 1.0 -> 0.5
    
    // 符文符号上升
    const lift = t * 10 // 减慢上升幅度 15 -> 10
    
    ctx.beginPath()
    // 简单的魔法阵圆圈
    ctx.arc(cx, cy - lift, BLOCK_SIZE/3, 0, Math.PI*2)
    ctx.stroke()
    
    // 内部符号
    ctx.beginPath()
    ctx.moveTo(cx, cy - lift - BLOCK_SIZE/3)
    ctx.lineTo(cx, cy - lift + BLOCK_SIZE/3)
    ctx.moveTo(cx - BLOCK_SIZE/3, cy - lift)
    ctx.lineTo(cx + BLOCK_SIZE/3, cy - lift)
    ctx.stroke()
    
    ctx.restore()
}

export function drawRunesStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                ctx.save() // 隔离状态
                // 检测是否为投影
                const isGhost = ctx.globalAlpha < 0.9

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 岩石底色
                ctx.fillStyle = '#4a4a4a'
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 岩石纹理 (随机裂纹)
                ctx.strokeStyle = '#333'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(px + Math.random()*blockSize, py)
                ctx.lineTo(px + Math.random()*blockSize, py + blockSize)
                ctx.stroke()
                
                // 发光符文 (简化为几何图形)
                // 投影时移除发光效果
                ctx.shadowBlur = isGhost ? 0 : 5
                ctx.shadowColor = color
                ctx.strokeStyle = color
                ctx.lineWidth = 2
                
                const cx = px + blockSize/2
                const cy = py + blockSize/2
                const r = blockSize/4
                
                ctx.beginPath()
                // 随机画圆、方或三角作为符文
                const type = (x + y) % 3
                if (type === 0) ctx.arc(cx, cy, r, 0, Math.PI*2)
                else if (type === 1) ctx.strokeRect(cx-r, cy-r, r*2, r*2)
                else {
                    ctx.moveTo(cx, cy-r); ctx.lineTo(cx+r, cy+r); ctx.lineTo(cx-r, cy+r); ctx.closePath()
                }
                ctx.stroke()
                
                ctx.restore() // 恢复状态
            }
        })
    })
}
