import { getRenderColor } from '../utils/BlockBehavior'
import { hexToRgba } from './utils'
import { BLOCK_SIZE } from '../config/constants'

export function drawCircuitLock(ctx, effect) {
    const alpha = Math.max(0, effect.life)
    const x = effect.x * BLOCK_SIZE
    const y = effect.y * BLOCK_SIZE
    const color = effect.color || '#0f0'

    // Circuit: 电流脉冲
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    
    // 从中心向四周发射电流
    const cx = x + BLOCK_SIZE / 2
    const cy = y + BLOCK_SIZE / 2
    const maxDist = BLOCK_SIZE * 0.8
    const currentDist = (1 - alpha) * maxDist
    
    ctx.strokeStyle = hexToRgba(color, alpha)
    ctx.lineWidth = 2
    
    // 十字电流
    ctx.beginPath()
    ctx.moveTo(cx - currentDist, cy); ctx.lineTo(cx + currentDist, cy)
    ctx.moveTo(cx, cy - currentDist); ctx.lineTo(cx, cy + currentDist)
    ctx.stroke()
    
    // 节点闪光
    if (alpha > 0.5) {
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(cx, cy, 3, 0, Math.PI * 2)
        ctx.fill()
    }
    
    ctx.restore()
}

export function drawCircuitStyle(ctx, matrix, offset, blockSize, filter) {
    // Fix: Reset shadow properties to prevent artifacts on the first block
    // if the context has residual shadow state from previous operations.
    ctx.shadowBlur = 0
    ctx.shadowColor = 'transparent'
    
    // Check if we are drawing a ghost piece
    const isGhost = ctx.globalAlpha < 0.9;

    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                if (filter && !filter(value)) return

                // Use save/restore for each block to ensure complete isolation of render state.
                // This fixes issues on some mobile devices where state leakage (like shadowBlur)
                // causes the first block to render incorrectly (e.g., too dark or with artifacts).
                ctx.save()

                const px = (x + offset.x) * blockSize
                const py = (y + offset.y) * blockSize
                const color = getRenderColor(value)

                // Reset critical properties inside the isolated state
                ctx.shadowBlur = 0
                ctx.shadowColor = 'transparent'
                ctx.lineWidth = 1

                // 1. PCB Background (Brighter Green/Black)
                // 恢复原始背景色，让 globalAlpha 控制透明度
                ctx.fillStyle = '#1a3a1a' 
                ctx.fillRect(px, py, blockSize, blockSize)
                
                // Border
                ctx.strokeStyle = '#2a4a2a' 
                ctx.strokeRect(px, py, blockSize, blockSize)

                // 2. Traces (using block color)
                // 恢复原始颜色设置
                ctx.strokeStyle = color
                ctx.fillStyle = color
                ctx.lineWidth = 2
                
                // Pseudo-random pattern based on position
                // Fix: Use prime numbers to ensure both x and y affect the seed
                const seed = (x * 123 + y * 137) % 4
                const rotate = (x * 79 + y * 67) % 4 // Add rotation variation
                
                const cx = px + blockSize / 2
                const cy = py + blockSize / 2
                const r = 3

                // Helper to rotate points around center
                const rotatePoint = (px, py, angle) => {
                    if (angle === 0) return { x: px, y: py }
                    const dx = px - cx
                    const dy = py - cy
                    let nx, ny
                    if (angle === 1) { nx = -dy; ny = dx }      // 90 deg
                    else if (angle === 2) { nx = -dx; ny = -dy } // 180 deg
                    else { nx = dy; ny = -dx }                   // 270 deg
                    return { x: cx + nx, y: cy + ny }
                }

                // Draw Lines
                ctx.beginPath()
                
                // Define base shapes (relative to center/edges)
                // Top: (cx, py), Right: (px+blockSize, cy), Bottom: (cx, py+blockSize), Left: (px, cy)
                const top = { x: cx, y: py }
                const right = { x: px + blockSize, y: cy }
                const bottom = { x: cx, y: py + blockSize }
                const left = { x: px, y: cy }
                const center = { x: cx, y: cy }

                let points = []
                
                if (seed === 0) {
                    // L-shape: Center to Top & Right (Base)
                    points = [top, center, right]
                } else if (seed === 1) {
                    // Straight: Left to Right (Base)
                    points = [left, right]
                } else if (seed === 2) {
                    // T-shape: Left-Right-Down (Base)
                    // Draw as two lines: Left-Right and Center-Bottom
                    // We handle T-shape specially below to avoid complex polyline
                } else {
                    // Cross: Left-Right and Top-Bottom
                    // Handle specially
                }

                // Apply rotation and draw
                if (seed === 0) {
                    // L-shape
                    const p1 = rotatePoint(points[0].x, points[0].y, rotate)
                    const p2 = center // Center doesn't move
                    const p3 = rotatePoint(points[2].x, points[2].y, rotate)
                    ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y)
                } else if (seed === 1) {
                    // Straight
                    // Rotate 0/2: Horizontal, 1/3: Vertical
                    if (rotate % 2 === 0) {
                        ctx.moveTo(px, cy); ctx.lineTo(px + blockSize, cy)
                    } else {
                        ctx.moveTo(cx, py); ctx.lineTo(cx, py + blockSize)
                    }
                } else if (seed === 2) {
                    // T-shape
                    // Base: Left-Right (Horizontal) + Center-Bottom
                    // Rotate 0: T pointing Down
                    // Rotate 1: T pointing Left
                    // Rotate 2: T pointing Up
                    // Rotate 3: T pointing Right
                    
                    // Draw main bar
                    if (rotate % 2 === 0) { // Horizontal bar
                        ctx.moveTo(px, cy); ctx.lineTo(px + blockSize, cy)
                    } else { // Vertical bar
                        ctx.moveTo(cx, py); ctx.lineTo(cx, py + blockSize)
                    }
                    
                    // Draw stem
                    const stemEnd = rotate === 0 ? bottom :
                                   rotate === 1 ? left :
                                   rotate === 2 ? top : right
                    ctx.moveTo(cx, cy); ctx.lineTo(stemEnd.x, stemEnd.y)
                    
                } else {
                    // Cross (Rotation doesn't change shape, but we keep it for consistency)
                    ctx.moveTo(px, cy); ctx.lineTo(px + blockSize, cy)
                    ctx.moveTo(cx, py); ctx.lineTo(cx, py + blockSize)
                }
                
                ctx.stroke()
                
                // Glow for lines (Only if not ghost)
                if (!isGhost) {
                    ctx.shadowBlur = 5
                    ctx.shadowColor = color
                    ctx.stroke()
                }
                
                // Draw Node (Circle)
                ctx.beginPath()
                ctx.arc(cx, cy, r, 0, Math.PI * 2)
                ctx.fill()
                
                // Glow for node (Only if not ghost)
                if (!isGhost) {
                    ctx.shadowBlur = 5
                    ctx.shadowColor = color
                    ctx.fill()
                }
                
                ctx.restore()
            }
        })
    })
}
