import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawHologramLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#0ff'

    // Hologram: 数字化扫描线收缩
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    
    // 垂直扫描线
    const scanY = y + (1 - alpha) * BLOCK_SIZE
    ctx.fillStyle = hexToRgba(color, alpha * 0.8)
    ctx.fillRect(x, scanY, BLOCK_SIZE, 2)
    
    // 四角光标收缩
    const gap = (1 - alpha) * 10
    const len = 5
    ctx.strokeStyle = hexToRgba(color, alpha)
    ctx.lineWidth = 2
    
    ctx.beginPath()
    // Top-Left
    ctx.moveTo(x + gap, y + gap + len); ctx.lineTo(x + gap, y + gap); ctx.lineTo(x + gap + len, y + gap)
    // Bottom-Right
    ctx.moveTo(x + BLOCK_SIZE - gap, y + BLOCK_SIZE - gap - len); ctx.lineTo(x + BLOCK_SIZE - gap, y + BLOCK_SIZE - gap); ctx.lineTo(x + BLOCK_SIZE - gap - len, y + BLOCK_SIZE - gap)
    ctx.stroke()
    
    ctx.restore()
}

export function drawHologramStyle(ctx, matrix, offset, blockSize, filter) {
    const time = Date.now()
    
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // Flicker effect
                const flicker = Math.sin(time * 0.01 + x * 0.5 + y * 0.5) * 0.1 + 0.9
                
                // 1. Transparent Fill (Increased opacity)
                ctx.fillStyle = hexToRgba(color, 0.3 * flicker) // Was 0.15
                ctx.fillRect(px + 2, py + 2, blockSize - 4, blockSize - 4)

                // 2. Scanlines (Increased opacity)
                ctx.fillStyle = hexToRgba(color, 0.5 * flicker) // Was 0.3
                for (let i = 0; i < blockSize; i += 3) {
                    ctx.fillRect(px + 2, py + i, blockSize - 4, 1)
                }

                // 3. Corner Brackets (HUD style)
                ctx.strokeStyle = hexToRgba(color, 0.9 * flicker)
                ctx.lineWidth = 2
                const b = 6 // bracket length

                ctx.beginPath()
                // Top-Left
                ctx.moveTo(px, py + b); ctx.lineTo(px, py); ctx.lineTo(px + b, py)
                // Top-Right
                ctx.moveTo(px + blockSize - b, py); ctx.lineTo(px + blockSize, py); ctx.lineTo(px + blockSize, py + b)
                // Bottom-Right
                ctx.moveTo(px + blockSize, py + blockSize - b); ctx.lineTo(px + blockSize, py + blockSize); ctx.lineTo(px + blockSize - b, py + blockSize)
                // Bottom-Left
                ctx.moveTo(px + b, py + blockSize); ctx.lineTo(px, py + blockSize); ctx.lineTo(px, py + blockSize - b)
                
                ctx.stroke()
            }
        })
    })
}
