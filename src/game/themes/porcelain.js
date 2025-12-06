import { BLOCK_SIZE } from '../config/constants'

// 简化的青花纹样绘制
function drawPattern(ctx, x, y, size, type) {
    ctx.strokeStyle = '#1e3c72' // 青花蓝
    ctx.lineWidth = 1.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    
    const cx = x + size / 2
    const cy = y + size / 2
    const r = size * 0.3
    
    // 根据方块类型绘制不同简单纹样
    // I, T, L, J, S, Z, O
    // 这里简单根据 value (type) 做区分，如果 value 是数字
    const patternType = typeof type === 'number' ? type % 4 : 0
    
    switch (patternType) {
        case 0: // 云纹 (Spiral)
            ctx.arc(cx, cy, r, 0, Math.PI * 1.5)
            ctx.moveTo(cx + r, cy)
            ctx.lineTo(cx + r - 2, cy + 2)
            break
        case 1: // 回纹 (Square spiral)
            const s = size * 0.2
            ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy - s);
            ctx.lineTo(cx + s, cy + s); ctx.lineTo(cx, cy + s);
            ctx.lineTo(cx, cy);
            break
        case 2: // 莲瓣 (Petal)
            ctx.moveTo(cx, cy - r);
            ctx.quadraticCurveTo(cx + r, cy, cx, cy + r);
            ctx.quadraticCurveTo(cx - r, cy, cx, cy - r);
            break
        case 3: // 简单的圆点 (Dot)
            ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2)
            ctx.fillStyle = '#1e3c72'
            ctx.fill()
            return // 填充完了直接返回
    }
    ctx.stroke()
}

export function drawPorcelainLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    // 让晕染消散得慢一点，视觉上更持久
    const washAlpha = Math.pow(alpha, 0.7)
    
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    
    // 1. 青色晕染 (Ink Wash) - 增强可见度和扩散感
    // 扩大半径范围，让它晕染得更开
    const r = (BLOCK_SIZE * 1.0) * (1.4 - washAlpha * 0.4)
    
    const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r)
    grad.addColorStop(0, `rgba(30, 60, 114, 0)`) 
    // 显著提高不透明度，从 0.3 提升到 0.6
    grad.addColorStop(0.4, `rgba(30, 60, 114, ${washAlpha * 0.6})`) 
    grad.addColorStop(1, `rgba(30, 60, 114, 0)`) 
    
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()

    // 2. 浮金 (Floating Gold) - 增强效果
    if (alpha > 0.05) {
        ctx.fillStyle = `rgba(255, 223, 0, ${alpha})` // 更亮的正金色
        // 增加粒子数量到 6 个
        for (let i = 0; i < 6; i++) {
            // 扩散得更远，旋转感更强
            const angle = (i * (Math.PI * 2 / 6)) + (1 - alpha) * 1.5 
            const dist = (BLOCK_SIZE * 0.6) * (0.5 + (1-alpha) * 0.8) 
            
            const px = cx + Math.cos(angle) * dist
            const py = cy + Math.sin(angle) * dist
            
            // 粒子稍微变大，且大小有随机感
            const size = (1.8 + Math.sin(i * 100) * 0.8) * alpha 
            
            ctx.beginPath()
            ctx.arc(px, py, size, 0, Math.PI * 2)
            ctx.fill()
        }
    }
    
    ctx.restore()
}

export function drawPorcelainStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return
                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize

                ctx.save()
                // 1. 白瓷底 - 增加微弱的暖色倾向，更像骨瓷
                ctx.fillStyle = '#f4f8fb'
                ctx.fillRect(px, py, blockSize, blockSize)

                // 2. 釉面光泽 (径向渐变) - 增强立体感
                const grad = ctx.createRadialGradient(px+blockSize*0.3, py+blockSize*0.3, 2, px+blockSize/2, py+blockSize/2, blockSize)
                grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)')
                grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.2)')
                grad.addColorStop(1, 'rgba(200, 215, 230, 0.1)')
                ctx.fillStyle = grad
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 2.1 底部阴影 (增加厚度感)
                const shadowGrad = ctx.createLinearGradient(px, py + blockSize * 0.8, px, py + blockSize)
                shadowGrad.addColorStop(0, 'rgba(30, 60, 114, 0)')
                shadowGrad.addColorStop(1, 'rgba(30, 60, 114, 0.15)')
                ctx.fillStyle = shadowGrad
                ctx.fillRect(px, py + blockSize * 0.8, blockSize, blockSize * 0.2)

                // 3. 青花纹样 - 增加一点点模糊，模拟釉下彩的晕染感
                ctx.shadowBlur = 1
                ctx.shadowColor = '#1e3c72'
                drawPattern(ctx, px, py, blockSize, value)
                ctx.shadowBlur = 0

                // 4. 边缘深色描边 (模拟手绘线条) - 颜色加深一点
                ctx.strokeStyle = '#1a3560'
                ctx.lineWidth = 1.5
                ctx.strokeRect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                
                ctx.restore()
            }
        })
    })
}
