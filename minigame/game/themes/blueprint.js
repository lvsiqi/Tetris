import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawBlueprintLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Blueprint Style: 扫描线 (水平线扫过)
    const t = 1 - alpha
    
    ctx.save()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.lineWidth = 2
    
    // 扫描线位置
    const scanY = y + t * BLOCK_SIZE
    
    ctx.beginPath()
    ctx.moveTo(x, scanY)
    ctx.lineTo(x + BLOCK_SIZE, scanY)
    ctx.stroke()
    
    // 扫描后的高亮区域
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'
    ctx.fillRect(x, y, BLOCK_SIZE, t * BLOCK_SIZE)
    
    ctx.restore()
}

export function drawBlueprintStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)
                
                // 蓝晒底色
                // 如果是炸弹闪烁状态(白色)，则使用反色背景
                if (color === '#ffffff') {
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(px, py, blockSize, blockSize)
                    ctx.strokeStyle = '#003153' // 反色线条
                } else {
                    ctx.fillStyle = 'rgba(0, 49, 83, 0.9)' // Prussian Blue
                    ctx.fillRect(px, py, blockSize, blockSize)
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
                }
                
                // 边框
                ctx.lineWidth = 1.5
                ctx.setLineDash([3, 2])
                ctx.strokeRect(px + 2, py + 2, blockSize - 4, blockSize - 4)
                ctx.setLineDash([]) // Reset
                
                // 内部辅助线 (对角线)
                ctx.strokeStyle = (color === '#ffffff') ? 'rgba(0, 49, 83, 0.3)' : 'rgba(255, 255, 255, 0.3)'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(px, py); ctx.lineTo(px + blockSize, py + blockSize)
                ctx.moveTo(px + blockSize, py); ctx.lineTo(px, py + blockSize)
                ctx.stroke()
                
                // 测量标注点
                ctx.fillStyle = (color === '#ffffff') ? '#003153' : '#fff'
                ctx.fillRect(px + blockSize/2 - 1, py + blockSize/2 - 1, 2, 2)
            }
        })
    })
}
