import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawPapercutLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#fff'
    
    // Papercut: Confetti
    ctx.save()
    ctx.translate(x + BLOCK_SIZE/2, y + BLOCK_SIZE/2)
    
    const pieces = 5
    for(let i=0; i<pieces; i++) {
        const angle = Math.random() * Math.PI * 2
        const dist = (BLOCK_SIZE * 0.7) * (1.5 - alpha)
        const rot = alpha * Math.PI // Spin
        
        ctx.save()
        ctx.translate(Math.cos(angle) * dist, Math.sin(angle) * dist)
        ctx.rotate(rot)
        
        ctx.fillStyle = hexToRgba(color, alpha)
        ctx.fillRect(-3, -3, 6, 6)
        
        ctx.restore()
    }
    
    ctx.restore()
}

export function drawPapercutStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. Drop Shadow (Deep)
                ctx.fillStyle = 'rgba(0,0,0,0.3)'
                ctx.fillRect(px + 4, py + 4, blockSize - 2, blockSize - 2)
                
                // 2. Paper Body
                ctx.fillStyle = color
                ctx.fillRect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                
                // 3. Cutout Pattern (White/Background showing through)
                // Let's make a flower or star cutout
                ctx.fillStyle = 'rgba(255,255,255,0.3)' // Semi-transparent cutout look
                const cx = px + blockSize/2
                const cy = py + blockSize/2
                const r = blockSize * 0.25
                
                ctx.beginPath()
                ctx.arc(cx, cy, r, 0, Math.PI * 2)
                ctx.fill()
                
                // 4. Paper Texture (Noise - simplified)
                // Just a subtle gradient
                const grad = ctx.createLinearGradient(px, py, px + blockSize, py + blockSize)
                grad.addColorStop(0, 'rgba(255,255,255,0.1)')
                grad.addColorStop(1, 'rgba(0,0,0,0.1)')
                ctx.fillStyle = grad
                ctx.fillRect(px + 1, py + 1, blockSize - 2, blockSize - 2)
            }
        })
    })
}
