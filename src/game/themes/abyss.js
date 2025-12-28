import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

/**
 * 深海 (Abyss) 主题 - 灵感来自《俄罗斯方块效应》
 * 特点：通透感、内部发光、深海生物荧光效果
 */

export function drawAbyssLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    
    // 1. 扩散的光圈 (类似水下波纹)
    const radius = BLOCK_SIZE * (1 + (1 - alpha) * 2)
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
    gradient.addColorStop(0, `rgba(0, 242, 255, ${alpha * 0.7})`) // 提升锁定特效亮度
    gradient.addColorStop(0.5, `rgba(0, 100, 255, ${alpha * 0.4})`)
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)')
    
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.fill()

    // 2. 上升的小气泡
    const bubbleCount = 3
    for (let i = 0; i < bubbleCount; i++) {
        const t = (1 - alpha + i * 0.3) % 1
        const bx = cx + Math.sin(t * 10 + i) * 10
        const by = cy - t * BLOCK_SIZE * 2
        const bAlpha = alpha * (1 - t)
        
        ctx.beginPath()
        ctx.arc(bx, by, 2, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 255, 255, ${bAlpha * 0.8})`
        ctx.fill()
    }

    ctx.restore()
}

export function drawAbyssStyle(ctx, matrix, offset, blockSize, filter) {
    // 深海配色方案：极高饱和度的青蓝色系
    const abyssPalette = {
        1: '#00ffff', // I - 亮青
        2: '#0088ff', // J - 蔚蓝
        3: '#00ccff', // L - 天蓝
        4: '#00ffaa', // O - 碧绿
        5: '#0066ff', // S - 钴蓝
        6: '#4400ff', // T - 靛蓝
        7: '#00bbff'  // Z - 浅蓝
    }

    const time = Date.now() / 1000
    // 获取外部传入的透明度（用于支持投影 GHOST_ALPHA）
    const baseAlpha = ctx.globalAlpha

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const baseColor = abyssPalette[value % 8] || '#00f2ff'
                const cx = px + blockSize / 2
                const cy = py + blockSize / 2

                ctx.save()
                
                // 1. 基础通透层 (深色玻璃感)
                ctx.globalAlpha = baseAlpha * 0.6
                ctx.fillStyle = 'rgba(0, 20, 50, 0.9)'
                
                // 绘制带圆角的方块
                const r = 2
                ctx.beginPath()
                ctx.moveTo(px + r, py)
                ctx.lineTo(px + blockSize - r, py)
                ctx.quadraticCurveTo(px + blockSize, py, px + blockSize, py + r)
                ctx.lineTo(px + blockSize, py + blockSize - r)
                ctx.quadraticCurveTo(px + blockSize, py + blockSize, px + blockSize - r, py + blockSize)
                ctx.lineTo(px + r, py + blockSize)
                ctx.quadraticCurveTo(px, py + blockSize, px, py + blockSize - r)
                ctx.lineTo(px, py + r)
                ctx.quadraticCurveTo(px, py, px + r, py)
                ctx.fill()

                // 2. 内部流动感 (Additive Blending)
                ctx.globalCompositeOperation = 'screen'
                ctx.globalAlpha = baseAlpha * 0.9
                
                // 动态内部光晕 (亮度调整为锁定特效峰值的一半左右)
                const pulse = Math.sin(time * 2 + x * 0.3 + y * 0.5) * 0.1 + 0.5
                const innerGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, blockSize * 0.8)
                innerGrad.addColorStop(0, hexToRgba(baseColor, 1.0 * pulse))
                innerGrad.addColorStop(0.5, hexToRgba(baseColor, 0.3 * pulse))
                innerGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
                
                ctx.fillStyle = innerGrad
                ctx.fillRect(px, py, blockSize, blockSize)

                // 3. 3D 玻璃厚度感 (折射边框)
                // 顶部和左侧极亮高光 (模拟光线从上方射入水下)
                ctx.strokeStyle = `rgba(255, 255, 255, ${baseAlpha * 0.6})`
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(px + 2, py + blockSize - 4)
                ctx.lineTo(px + 2, py + 2)
                ctx.lineTo(px + blockSize - 4, py + 2)
                ctx.stroke()

                // 底部和右侧深蓝折射
                ctx.strokeStyle = hexToRgba(baseColor, baseAlpha * 0.8)
                ctx.lineWidth = 2
                ctx.beginPath()
                ctx.moveTo(px + 4, py + blockSize - 2)
                ctx.lineTo(px + blockSize - 2, py + blockSize - 2)
                ctx.lineTo(px + blockSize - 2, py + 4)
                ctx.stroke()

                // 4. 内部微粒 (模拟深海悬浮物)
                ctx.fillStyle = '#fff'
                ctx.globalAlpha = baseAlpha * 0.4
                for (let i = 0; i < 2; i++) {
                    const seed = (x * 13 + y * 7 + i * 100)
                    const mx = px + (Math.sin(time * 0.5 + seed) * 0.4 + 0.5) * blockSize
                    const my = py + (Math.cos(time * 0.7 + seed) * 0.4 + 0.5) * blockSize
                    ctx.beginPath()
                    ctx.arc(mx, my, 0.8, 0, Math.PI * 2)
                    ctx.fill()
                }

                // 5. 表面折射光斑 (Caustics)
                const causticAlpha = (Math.sin(time + x + y) * 0.5 + 0.5) * 0.2 * baseAlpha
                ctx.fillStyle = `rgba(255, 255, 255, ${causticAlpha})`
                ctx.beginPath()
                ctx.moveTo(px + blockSize * 0.1, py + blockSize * 0.1)
                ctx.lineTo(px + blockSize * 0.9, py + blockSize * 0.2)
                ctx.lineTo(px + blockSize * 0.2, py + blockSize * 0.5)
                ctx.fill()

                ctx.restore()
            }
        })
    })
}
