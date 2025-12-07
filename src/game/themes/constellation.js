import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawConstellationLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Constellation Style: 星光连线 (闪烁)
    const t = 1 - alpha
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`
    ctx.lineWidth = 1
    
    // 十字星光闪烁
    // 调整：大幅缩短星光长度 0.8 -> 0.4
    const len = BLOCK_SIZE * 0.4 * (1 - t) 
    ctx.beginPath()
    ctx.moveTo(cx - len, cy); ctx.lineTo(cx + len, cy)
    ctx.moveTo(cx, cy - len); ctx.lineTo(cx, cy + len)
    ctx.stroke()
    
    ctx.restore()
}

export function drawConstellationStyle(ctx, matrix, offset, blockSize, filter) {
    // Check if we are drawing a ghost piece
    const isGhost = ctx.globalAlpha < 0.9;

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                ctx.save() // 隔离状态，防止光效污染

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 优化：增强辨识度
                // 1. 背景填充
                // 恢复原始设置，让 globalAlpha 控制
                ctx.fillStyle = hexToRgba(color, 0.25)
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 2. 边框
                // 恢复原始设置
                ctx.strokeStyle = hexToRgba(color, 0.5)
                ctx.lineWidth = 1
                ctx.strokeRect(px, py, blockSize, blockSize)
                
                // 星星 (中心点)
                const cx = px + blockSize/2
                const cy = py + blockSize/2
                
                ctx.fillStyle = '#fff'
                // 仅在 Ghost 模式下移除发光
                if (!isGhost) {
                    ctx.shadowBlur = 4
                    ctx.shadowColor = '#fff'
                } else {
                    ctx.shadowBlur = 0
                }
                
                ctx.beginPath()
                ctx.arc(cx, cy, 2, 0, Math.PI*2)
                ctx.fill()
                
                // 连线 (向四周连接)
                // 恢复原始设置
                ctx.strokeStyle = hexToRgba(color, 0.8)
                ctx.lineWidth = 1.5
                ctx.shadowBlur = 0 // 连线不需要阴影
                
                // 简单的十字连线，模拟星座图
                ctx.beginPath()
                if (y > 0 && matrix[y-1][x]) { ctx.moveTo(cx, cy); ctx.lineTo(cx, py); } // Up
                if (y < matrix.length-1 && matrix[y+1][x]) { ctx.moveTo(cx, cy); ctx.lineTo(cx, py + blockSize); } // Down
                if (x > 0 && matrix[y][x-1]) { ctx.moveTo(cx, cy); ctx.lineTo(px, cy); } // Left
                if (x < row.length-1 && matrix[y][x+1]) { ctx.moveTo(cx, cy); ctx.lineTo(px + blockSize, cy); } // Right
                ctx.stroke()
                
                ctx.restore() // 恢复状态
            }
        })
    })
}
