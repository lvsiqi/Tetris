import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawCrystalLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Crystal Style: 十字星芒 (Lens Flare)
    const t = 1 - alpha
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.translate(cx, cy)
    
    // 旋转星芒
    ctx.rotate(t * Math.PI)
    
    // 调整：缩短星芒长度 (原来是 1+t，太长了)
    const size = BLOCK_SIZE * (0.6 + t * 0.4)
    // 调整：降低亮度 alpha -> alpha * 0.4
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.4})`
    
    // 绘制十字
    ctx.beginPath()
    ctx.moveTo(-size, 0); ctx.lineTo(size, 0) // 水平
    ctx.moveTo(0, -size); ctx.lineTo(0, size) // 垂直
    ctx.lineWidth = 2
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.4})`
    ctx.stroke()
    
    // 中心亮斑
    ctx.beginPath()
    ctx.arc(0, 0, 4, 0, Math.PI*2)
    ctx.fill()
    
    ctx.restore()
}

export function drawCrystalStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)
                const cx = px + blockSize / 2
                const cy = py + blockSize / 2

                // 1. 整体底色 (更亮)
                ctx.fillStyle = hexToRgba(color, 0.6)
                ctx.fillRect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                
                // 2. 晶体切面 (X形分割) - 增强对比度
                
                // 上切面 (高光面)
                ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
                ctx.beginPath()
                ctx.moveTo(px, py)
                ctx.lineTo(px + blockSize, py)
                ctx.lineTo(cx, cy)
                ctx.fill()
                
                // 下切面 (阴影面) - 保持深色以衬托亮度
                ctx.fillStyle = hexToRgba(color, 0.8)
                ctx.beginPath()
                ctx.moveTo(px, py + blockSize)
                ctx.lineTo(px + blockSize, py + blockSize)
                ctx.lineTo(cx, cy)
                ctx.fill()
                
                // 左切面 (侧光)
                ctx.fillStyle = hexToRgba(color, 0.5)
                ctx.beginPath()
                ctx.moveTo(px, py)
                ctx.lineTo(px, py + blockSize)
                ctx.lineTo(cx, cy)
                ctx.fill()
                
                // 右切面 (侧光)
                ctx.fillStyle = hexToRgba(color, 0.5)
                ctx.beginPath()
                ctx.moveTo(px + blockSize, py)
                ctx.lineTo(px + blockSize, py + blockSize)
                ctx.lineTo(cx, cy)
                ctx.fill()
                
                // 3. 内部棱线 (更亮)
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(px, py); ctx.lineTo(px + blockSize, py + blockSize)
                ctx.moveTo(px + blockSize, py); ctx.lineTo(px, py + blockSize)
                ctx.stroke()

                // 4. 宝石边缘 (Gem Edge)
                // 左上：细微高光，表现棱角
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(px + 0.5, py + blockSize - 0.5)
                ctx.lineTo(px + 0.5, py + 0.5)
                ctx.lineTo(px + blockSize - 0.5, py + 0.5)
                ctx.stroke()
                
                // 右下：深色切边，增加厚重感
                ctx.strokeStyle = hexToRgba(color, 0.9)
                ctx.beginPath()
                ctx.moveTo(px + blockSize - 0.5, py + 0.5)
                ctx.lineTo(px + blockSize - 0.5, py + blockSize - 0.5)
                ctx.lineTo(px + 0.5, py + blockSize - 0.5)
                ctx.stroke()

                // 5. 中心闪光点 (New)
                ctx.fillStyle = 'white'
                ctx.beginPath()
                ctx.arc(cx, cy, 2, 0, Math.PI * 2)
                ctx.fill()
            }
        })
    })
}
