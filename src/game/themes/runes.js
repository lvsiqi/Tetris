import { getRenderColor } from '../utils/BlockBehavior'

export function drawRunesStyle(ctx, matrix, offset, blockSize, filter) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                ctx.save() // 隔离状态
                // 检测是否为投影
                const isGhost = ctx.globalAlpha < 0.9

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // 岩石底色
                ctx.fillStyle = '#4a4a4a'
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // 岩石纹理 (随机裂纹)
                ctx.strokeStyle = '#333'
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo(px + Math.random()*blockSize, py)
                ctx.lineTo(px + Math.random()*blockSize, py + blockSize)
                ctx.stroke()
                
                // 发光符文 (简化为几何图形)
                // 投影时移除发光效果
                ctx.shadowBlur = isGhost ? 0 : 5
                ctx.shadowColor = color
                ctx.strokeStyle = color
                ctx.lineWidth = 2
                
                const cx = px + blockSize/2
                const cy = py + blockSize/2
                const r = blockSize/4
                
                ctx.beginPath()
                // 随机画圆、方或三角作为符文
                const type = (x + y) % 3
                if (type === 0) ctx.arc(cx, cy, r, 0, Math.PI*2)
                else if (type === 1) ctx.strokeRect(cx-r, cy-r, r*2, r*2)
                else {
                    ctx.moveTo(cx, cy-r); ctx.lineTo(cx+r, cy+r); ctx.lineTo(cx-r, cy+r); ctx.closePath()
                }
                ctx.stroke()
                
                ctx.restore() // 恢复状态
            }
        })
    })
}
