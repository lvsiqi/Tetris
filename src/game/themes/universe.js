import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawUniverseLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Universe Style: 奇点爆发 (Singularity)
    // 调整：极度柔和，半透明暗紫色收缩，无描边，无纯黑
    const t = 1 - alpha
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    
    // 核心坍缩
    if (t < 0.8) {
        // 使用半透明的深紫色，而不是纯黑，避免视觉突兀
        ctx.fillStyle = `rgba(30, 0, 50, ${alpha * 0.5})`
        ctx.beginPath()
        // 尺寸从 0.6 倍方块大小缩小到 0
        ctx.arc(cx, cy, (BLOCK_SIZE * 0.6) * (1 - t/0.8), 0, Math.PI*2)
        ctx.fill()
        
        // 移除所有描边
    }
    
    ctx.restore()
}

export function drawUniverseStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                ctx.save() // 隔离状态

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const cx = px + blockSize/2
                const cy = py + blockSize/2
                const baseAlpha = ctx.globalAlpha // 记录基础透明度(处理幽灵方块)
                
                // 获取方块颜色
                const baseColor = getRenderColor(value)

                // 1. 宇宙深空底色 (纯黑背景，增强对比度)
                ctx.fillStyle = '#000000'
                ctx.fillRect(px, py, blockSize, blockSize)

                // 2. 星云辉光 (使用方块颜色，作为主要识别特征)
                const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, blockSize)
                grad.addColorStop(0, hexToRgba(baseColor, 0.8))   // 核心亮
                grad.addColorStop(0.5, hexToRgba(baseColor, 0.2)) // 扩散光
                grad.addColorStop(1, 'rgba(0,0,0,0)')                  // 边缘黑
                
                ctx.fillStyle = grad
                ctx.fillRect(px, py, blockSize, blockSize)

                // 3. 内部恒星 (闪烁效果)
                const seed = (x * 13 + y * 7)
                const starCount = 3
                
                ctx.fillStyle = '#ffffff'
                for(let i=0; i<starCount; i++) {
                    // 伪随机位置
                    const sx = px + ((Math.sin(seed + i * 100) + 1) / 2) * (blockSize - 6) + 3
                    const sy = py + ((Math.cos(seed * i * 100) + 1) / 2) * (blockSize - 6) + 3
                    const size = ((Math.sin(seed * i * 2) + 1) / 2) * 1.2 + 0.5
                    
                    // 闪烁计算
                    const blink = Math.sin(Date.now() / 200 + seed + i) * 0.4 + 0.6
                    ctx.globalAlpha = baseAlpha * blink
                    
                    ctx.beginPath()
                    ctx.arc(sx, sy, size, 0, Math.PI*2)
                    ctx.fill()
                }
                
                // 恢复透明度绘制边框
                ctx.globalAlpha = baseAlpha

                // 4. 能量边框 (高亮，增强轮廓)
                ctx.shadowBlur = 6
                ctx.shadowColor = baseColor
                ctx.strokeStyle = hexToRgba(baseColor, 0.9)
                ctx.lineWidth = 1.5
                ctx.strokeRect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                
                ctx.restore() // 恢复状态
            }
        })
    })
}
