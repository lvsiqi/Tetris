import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawBambooLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    
    // Bamboo: Leaves falling
    ctx.save()
    ctx.translate(x + BLOCK_SIZE/2, y + BLOCK_SIZE/2)
    
    const leaves = 3
    for(let i=0; i<leaves; i++) {
        const angle = (i / leaves) * Math.PI * 2 + alpha // Rotate as they fall
        const dist = (BLOCK_SIZE * 0.5) * (1.5 - alpha)
        
        ctx.save()
        ctx.rotate(angle)
        ctx.translate(dist, 0)
        
        // Draw leaf
        ctx.fillStyle = `rgba(100, 200, 100, ${alpha})`
        ctx.beginPath()
        ctx.ellipse(0, 0, 6, 2, 0, 0, Math.PI * 2)
        ctx.fill()
        
        ctx.restore()
    }
    
    // Wood knock sound visual (ripple)
    ctx.strokeStyle = `rgba(200, 180, 140, ${alpha})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, (BLOCK_SIZE * 0.6) * (2 - alpha), 0, Math.PI * 2)
    ctx.stroke()
    
    ctx.restore()
}

export function drawBambooStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value) // We might ignore this or tint it

                // 1. Base Material (Bone/Bamboo color)
                // Tint the base beige with the block color slightly
                ctx.fillStyle = '#e8e0c8' 
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 2. Vertical Grain
                ctx.fillStyle = 'rgba(0,0,0,0.05)'
                for(let i=4; i<blockSize; i+=4) {
                    ctx.fillRect(px + i, py, 1, blockSize)
                }
                
                // 3. Carved Character/Symbol area (The "Color" part)
                ctx.fillStyle = color
                ctx.beginPath()
                // Draw a simple geometric shape or circle in the middle representing the "paint" on the tile
                ctx.arc(px + blockSize/2, py + blockSize/2, blockSize * 0.3, 0, Math.PI * 2)
                ctx.fill()
                
                // 4. Bevel/Highlight
                ctx.fillStyle = 'rgba(255,255,255,0.6)'
                ctx.fillRect(px, py, blockSize, 2)
                ctx.fillRect(px, py, 2, blockSize)
                
                ctx.fillStyle = 'rgba(0,0,0,0.2)'
                ctx.fillRect(px, py + blockSize - 2, blockSize, 2)
                ctx.fillRect(px + blockSize - 2, py, 2, blockSize)
                
                // Rounded feel
                ctx.strokeStyle = '#d0c0a0'
                ctx.strokeRect(px, py, blockSize, blockSize)
            }
        })
    })
}
