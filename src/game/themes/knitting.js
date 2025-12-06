import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawKnittingLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#fff'
    
    // Knitting: Fluff/Lint flying
    ctx.save()
    ctx.translate(x + BLOCK_SIZE/2, y + BLOCK_SIZE/2)
    
    const particles = 6
    for(let i=0; i<particles; i++) {
        const angle = Math.random() * Math.PI * 2
        const dist = (BLOCK_SIZE * 0.6) * (1.5 - alpha)
        
        ctx.fillStyle = hexToRgba(color, alpha * 0.8)
        ctx.beginPath()
        ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, 2, 0, Math.PI * 2)
        ctx.fill()
    }
    
    // Soft puff
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, BLOCK_SIZE * 0.8)
    grad.addColorStop(0, hexToRgba(color, alpha * 0.5))
    grad.addColorStop(1, hexToRgba(color, 0))
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(0, 0, BLOCK_SIZE * 0.8, 0, Math.PI * 2)
    ctx.fill()
    
    ctx.restore()
}

export function drawKnittingStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. Base Color
                ctx.fillStyle = color
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 2. Knit Texture (V-shape)
                ctx.strokeStyle = 'rgba(0,0,0,0.2)'
                ctx.lineWidth = 2
                ctx.lineCap = 'round'
                
                const stitchSize = blockSize / 3
                for(let sy = 0; sy < blockSize; sy += stitchSize) {
                    for(let sx = 0; sx < blockSize; sx += stitchSize) {
                        ctx.beginPath()
                        // V shape
                        ctx.moveTo(px + sx, py + sy)
                        ctx.lineTo(px + sx + stitchSize/2, py + sy + stitchSize)
                        ctx.lineTo(px + sx + stitchSize, py + sy)
                        ctx.stroke()
                    }
                }
                
                // 3. Fuzzy Border
                ctx.strokeStyle = hexToRgba(color, 0.5)
                ctx.lineWidth = 1
                ctx.setLineDash([2, 2])
                ctx.strokeRect(px, py, blockSize, blockSize)
                ctx.setLineDash([])
            }
        })
    })
}
