import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'

export function drawCrystalStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. 底色
                ctx.fillStyle = hexToRgba(color, 0.3)
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 2. 晶体切面 (X形分割)
                const cx = px + blockSize / 2
                const cy = py + blockSize / 2
                
                // 上切面 (亮)
                ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
                ctx.beginPath()
                ctx.moveTo(px, py)
                ctx.lineTo(px + blockSize, py)
                ctx.lineTo(cx, cy)
                ctx.fill()
                
                // 下切面 (暗)
                ctx.fillStyle = hexToRgba(color, 0.6)
                ctx.beginPath()
                ctx.moveTo(px, py + blockSize)
                ctx.lineTo(px + blockSize, py + blockSize)
                ctx.lineTo(cx, cy)
                ctx.fill()
                
                // 左切面 (中)
                ctx.fillStyle = hexToRgba(color, 0.4)
                ctx.beginPath()
                ctx.moveTo(px, py)
                ctx.lineTo(px, py + blockSize)
                ctx.lineTo(cx, cy)
                ctx.fill()
                
                // 右切面 (中)
                ctx.fillStyle = hexToRgba(color, 0.4)
                ctx.beginPath()
                ctx.moveTo(px + blockSize, py)
                ctx.lineTo(px + blockSize, py + blockSize)
                ctx.lineTo(cx, cy)
                ctx.fill()
                
                // 3. 锐利边框
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
                ctx.lineWidth = 1
                ctx.strokeRect(px, py, blockSize, blockSize)
                
                // 内部十字棱线
                ctx.beginPath()
                ctx.moveTo(px, py); ctx.lineTo(px + blockSize, py + blockSize)
                ctx.moveTo(px + blockSize, py); ctx.lineTo(px, py + blockSize)
                ctx.stroke()
            }
        })
    })
}
