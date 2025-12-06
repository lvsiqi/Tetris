import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawLegoLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#fff'

    // Lego: 积木卡扣效果 - 极简版 (按压感)
    ctx.save()
    ctx.translate(x + BLOCK_SIZE/2, y + BLOCK_SIZE/2)
    
    // 模拟按压：Stud 稍微放大然后迅速缩小回原位 (Snap effect)
    const scale = 1 + Math.sin(alpha * Math.PI) * 0.3
    
    // 核心 Stud 闪光
    ctx.fillStyle = hexToRgba(color, alpha * 0.8)
    ctx.beginPath()
    ctx.arc(0, 0, (BLOCK_SIZE * 0.35) * scale, 0, Math.PI * 2)
    ctx.fill()

    // 简单的按压高光环 (代替冲击波，更贴合)
    ctx.strokeStyle = hexToRgba(color, alpha * 0.5)
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, (BLOCK_SIZE * 0.35) * scale + 2, 0, Math.PI * 2)
    ctx.stroke()
    
    ctx.restore()
}

export function drawLegoStyle(ctx, matrix, offset, blockSize, filter) {
    const studSize = blockSize * 0.6
    const studOffset = (blockSize - studSize) / 2

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. Base block
                ctx.fillStyle = color
                ctx.fillRect(px, py, blockSize, blockSize)

                // 2. Bevels (High & Shadow)
                ctx.fillStyle = 'rgba(255, 255, 255, 0.3)'
                ctx.fillRect(px, py, blockSize, 2) // Top
                ctx.fillRect(px, py, 2, blockSize) // Left

                ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'
                ctx.fillRect(px, py + blockSize - 2, blockSize, 2) // Bottom
                ctx.fillRect(px + blockSize - 2, py, 2, blockSize) // Right

                // 3. Stud (The cylinder on top)
                const cx = px + blockSize / 2
                const cy = py + blockSize / 2
                const r = studSize / 2

                // Stud Shadow (Drop shadow on the block)
                ctx.fillStyle = 'rgba(0, 0, 0, 0.2)'
                ctx.beginPath()
                ctx.arc(cx + 2, cy + 2, r, 0, Math.PI * 2)
                ctx.fill()

                // Stud Base
                ctx.fillStyle = color
                ctx.beginPath()
                ctx.arc(cx, cy, r, 0, Math.PI * 2)
                ctx.fill()

                // Stud Highlight (Top edge)
                ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
                ctx.beginPath()
                ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2)
                ctx.fill()
                
                // Stud Top (Flat part)
                ctx.fillStyle = color
                ctx.beginPath()
                ctx.arc(cx, cy + 1, r * 0.8, 0, Math.PI * 2)
                ctx.fill()

                // Logo text (Optional, maybe too small)
            }
        })
    })
}
