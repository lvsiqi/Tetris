import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'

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
