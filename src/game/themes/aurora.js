import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawAuroraLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2

    ctx.save()
    // 柔和的扩散光圈 (Condensation effect)
    // 像水滴落入牛奶，产生柔和的白色涟漪
    ctx.beginPath()
    ctx.arc(cx, cy, (BLOCK_SIZE * 0.8) * (1.5 - alpha * 0.5), 0, Math.PI * 2)
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.2})`
    ctx.fill()

    // 核心高光闪烁
    if (alpha > 0.5) {
        ctx.fillStyle = `rgba(255, 255, 255, ${(alpha - 0.5) * 1.5})`
        ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE)
    }
    ctx.restore()
}

export function drawAuroraStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return
                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                ctx.save()
                
                // 1. 磨砂底色 (半透明)
                // 使用 hexToRgba 的简单替代，假设 color 是 hex
                ctx.fillStyle = color + '88' // 50% alpha hex
                // 稍微缩小一点点，留出缝隙
                ctx.fillRect(px + 1, py + 1, blockSize - 2, blockSize - 2)

                // 2. 顶部高光渐变 (模拟玻璃反光)
                const grad = ctx.createLinearGradient(px, py, px, py + blockSize)
                grad.addColorStop(0, 'rgba(255, 255, 255, 0.5)')
                grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.1)')
                grad.addColorStop(1, 'rgba(0, 0, 0, 0.05)')
                ctx.fillStyle = grad
                ctx.fillRect(px + 1, py + 1, blockSize - 2, blockSize - 2)

                // 3. 边缘发光 (Inner Glow / Stroke)
                // 模拟玻璃的厚度感
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
                ctx.lineWidth = 1
                ctx.strokeRect(px + 2, py + 2, blockSize - 4, blockSize - 4)
                
                // 4. 极细的外边框，增加界限感
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'
                ctx.lineWidth = 1
                ctx.strokeRect(px + 0.5, py + 0.5, blockSize - 1, blockSize - 1)
                
                ctx.restore()
            }
        })
    })
}
