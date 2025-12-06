import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawInkLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Ink Style: 墨汁溅射 (扩散圆)
    const t = 1 - alpha
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    
    // 核心墨点
    const r = (BLOCK_SIZE / 2) * (1 + t * 0.5)
    ctx.fillStyle = hexToRgba(effect.color, alpha)
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
    
    // 周围溅射的小墨点
    if (t < 0.5) { // 仅在前半段显示溅射
        for(let i=0; i<4; i++) {
            const angle = Math.random() * Math.PI * 2
            const dist = (BLOCK_SIZE/1.5) + t * 20
            const sr = Math.random() * 3
            
            ctx.fillStyle = hexToRgba(effect.color, alpha * 0.8)
            ctx.beginPath()
            ctx.arc(cx + Math.cos(angle)*dist, cy + Math.sin(angle)*dist, sr, 0, Math.PI*2)
            ctx.fill()
        }
    }
    
    ctx.restore()
}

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
