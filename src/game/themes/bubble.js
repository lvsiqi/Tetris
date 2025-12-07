import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawBubbleLock(ctx, effect) {
    const life = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    
    ctx.save()
    
    // 气泡破裂特效：清脆、明亮
    const t = 1 - life
    
    // 1. 扩散的冲击波 (Shockwave) - 减弱亮度和范围
    // 调整：透明度降低 (life -> life * 0.4)，避免晃眼
    ctx.strokeStyle = `rgba(255, 255, 255, ${life * 0.4})`
    ctx.lineWidth = 1.5 * life // 线条变细
    ctx.beginPath()
    // 调整：扩散范围减小 (0.8 + t * 0.8 -> 0.8 + t * 0.4)，控制在方块附近
    ctx.arc(cx, cy, (BLOCK_SIZE/2) * (0.8 + t * 0.4), 0, Math.PI * 2)
    ctx.stroke()
    
    // 2. 破裂的飞沫 (Droplets) - 缤纷色彩
    const droplets = 6 // 减少数量 8 -> 6
    for(let i=0; i<droplets; i++) {
        const angle = (Math.PI * 2 * i) / droplets + t // 旋转飞出
        // 调整：飞行距离减小，更紧凑
        const dist = (BLOCK_SIZE * 0.4) + t * BLOCK_SIZE * 0.4
        const r = (BLOCK_SIZE * 0.1) * life // 粒子变小
        
        // 调整：白色飞沫透明度降低，颜色飞沫也降低透明度
        ctx.fillStyle = i % 2 === 0 ? hexToRgba(effect.color, life * 0.6) : `rgba(255, 255, 255, ${life * 0.5})`
        ctx.beginPath()
        ctx.arc(cx + Math.cos(angle)*dist, cy + Math.sin(angle)*dist, r, 0, Math.PI*2)
        ctx.fill()
    }
    
    ctx.restore()
}

export function drawBubbleStyle(ctx, matrix, offset, blockSize, filter) {
    // Check if we are drawing a ghost piece based on globalAlpha
    // Standard draw uses 1.0, ghost uses GHOST_ALPHA (0.3)
    const isGhost = ctx.globalAlpha < 0.9;

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                const cx = px + blockSize / 2
                const cy = py + blockSize / 2
                const r = blockSize / 2 - 1

                ctx.save()

                // 1. 整体辉光 (Outer Glow) - Ghost 模式下禁用以避免过度叠加
                if (!isGhost) {
                    ctx.shadowColor = color
                    ctx.shadowBlur = 8
                }
                
                // 2. 气泡主体 (Bubble Body)
                // 使用径向渐变，边缘色彩浓郁，中心通透
                const bodyGrad = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r)
                bodyGrad.addColorStop(0, hexToRgba(color, 0.2))   // 中心：淡淡的本色
                bodyGrad.addColorStop(0.7, hexToRgba(color, 0.7)) // 过渡：颜色加深
                bodyGrad.addColorStop(0.9, hexToRgba(color, 0.9)) // 边缘：鲜艳
                bodyGrad.addColorStop(1, hexToRgba(color, 0.5))   // 最外圈：稍微透光

                ctx.fillStyle = bodyGrad
                ctx.beginPath()
                ctx.arc(cx, cy, r, 0, Math.PI * 2)
                ctx.fill()
                
                // 清除阴影，绘制表面反光
                ctx.shadowColor = 'transparent'
                ctx.shadowBlur = 0

                if (!isGhost) {
                    // 3. 顶部强高光 (Main Highlight) - 模拟窗户反射
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
                    ctx.beginPath()
                    // 变形的椭圆，更有液态感
                    ctx.ellipse(cx - r*0.35, cy - r*0.35, r*0.25, r*0.15, Math.PI/4, 0, Math.PI*2)
                    ctx.fill()
                    
                    // 4. 底部反光 (Secondary Highlight)
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
                    ctx.beginPath()
                    ctx.arc(cx + r*0.3, cy + r*0.3, r*0.1, 0, Math.PI*2)
                    ctx.fill()

                    // 5. 边缘亮线 (Rim Light) - 增加轮廓清晰度
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2)
                    ctx.stroke()
                } else {
                    // Ghost 模式下加一个简单的边缘线，增加辨识度
                    ctx.strokeStyle = hexToRgba(color, 0.5)
                    ctx.lineWidth = 1
                    ctx.beginPath()
                    ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2)
                    ctx.stroke()
                }

                ctx.restore()
            }
        })
    })
}
