import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawGlitchLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Glitch Style: 剧烈抖动 + 噪点
    const t = 1 - alpha
    // 随机抖动位移
    const offsetX = (Math.random() - 0.5) * 10 * alpha
    const offsetY = (Math.random() - 0.5) * 5 * alpha
    
    ctx.save()
    ctx.translate(x + offsetX, y + offsetY)
    
    // 绘制 RGB 分离残影
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = 'rgba(255, 0, 0, 0.8)'
    ctx.fillRect(-2, 0, BLOCK_SIZE, BLOCK_SIZE)
    ctx.fillStyle = 'rgba(0, 255, 255, 0.8)'
    ctx.fillRect(2, 0, BLOCK_SIZE, BLOCK_SIZE)
    
    ctx.restore()
}

export function drawGlitchStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 1. RGB 分离 (色差残影)
                ctx.globalCompositeOperation = 'screen'
                
                // 红色通道偏移
                ctx.fillStyle = 'rgba(255, 0, 0, 0.7)'
                ctx.fillRect(px - 2, py, blockSize, blockSize)
                
                // 青色通道偏移
                ctx.fillStyle = 'rgba(0, 255, 255, 0.7)'
                ctx.fillRect(px + 2, py, blockSize, blockSize)
                
                ctx.globalCompositeOperation = 'source-over'

                // 2. 主体 (带扫描线)
                ctx.fillStyle = color
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 扫描线遮罩
                ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
                for(let i=0; i<blockSize; i+=4) {
                    ctx.fillRect(px, py + i, blockSize, 1)
                }
                
                // 3. 随机噪点块 (模拟信号丢失)
                if (Math.random() > 0.95) {
                    ctx.fillStyle = '#fff'
                    ctx.fillRect(px + Math.random() * blockSize, py + Math.random() * blockSize, 4, 2)
                }
            }
        })
    })
}
