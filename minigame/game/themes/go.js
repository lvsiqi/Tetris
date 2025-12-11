import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawGoLock(ctx, effect) {
    const life = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2

    ctx.save()
    
    // 围棋落子特效：震动波纹 + 气场扩散
    // 统一使用白色半透明气场，适应黑白棋子
    const shockColor = 'rgba(255, 255, 255, 0.8)'
    
    // 1. 冲击波 (Shockwave) - 减小范围和亮度
    const maxR = BLOCK_SIZE * 0.8 // 范围缩小 1.2 -> 0.8
    const r = maxR * (1 - life)
    
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    // 亮度减半，线条变细
    ctx.strokeStyle = `rgba(255, 255, 255, ${life * 0.4})`
    ctx.lineWidth = 1.5 * life
    ctx.stroke()
    
    // 2. 气场 (Aura) - 减弱
    if (life > 0.5) {
        const glowR = BLOCK_SIZE * 0.6 // 范围缩小 0.7 -> 0.6
        const grad = ctx.createRadialGradient(cx, cy, BLOCK_SIZE * 0.3, cx, cy, glowR)
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)')
        // 透明度减半
        grad.addColorStop(0.5, `rgba(255, 255, 255, ${(life - 0.5) * 0.2})`)
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
        
        ctx.fillStyle = grad
        ctx.beginPath()
        ctx.arc(cx, cy, glowR, 0, Math.PI * 2)
        ctx.fill()
    }

    ctx.restore()
}

