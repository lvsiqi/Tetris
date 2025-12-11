import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawPixelLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Pixel Style: 像素溶解 (方块分解为小点)
    const t = 1 - alpha
    const pixelSize = BLOCK_SIZE / 4
    
    ctx.fillStyle = effect.color
    
    // 模拟像素散开
    for(let i=0; i<4; i++) {
        for(let j=0; j<4; j++) {
            // 随着时间推移，像素点向四周扩散
            const offsetX = (j - 1.5) * t * 10
            const offsetY = (i - 1.5) * t * 10
            
            // 随机消失
            if (Math.random() > t) {
                ctx.globalAlpha = alpha
                ctx.fillRect(
                    x + j*pixelSize + offsetX, 
                    y + i*pixelSize + offsetY, 
                    pixelSize, pixelSize
                )
            }
        }
    }
}

export function drawPixelStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 4x4 像素点阵
                const pixelSize = blockSize / 4
                ctx.fillStyle = color
                
                for(let i=0; i<4; i++) {
                    for(let j=0; j<4; j++) {
                        // 边缘像素稍微暗一点，模拟立体感
                        if (i===0 || i===3 || j===0 || j===3) {
                            ctx.fillStyle = hexToRgba(color, 0.8)
                        } else {
                            ctx.fillStyle = color
                        }
                        // 留一点间隙
                        ctx.fillRect(px + j*pixelSize + 0.5, py + i*pixelSize + 0.5, pixelSize - 1, pixelSize - 1)
                    }
                }
            }
        })
    })
}
