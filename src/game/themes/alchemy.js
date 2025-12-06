import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawAlchemyLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#a0f'

    // Alchemy: Simple Bubbles (Rising)
    ctx.save()
    ctx.translate(x + BLOCK_SIZE/2, y + BLOCK_SIZE/2)
    
    // Generate a few rising bubbles
    const bubbleCount = 5
    for(let i=0; i<bubbleCount; i++) {
        // Pseudo-random based on index to keep frame consistency
        const seed = (i * 137) % 10
        
        // Bubbles rise up
        const rise = (1 - alpha) * BLOCK_SIZE * 1.2
        // Slight horizontal wiggle
        const wiggle = Math.sin(rise * 0.3 + seed) * (BLOCK_SIZE * 0.2)
        
        // Size fades out with alpha
        const size = (3 + seed * 0.4) * alpha
        
        // Bubble body
        ctx.fillStyle = hexToRgba(color, alpha * 0.6)
        ctx.beginPath()
        // Spread starting positions
        const startX = (seed - 5) * 3
        const startY = (seed % 5 - 2) * 3
        
        ctx.arc(startX + wiggle, startY - rise, size, 0, Math.PI * 2)
        ctx.fill()
        
        // Small white highlight for "bubble" look
        ctx.fillStyle = hexToRgba('#fff', alpha * 0.8)
        ctx.beginPath()
        ctx.arc(startX + wiggle - size*0.3, startY - rise - size*0.3, size*0.2, 0, Math.PI * 2)
        ctx.fill()
    }
    
    ctx.restore()
}

export function drawAlchemyStyle(ctx, matrix, offset, blockSize, filter) {
    const time = Date.now() * 0.002
    
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. Glass Container (Background)
                ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'
                ctx.fillRect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                
                // Glass Border
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
                ctx.lineWidth = 1
                ctx.strokeRect(px + 1, py + 1, blockSize - 2, blockSize - 2)

                // 2. Liquid Level (Wobbly)
                const liquidHeight = blockSize * 0.8
                const liquidY = py + (blockSize - liquidHeight)
                
                ctx.fillStyle = color
                ctx.beginPath()
                ctx.moveTo(px + 2, liquidY)
                
                // Sine wave surface
                for(let i=0; i<=blockSize-4; i+=2) {
                    const wave = Math.sin(time + (px + i) * 0.1) * 2
                    ctx.lineTo(px + 2 + i, liquidY + wave)
                }
                
                ctx.lineTo(px + blockSize - 2, py + blockSize - 2)
                ctx.lineTo(px + 2, py + blockSize - 2)
                ctx.fill()
                
                // 3. Bubbles inside
                const seed = (x * 31 + y * 17) % 3
                if (seed === 0) {
                    const bubbleY = py + blockSize - 5 - (Math.sin(time * 2 + x) + 1) * 5
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
                    ctx.beginPath()
                    ctx.arc(px + blockSize/2, bubbleY, 2, 0, Math.PI * 2)
                    ctx.fill()
                }
            }
        })
    })
}
