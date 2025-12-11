import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawBiomechLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#0f0'
    
    // Biomech: Slime splash / Mechanical spark
    ctx.save()
    ctx.translate(x + BLOCK_SIZE/2, y + BLOCK_SIZE/2)
    
    // Green slime
    ctx.fillStyle = hexToRgba('#0f0', alpha)
    for(let i=0; i<4; i++) {
        const angle = (i / 4) * Math.PI * 2
        const dist = (BLOCK_SIZE * 0.5) * (2 - alpha)
        
        ctx.beginPath()
        ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, 3 + 2 * alpha, 0, Math.PI * 2)
        ctx.fill()
        
        // Trail
        ctx.beginPath()
        ctx.moveTo(0,0)
        ctx.lineTo(Math.cos(angle) * dist, Math.sin(angle) * dist)
        ctx.strokeStyle = hexToRgba('#0f0', alpha * 0.5)
        ctx.stroke()
    }
    
    ctx.restore()
}

export function drawBiomechStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. Dark Metal Base
                ctx.fillStyle = '#222'
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 2. Organic Center (The "Muscle")
                ctx.fillStyle = color
                const margin = 4
                ctx.fillRect(px + margin, py + margin, blockSize - margin*2, blockSize - margin*2)
                
                // 3. Metal Grate / Ribs
                ctx.fillStyle = '#444'
                for(let i=margin; i<blockSize-margin; i+=6) {
                    ctx.fillRect(px + margin, py + i, blockSize - margin*2, 2)
                }
                
                // 4. Pipes/Wires
                ctx.strokeStyle = '#888'
                ctx.lineWidth = 2
                ctx.beginPath()
                ctx.moveTo(px, py + blockSize/2)
                ctx.lineTo(px + margin, py + blockSize/2)
                ctx.moveTo(px + blockSize - margin, py + blockSize/2)
                ctx.lineTo(px + blockSize, py + blockSize/2)
                ctx.stroke()
                
                // 5. Rivets
                ctx.fillStyle = '#aaa'
                ctx.beginPath()
                ctx.arc(px + 2, py + 2, 1, 0, Math.PI*2); ctx.fill()
                ctx.beginPath()
                ctx.arc(px + blockSize - 2, py + 2, 1, 0, Math.PI*2); ctx.fill()
                ctx.beginPath()
                ctx.arc(px + blockSize - 2, py + blockSize - 2, 1, 0, Math.PI*2); ctx.fill()
                ctx.beginPath()
                ctx.arc(px + 2, py + blockSize - 2, 1, 0, Math.PI*2); ctx.fill()
            }
        })
    })
}
