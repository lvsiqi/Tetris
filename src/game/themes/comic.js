import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawComicLock(ctx, effect) {
    const life = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    
    // 漫画风格：爆炸气泡 "POW!" 风格
    // 随时间放大并淡出
    const scale = 0.4 + (1 - life) * 0.5
    ctx.translate(cx, cy)
    ctx.scale(scale, scale)
    // 随机旋转一点角度增加动感
    ctx.rotate((x + y) % 2 === 0 ? 0.2 : -0.2)
    
    // 绘制爆炸形状 (不规则多角星)
    ctx.beginPath()
    const spikes = 7
    const outerRadius = BLOCK_SIZE * 0.6
    const innerRadius = BLOCK_SIZE * 0.25
    
    for (let i = 0; i < spikes * 2; i++) {
        const r = (i % 2 === 0) ? outerRadius : innerRadius
        // 稍微随机化一点角度，让形状看起来不那么规则
        const angle = (Math.PI * i) / spikes - Math.PI / 2
        const px = Math.cos(angle) * r
        const py = Math.sin(angle) * r
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
    }
    ctx.closePath()
    
    // 填充黄色
    ctx.fillStyle = `rgba(255, 220, 0, ${life})` 
    ctx.fill()
    
    // 黑色粗描边
    ctx.strokeStyle = `rgba(0, 0, 0, ${life})`
    ctx.lineWidth = 2
    ctx.stroke()
    
    // 内部加几条放射线 (Action Lines)
    ctx.beginPath()
    for (let i = 0; i < 4; i++) {
        const angle = (Math.PI * 2 * i) / 4 + Math.PI / 4
        const r1 = innerRadius * 0.5
        const r2 = outerRadius * 0.8
        ctx.moveTo(Math.cos(angle) * r1, Math.sin(angle) * r1)
        ctx.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2)
    }
    ctx.strokeStyle = `rgba(0, 0, 0, ${life * 0.5})`
    ctx.lineWidth = 1
    ctx.stroke()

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
