import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawCircuitLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#0f0'

    // Circuit: 电流脉冲
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    
    // 从中心向四周发射电流
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    const maxDist = BLOCK_SIZE * 0.8
    const currentDist = (1 - alpha) * maxDist
    
    ctx.strokeStyle = hexToRgba(color, alpha)
    ctx.lineWidth = 2
    
    // 十字电流
    ctx.beginPath()
    ctx.moveTo(cx - currentDist, cy); ctx.lineTo(cx + currentDist, cy)
    ctx.moveTo(cx, cy - currentDist); ctx.lineTo(cx, cy + currentDist)
    ctx.stroke()
    
    // 节点闪光
    if (alpha > 0.5) {
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(cx, cy, 3, 0, Math.PI * 2)
        ctx.fill()
    }
    
    ctx.restore()
}

export function drawCircuitStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. PCB Background (Brighter Green/Black)
                ctx.fillStyle = '#1a3a1a' // Was #0a1a0a
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // Border
                ctx.strokeStyle = '#2a4a2a' // Was #1a2a1a
                ctx.lineWidth = 1
                ctx.strokeRect(px, py, blockSize, blockSize)

                // 2. Traces (using block color)
                ctx.strokeStyle = color
                ctx.fillStyle = color
                ctx.lineWidth = 2
                
                // Pseudo-random pattern based on position
                const seed = (x * 123 + y * 456) % 4
                const cx = px + blockSize / 2
                const cy = py + blockSize / 2
                const r = 3

                ctx.beginPath()
                if (seed === 0) {
                    // L-shape: Top to Right
                    ctx.moveTo(cx, py); ctx.lineTo(cx, cy); ctx.lineTo(px + blockSize, cy)
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                } else if (seed === 1) {
                    // Straight: Left to Right
                    ctx.moveTo(px, cy); ctx.lineTo(px + blockSize, cy)
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                } else if (seed === 2) {
                    // T-shape: Left, Right, Down
                    ctx.moveTo(px, cy); ctx.lineTo(px + blockSize, cy)
                    ctx.moveTo(cx, cy); ctx.lineTo(cx, py + blockSize)
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                } else {
                    // Cross
                    ctx.moveTo(px, cy); ctx.lineTo(px + blockSize, cy)
                    ctx.moveTo(cx, py); ctx.lineTo(cx, py + blockSize)
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                }
                ctx.stroke()
                ctx.fill()
                
                // Glow
                ctx.shadowBlur = 5
                ctx.shadowColor = color
                ctx.stroke()
                ctx.shadowBlur = 0
            }
        })
    })
}
