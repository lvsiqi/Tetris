import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawComicLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    
    // Comic: Simple white flash (No starburst)
    ctx.save()
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    // Simple expanding white flash
    const r = (BLOCK_SIZE * 0.4) * (1 + (1 - alpha) * 0.5)
    
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
    
    ctx.restore()
}

export function drawComicStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. Solid Fill
                ctx.fillStyle = color
                ctx.fillRect(px, py, blockSize, blockSize)

                // 2. Halftone Dots (Comic shading)
                ctx.fillStyle = 'rgba(0,0,0,0.15)'
                const dotSize = 2
                const spacing = 4
                for (let dy = 0; dy < blockSize; dy += spacing) {
                    for (let dx = 0; dx < blockSize; dx += spacing) {
                        if ((dx + dy) % (spacing * 2) === 0) { // Staggered pattern
                            ctx.beginPath()
                            ctx.arc(px + dx + 2, py + dy + 2, dotSize / 2, 0, Math.PI * 2)
                            ctx.fill()
                        }
                    }
                }

                // 3. Thick Black Outline (Cel-shading)
                ctx.strokeStyle = '#000'
                ctx.lineWidth = 3
                ctx.strokeRect(px + 1.5, py + 1.5, blockSize - 3, blockSize - 3)

                // 4. Specular Highlight (White blob)
                ctx.fillStyle = 'rgba(255,255,255,0.9)'
                ctx.beginPath()
                ctx.ellipse(px + blockSize * 0.25, py + blockSize * 0.25, blockSize * 0.15, blockSize * 0.08, -Math.PI / 4, 0, Math.PI * 2)
                ctx.fill()
            }
        })
    })
}
