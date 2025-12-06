import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawStainedglassLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2

    ctx.save()
    // 圣光 (Divine Light / God Rays)
    // 从中心向外发射的光芒
    if (alpha > 0.2) {
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, BLOCK_SIZE * 1.2)
        grad.addColorStop(0, `rgba(255, 255, 220, ${alpha * 0.8})`) // 暖白光核心，降低不透明度
        grad.addColorStop(0.4, `rgba(255, 200, 100, ${alpha * 0.4})`) // 金色光晕，降低不透明度
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
        
        ctx.fillStyle = grad
        ctx.globalCompositeOperation = 'screen' // 混合模式增强亮度
        
        // 绘制十字星芒 - 缩短长度
        const w = BLOCK_SIZE * (0.15 + alpha * 0.3) // 变窄
        const h = BLOCK_SIZE * (0.8 + alpha * 0.5) // 变短
        
        ctx.beginPath()
        // 竖向光束
        ctx.moveTo(cx, cy - h); ctx.quadraticCurveTo(cx + w, cy, cx, cy + h); ctx.quadraticCurveTo(cx - w, cy, cx, cy - h);
        // 横向光束
        ctx.moveTo(cx - h, cy); ctx.quadraticCurveTo(cx, cy + w, cx + h, cy); ctx.quadraticCurveTo(cx, cy - w, cx - h, cy);
        ctx.fill()
    }
    ctx.restore()
}

export function drawStainedglassStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return
                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                ctx.save()
                
                // 1. 玻璃底色 (高饱和度)
                ctx.fillStyle = color
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 2. 玻璃质感 (杂质/云雾感)
                // 使用半透明的噪点或渐变模拟手工玻璃的不均匀
                const grad = ctx.createLinearGradient(px, py, px + blockSize, py + blockSize)
                grad.addColorStop(0, 'rgba(0,0,0,0.1)')
                grad.addColorStop(0.5, 'rgba(255,255,255,0.2)')
                grad.addColorStop(1, 'rgba(0,0,0,0.2)')
                ctx.fillStyle = grad
                ctx.fillRect(px, py, blockSize, blockSize)

                // 3. 黑色铅条 (Lead lines) - 粗犷的黑色边框
                ctx.strokeStyle = '#1a1a1a' // 深灰近黑
                ctx.lineWidth = 3
                ctx.lineJoin = 'bevel' // 斜角连接，更有硬朗感
                ctx.strokeRect(px + 1.5, py + 1.5, blockSize - 3, blockSize - 3)
                
                // 4. 内部高光 (模拟光线穿透)
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
                ctx.beginPath()
                ctx.moveTo(px + 4, py + blockSize - 4)
                ctx.lineTo(px + 4, py + 4)
                ctx.lineTo(px + blockSize - 4, py + 4)
                ctx.closePath()
                ctx.fill()

                ctx.restore()
            }
        })
    })
}
