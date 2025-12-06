import { getRenderColor } from '../utils/BlockBehavior'
import { BLOCK_SIZE } from '../config/constants'

export function drawSteampunkLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE

    // Steampunk Style: 蒸汽喷射 (向上飘的烟雾)
    // 调整：降低不透明度，让蒸汽更淡，不遮挡视线
    const t = 1 - alpha
    
    ctx.save()
    // 降低 alpha 倍率从 0.6 -> 0.3，颜色稍微偏白一点
    ctx.fillStyle = `rgba(240, 240, 240, ${alpha * 0.3})`
    
    // 绘制几个圆形模拟烟雾团
    const puffCount = 3
    for(let i=0; i<puffCount; i++) {
        const px = x + BLOCK_SIZE/2 + (Math.random()-0.5) * 10
        const py = y + BLOCK_SIZE/2 - t * 15 - i*4 // 稍微减慢上升速度
        const r = 4 + t * 8 // 稍微减小半径
        
        ctx.beginPath()
        ctx.arc(px, py, r, 0, Math.PI*2)
        ctx.fill()
    }
    
    ctx.restore()
}

export function drawSteampunkStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)
                
                // 金属底色 (古铜色渐变)
                // 如果是炸弹闪烁状态(白色)，则显示为高亮白热金属
                if (color === '#ffffff') {
                    ctx.fillStyle = '#ffffff'
                    ctx.fillRect(px, py, blockSize, blockSize)
                    
                    // 内部发光核心
                    const grad = ctx.createRadialGradient(px + blockSize/2, py + blockSize/2, 0, px + blockSize/2, py + blockSize/2, blockSize/2)
                    grad.addColorStop(0, '#fff')
                    grad.addColorStop(1, '#ffaa00')
                    ctx.fillStyle = grad
                    ctx.fillRect(px, py, blockSize, blockSize)
                } else {
                    const grad = ctx.createLinearGradient(px, py, px + blockSize, py + blockSize)
                    grad.addColorStop(0, '#cd7f32') // Bronze
                    grad.addColorStop(0.5, '#b87333') // Copper
                    grad.addColorStop(1, '#8b4513') // SaddleBrown
                    ctx.fillStyle = grad
                    ctx.fillRect(px, py, blockSize, blockSize)
                }
                
                // 内部齿轮纹理 (简化为同心圆环)
                ctx.strokeStyle = (color === '#ffffff') ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.3)'
                ctx.lineWidth = 2
                ctx.beginPath()
                ctx.arc(px + blockSize/2, py + blockSize/2, blockSize/3, 0, Math.PI*2)
                ctx.stroke()
                
                // 四角铆钉
                ctx.fillStyle = '#333'
                const rivetOffset = 4
                ctx.beginPath()
                ctx.arc(px + rivetOffset, py + rivetOffset, 2, 0, Math.PI*2)
                ctx.arc(px + blockSize - rivetOffset, py + rivetOffset, 2, 0, Math.PI*2)
                ctx.arc(px + rivetOffset, py + blockSize - rivetOffset, 2, 0, Math.PI*2)
                ctx.arc(px + blockSize - rivetOffset, py + blockSize - rivetOffset, 2, 0, Math.PI*2)
                ctx.fill()
                
                // 金属高光边框
                ctx.strokeStyle = 'rgba(255,255,255,0.4)'
                ctx.lineWidth = 1
                ctx.strokeRect(px, py, blockSize, blockSize)
            }
        })
    })
}
