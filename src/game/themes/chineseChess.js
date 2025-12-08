import { getRenderColor } from '../utils/BlockBehavior'  
import { hexToRgba } from './utils'  
import { BLOCK_SIZE } from '../config/constants'  
  
  
// 棋子字符池  
const RED_CHARS = ['帅', '仕', '相', '車', '馬', '炮', '兵']  
const BLACK_CHARS = ['将', '士', '象', '車', '馬', '炮', '卒']  
  
  
export function drawChineseChessLock(ctx, effect) {  
    const life = Math.max(0, effect.life)  
      
    // 延长动画时间，使其更柔和 (0.5秒内)  
    if (life < 0.5) return  
  
  
    const x = effect.x * BLOCK_SIZE  
    const y = effect.y * BLOCK_SIZE  
    const cx = x + BLOCK_SIZE / 2  
    const cy = y + BLOCK_SIZE / 2  
    
    // 调整：减小内缩距离 (从 -2 改为 -0.5) 让棋子变大
    const r = BLOCK_SIZE / 2 - 0.5  
      
    ctx.save()  
      
    // 模拟“往下按压”的物理质感  
    // 通过绘制一个快速向下移动并消失的残影来实现  
      
    // progress: 0 (开始) -> 1 (结束)  
    const progress = (1 - life) / 0.5  
      
    // 偏移量: 从上方 3px 处落下归位，使用缓动函数使其更柔和  
    // easeOutQuad: t * (2 - t)  
    const ease = (1 - progress) * (1 - progress)  
    const yOffset = -3 * ease  
      
    // 绘制残影  
    // 使用半透明的木色，模拟运动模糊  
    ctx.globalAlpha = 0.4 * (1 - progress) // 透明度也降低一点  
    ctx.fillStyle = '#d39e60' // 与棋子主体一致的木色  
      
    ctx.beginPath()  
    ctx.arc(cx, cy + yOffset, r, 0, Math.PI*2)  
    ctx.fill()  
      
    // 边缘高光也跟随移动，增强立体运动感  
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)'  
    ctx.lineWidth = 1  
    ctx.beginPath()  
    ctx.arc(cx, cy + yOffset, r, 0, Math.PI*2)  
    ctx.stroke()  
      
    ctx.restore()  
}  
  
  
export function drawChineseChessStyle(ctx, matrix, offset, blockSize, filter) {  
    // 检测是否为幽灵方块 (透明度小于 0.9)  
    const isGhost = ctx.globalAlpha < 0.9  
  
  
    matrix.forEach((row, y) => {  
        row.forEach((value, x) => {  
            if (value !== 0) {  
                if (filter && !filter(value)) return  
  
  
                ctx.save() // 隔离状态，防止阴影泄露  
  
  
                const px = (x + offset.x) * blockSize  
                const py = (y + offset.y) * blockSize  
                const cx = px + blockSize / 2  
                const cy = py + blockSize / 2  
                
                // 调整：减小内缩距离 (从 -2 改为 -0.5) 让棋子空隙变小
                const r = blockSize / 2 - 0.5  
  
  
                if (!isGhost) {  
                    // 1. 棋子投影 (Drop Shadow) - 仅实体显示  
                    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'  
                    ctx.shadowBlur = 6  
                    ctx.shadowOffsetX = 3  
                    ctx.shadowOffsetY = 3  
                }  
  
  
                // 2. 棋子主体 (Body)  
                if (isGhost) {  
                    // 幽灵方块：使用简单的单色填充，避免多层叠加导致不透明  
                    ctx.fillStyle = 'rgba(222, 184, 135, 0.3)' // 淡淡的木色  
                    ctx.beginPath()  
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)  
                    ctx.fill()  
                      
                    // 幽灵方块描边  
                    ctx.strokeStyle = 'rgba(160, 82, 45, 0.5)'  
                    ctx.lineWidth = 1  
                    ctx.beginPath()  
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)  
                    ctx.stroke()  
                } else {  
                    // 实体方块：完整木纹渲染  
                    const woodGrad = ctx.createRadialGradient(cx - r*0.4, cy - r*0.4, r*0.1, cx, cy, r)  
                    woodGrad.addColorStop(0, '#fff5e6')   // 高光点 (更亮)  
                    woodGrad.addColorStop(0.3, '#eebb88') // 浅木色  
                    woodGrad.addColorStop(0.8, '#d39e60') // 深木色  
                    woodGrad.addColorStop(1, '#a06d3e')   // 边缘深褐色  
                      
                    ctx.fillStyle = woodGrad  
                    ctx.beginPath()  
                    ctx.arc(cx, cy, r, 0, Math.PI * 2)  
                    ctx.fill()  
                }  
                  
                ctx.shadowColor = 'transparent'  
                ctx.shadowBlur = 0  
                ctx.shadowOffsetX = 0  
                ctx.shadowOffsetY = 0  
  
  
                if (!isGhost) {  
                    // 3. 表面光泽 (Gloss) - 顶部反光  
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'  
                    ctx.beginPath()  
                    ctx.ellipse(cx, cy - r*0.5, r*0.6, r*0.3, 0, 0, Math.PI*2)  
                    ctx.fill()  
  
  
                    // 4. 雕刻圆环 (Groove) - 增加立体感  
                    // 凹槽底部 (深色)  
                    ctx.strokeStyle = 'rgba(80, 40, 10, 0.4)'  
                    ctx.lineWidth = 2  
                    ctx.beginPath()  
                    ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2)  
                    ctx.stroke()  
                    // 凹槽边缘 (亮色)  
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)'  
                    ctx.lineWidth = 1  
                    ctx.beginPath()  
                    ctx.arc(cx, cy, r * 0.8 + 1, 0, Math.PI * 2)  
                    ctx.stroke()  
  
  
                    // 5. 侧面高光 (Rim Light)  
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'  
                    ctx.lineWidth = 1  
                    ctx.beginPath()  
                    ctx.arc(cx, cy, r - 0.5, Math.PI, Math.PI * 1.5)  
                    ctx.stroke()  
                } else {  
                    // 幽灵方块：简化的圆环  
                    ctx.strokeStyle = 'rgba(160, 82, 45, 0.3)'  
                    ctx.lineWidth = 1  
                    ctx.beginPath()  
                    ctx.arc(cx, cy, r * 0.8, 0, Math.PI * 2)  
                    ctx.stroke()  
                }  
  
  
                // 6. 文字 (Text)  
                // 根据坐标生成伪随机字符  
                // 修正：为了让幽灵方块(Ghost)和实体方块(Entity)的文字保持一致，  
                // 计算随机数时不能依赖 offset.y (因为幽灵方块的 y 不同)，  
                // 只能依赖 offset.x (水平位置相同) 和 矩阵内部坐标 (x, y)。  
                const globalX = x + offset.x  
                // const globalY = y + offset.y // 移除对 globalY 的依赖  
                  
                let char, charColor  
                if (value <= 4) { // 红方 (Red)  
                    // 使用 globalX 和 矩阵内部 y 作为种子  
                    // Fix: globalX 可能是小数 (在预览区域居中时)，导致索引为小数，取数组得到 undefined  
                    // 需要 Math.floor 取整  
                    const index = Math.floor(Math.abs((globalX * 7 + y * 13))) % RED_CHARS.length  
                    char = RED_CHARS[index]  
                    charColor = '#c0392b'  
                } else if (value <= 7) { // 黑方 (Black)  
                    const index = Math.floor(Math.abs((globalX * 11 + y * 17))) % BLACK_CHARS.length  
                    char = BLACK_CHARS[index]  
                    charColor = '#2c3e50'  
                } else { // 炸弹 (Bomb)  
                    char = '雷'  
                    charColor = '#8e44ad'  
                }  
                
                // 调整：字体从 0.55 改为 0.62，适配更大的棋子
                ctx.font = `bold ${blockSize * 0.62}px "KaiTi", "楷体", serif`  
                ctx.textAlign = 'center'  
                ctx.textBaseline = 'middle'  
                  
                if (!isGhost) {  
                    // 文字凹陷效果 (Engraved Effect)  
                    // 先画深色阴影 (右下)  
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'  
                    ctx.fillText(char, cx + 1, cy + 1)  
                }  
                  
                // 再画文字本体  
                ctx.fillStyle = charColor  
                // 修正垂直居中：楷体在某些系统下可能偏上，微调 +1px  
                ctx.fillText(char, cx, cy + 1)  
  
  
                ctx.restore() // 恢复状态  
            }  
        })  
    })  
}