import { BLOCK_SIZE } from '../config/constants'

export function drawAsciiLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // ASCII Style: 字符闪动 (0/1 向上飘)
    const t = 1 - alpha
    
    ctx.fillStyle = '#0f0'
    ctx.font = '12px monospace'
    ctx.globalAlpha = alpha
    
    const char = Math.random() > 0.5 ? '1' : '0'
    ctx.fillText(char, x + BLOCK_SIZE/2, y + BLOCK_SIZE/2 - t * 20)
}

export function drawAsciiStyle(ctx, matrix, offset, blockSize, filter) {
    ctx.font = `${blockSize * 0.8}px monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                
                // 黑色背景
                ctx.fillStyle = 'rgba(0, 20, 0, 0.9)'
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 绿色字符
                ctx.fillStyle = '#0f0'
                // 随机字符：0, 1, 或片假名
                const chars = '01XYZ@#&'
                // 使用坐标作为种子，保证同一位置字符不变，除非刷新
                const charIndex = (x + y + Math.floor(Date.now() / 200)) % chars.length
                const char = chars[charIndex]
                
                ctx.fillText(char, px + blockSize/2, py + blockSize/2)
                
                // 边框
                ctx.strokeStyle = '#0f0'
                ctx.lineWidth = 1
                ctx.strokeRect(px, py, blockSize, blockSize)
            }
        })
    })
}
