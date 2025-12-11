import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawMosaicLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#fff'

    // Mosaic: 碎片聚合
    // 模拟 3x3 的小方块从分散聚合到一起
    const spread = alpha * 10 // 0 -> 10 -> 0 (Wait, life goes 1 -> 0)
    // We want spread to go from Large to 0. So spread = alpha * 10 is wrong.
    // Life goes 1.0 -> 0.0.
    // We want effect: Snap into place. So start spread out, end at 0.
    // So spread should be proportional to alpha? No, alpha is 1 at start (just locked).
    // Wait, usually lock effect plays when piece locks.
    // Let's make it "Flash" the grid.
    
    ctx.save()
    const gridSize = 3
    const tileSize = BLOCK_SIZE / gridSize
    
    for(let gy=0; gy<gridSize; gy++) {
        for(let gx=0; gx<gridSize; gx++) {
            // Random offset based on alpha
            const rndX = (Math.random() - 0.5) * alpha * 10
            const rndY = (Math.random() - 0.5) * alpha * 10
            
            ctx.fillStyle = hexToRgba(color, alpha * 0.6)
            ctx.fillRect(
                x + gx * tileSize + rndX, 
                y + gy * tileSize + rndY, 
                tileSize - 1, 
                tileSize - 1
            )
        }
    }
    ctx.restore()
}

export function drawMosaicStyle(ctx, matrix, offset, blockSize, filter) {
    const gridSize = 3
    const tileSize = blockSize / gridSize

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // Draw sub-tiles
                for (let gy = 0; gy < gridSize; gy++) {
                    for (let gx = 0; gx < gridSize; gx++) {
                        const tx = px + gx * tileSize
                        const ty = py + gy * tileSize
                        
                        // Variation based on position
                        const variation = ((gx + gy * gridSize) * 13 + x * 7 + y * 3) % 5
                        let alpha = 0.8 + variation * 0.04 // 0.8 to 1.0
                        
                        ctx.fillStyle = color
                        ctx.globalAlpha = alpha
                        
                        // Leave a small gap (grout)
                        ctx.fillRect(tx + 0.5, ty + 0.5, tileSize - 1, tileSize - 1)
                    }
                }
                ctx.globalAlpha = 1.0
            }
        })
    })
}