export function drawGoStyle(ctx, matrix, offset, blockSize, filter) {
    // 检测是否为幽灵方块 (透明度小于 0.9)
    const isGhost = ctx.globalAlpha < 0.9

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                
                // 决定黑白：根据方块类型 (value)
                // 奇数类型为黑子，偶数类型为白子
                // 1(I), 3(L), 5(S), 7(Z) -> 黑
                // 2(J), 4(O), 6(T) -> 白
                // 8(Bomb) -> 红
                let isBlack = false
                let isBomb = false
                
                if (value === 8) {
                    isBomb = true
                } else {
                    isBlack = (value % 2 !== 0)
                }
                
                const cx = px + blockSize / 2
                const cy = py + blockSize / 2
                const r = blockSize * 0.45 

                ctx.save()
                
                if (isGhost) {
                    // 幽灵方块：统一绘制为淡墨绿色 (Pale Jade Green)
                    // 模拟棋子即将落下的虚影
                    ctx.beginPath()
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                    
                    // 使用半透明的墨绿色填充
                    // globalAlpha 已经控制了整体透明度，这里只需给一个基础色
                    ctx.fillStyle = 'rgba(47, 79, 79, 0.6)' // DarkSlateGray with opacity
                    ctx.fill()
                    
                    // 淡淡的描边增加轮廓
                    ctx.strokeStyle = 'rgba(47, 79, 79, 0.8)'
                    ctx.lineWidth = 1
                    ctx.stroke()
                } else {
                    // 1. 阴影 (Drop Shadow)
                    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)'
                    ctx.shadowBlur = 4
                    ctx.shadowOffsetX = 2
                    ctx.shadowOffsetY = 2
                    
                    // 2. 棋子主体 (Body)
                    ctx.beginPath()
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)
                    
                    // 实体方块：完整渐变渲染
                    const grad = ctx.createRadialGradient(
                        cx - r * 0.3, cy - r * 0.3, r * 0.1, 
                        cx, cy, r 
                    )
                    
                    if (isBomb) {
                        // 炸弹：深墨绿 (Deep Jade)
                        grad.addColorStop(0, '#2a4d3e')    // 高光区：灰绿
                        grad.addColorStop(0.4, '#0a261a')  // 中间区：深墨绿
                        grad.addColorStop(0.8, '#001a0d')  // 阴影区：极深绿
                        grad.addColorStop(1, '#000d06')    // 边缘：接近黑
                    } else if (isBlack) {
                        // 黑子：纯黑云子 (Pure Black Stone)
                        grad.addColorStop(0, '#444444')    // 高光区：深灰
                        grad.addColorStop(0.3, '#111111')  // 中间区：接近黑
                        grad.addColorStop(1, '#000000')    // 边缘：纯黑
                    } else {
                        // 白子：温润玉白 (Warm White Stone)
                        grad.addColorStop(0, '#ffffff')
                        grad.addColorStop(0.5, '#f0f0f0')
                        grad.addColorStop(1, '#d0d0d0')
                    }

                    ctx.fillStyle = grad
                    ctx.fill()
                    
                    // 清除阴影
                    ctx.shadowColor = 'transparent'
                    ctx.shadowBlur = 0
                    ctx.shadowOffsetX = 0
                    ctx.shadowOffsetY = 0
                    
                    // 3. 高光与反光细节
                    if (isBomb) {
                        // 炸弹(墨绿)高光：带一点青色
                        ctx.fillStyle = 'rgba(200, 255, 220, 0.5)'
                        ctx.beginPath()
                        ctx.ellipse(cx - r*0.25, cy - r*0.25, r*0.15, r*0.1, -Math.PI/4, 0, Math.PI*2)
                        ctx.fill()
                        
                        // 炸弹底部反光：明显的翠绿色，区分于黑子
                        ctx.beginPath()
                        ctx.arc(cx, cy, r * 0.95, Math.PI * 0.2, Math.PI * 0.8)
                        ctx.strokeStyle = 'rgba(0, 255, 128, 0.5)'
                        ctx.lineWidth = 2
                        ctx.stroke()
                        
                        // 炸弹内部透光
                        const rimGrad = ctx.createRadialGradient(cx, cy, r*0.5, cx, cy, r)
                        rimGrad.addColorStop(0, 'rgba(0, 50, 20, 0)')
                        rimGrad.addColorStop(0.8, 'rgba(0, 60, 30, 0.2)')
                        rimGrad.addColorStop(1, 'rgba(0, 100, 50, 0.5)')
                        ctx.fillStyle = rimGrad
                        ctx.beginPath()
                        ctx.arc(cx, cy, r, 0, Math.PI*2)
                        ctx.fill()
                        
                    } else if (isBlack) {
                        // 黑子高光：锐利、明亮，模拟光滑石材
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
                        ctx.beginPath()
                        ctx.ellipse(cx - r*0.25, cy - r*0.25, r*0.12, r*0.08, -Math.PI/4, 0, Math.PI*2)
                        ctx.fill()
                        
                        // 底部反光 (Rim Light)：冷灰色，勾勒轮廓，确保在深色背景下可见
                        ctx.beginPath()
                        ctx.arc(cx, cy, r * 0.95, Math.PI * 0.2, Math.PI * 0.8)
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
                        ctx.lineWidth = 1.5
                        ctx.stroke()
                    } else {
                        // 白子高光：增强立体感
                        // 1. 主高光 (柔和)
                        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
                        ctx.beginPath()
                        ctx.ellipse(cx - r*0.25, cy - r*0.25, r*0.25, r*0.18, -Math.PI/4, 0, Math.PI*2)
                        ctx.fill()
                        
                        // 2. 底部反光 (环境光反射) - 让白子也像球体
                        ctx.beginPath()
                        ctx.arc(cx, cy, r * 0.9, Math.PI * 0.2, Math.PI * 0.8)
                        ctx.strokeStyle = 'rgba(200, 200, 200, 0.3)'
                        ctx.lineWidth = 2
                        ctx.stroke()
                        
                        // 3. 边缘透光 (Subsurface Scattering)
                        const rimGrad = ctx.createRadialGradient(cx, cy, r*0.8, cx, cy, r)
                        rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
                        rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.5)')
                        ctx.fillStyle = rimGrad
                        ctx.beginPath()
                        ctx.arc(cx, cy, r, 0, Math.PI*2)
                        ctx.fill()
                    }
                }

                ctx.restore()
            }
        })
    })
}
