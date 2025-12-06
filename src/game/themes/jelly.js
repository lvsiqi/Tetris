import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawJellyLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    
    // Jelly Style: 弹性动画 (Squash and Stretch)
    const t = 1 - alpha // 0 -> 1
    
    // 阻尼振动: sin(t * freq) * decay
    // 产生 "压扁 -> 拉伸 -> 恢复" 的 Q 弹感
    // 调整：减小幅度 (0.4 -> 0.15)，增加一点频率 (15 -> 18) 让回弹更干脆
    const elastic = Math.sin(t * 18) * Math.pow(1 - t, 2) * 0.15
    
    // X轴变宽时Y轴变矮 (体积保持)
    const scaleX = 1 + elastic
    const scaleY = 1 - elastic
    
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(scaleX, scaleY)
    
    // 绘制覆盖方块
    // 使用 alpha 让其在动画结束时淡出，露出下方静态层
    ctx.fillStyle = hexToRgba(effect.color, alpha)
    
    const size = BLOCK_SIZE - 2
    ctx.beginPath()
    if (ctx.roundRect) {
        ctx.roundRect(-size/2, -size/2, size, size, 6)
    } else {
        ctx.rect(-size/2, -size/2, size, size)
    }
    ctx.fill()
    
    // 高光叠加 - 优化层次感
    // 使用渐变代替纯色覆盖，模拟顶部光源
    const grad = ctx.createLinearGradient(0, -size/2, 0, size/2)
    grad.addColorStop(0, `rgba(255,255,255,${alpha * 0.5})`) // 顶部亮
    grad.addColorStop(0.5, `rgba(255,255,255,0)`) // 中间透明
    grad.addColorStop(1, `rgba(255,255,255,${alpha * 0.1})`) // 底部微弱反光
    
    ctx.fillStyle = grad
    ctx.fill()
    
    // 边框 - 稍微调细一点，更精致
    ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.6})`
    ctx.lineWidth = 1.5
    ctx.stroke()
    
    ctx.restore()
}

export function drawJellyStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                
                let color = getRenderColor(value)

                // 1. 绘制圆角底色 (半透明)
                ctx.fillStyle = hexToRgba(color, 0.85)
                ctx.beginPath()
                // 兼容性处理：如果不支持 roundRect，回退到 rect
                if (ctx.roundRect) {
                    ctx.roundRect(px + 1, py + 1, blockSize - 2, blockSize - 2, 6)
                } else {
                    ctx.rect(px + 1, py + 1, blockSize - 2, blockSize - 2)
                }
                ctx.fill()

                // 2. 绘制高光 (模拟Q弹质感)
                const grad = ctx.createLinearGradient(px, py, px, py + blockSize)
                grad.addColorStop(0, 'rgba(255,255,255,0.7)')
                grad.addColorStop(0.4, 'rgba(255,255,255,0)')
                ctx.fillStyle = grad
                ctx.fill()
                
                // 3. 绘制内发光边框
                ctx.strokeStyle = 'rgba(255,255,255,0.5)'
                ctx.lineWidth = 1.5
                ctx.stroke()
            }
        })
    })
}
