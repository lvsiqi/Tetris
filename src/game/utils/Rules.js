import { JLSTZ_KICKS, I_KICKS, KICKS_180, SZI_180_KICKS, COLS, ROWS } from '../config/constants'
import { CollisionDetector } from './CollisionDetector'

export class Rules {
    static getKicks(type, oldRotation, newRotation) {
        const key = `${oldRotation}-${newRotation}`
        let kicks = null
        
        // 180 Rotate (diff is 2 or -2)
        if (Math.abs(newRotation - oldRotation) === 2) {
            if (type === 4 || type === 8) { // O and Bomb
                kicks = [[0,0]]
            } else if (type === 1 || type === 5 || type === 7) { // I, S, Z
                kicks = SZI_180_KICKS[key]
            } else { // J, L, T
                kicks = KICKS_180[key]
            }
        } else if (type === 1) { // I
            kicks = I_KICKS[key]
        } else if (type === 4 || type === 8) { // O and Bomb
            kicks = [[0,0]]
        } else { // J, L, S, T, Z
            kicks = JLSTZ_KICKS[key]
        }
        
        return kicks || [[0,0]]
    }
    
    static checkTSpin(board, piece, lastMoveWasRotate, lastMoveWasRotate180) {
        if (piece.type !== 6) return false // 6 is T
        if (!lastMoveWasRotate) return false
        
        const { x, y, rotation } = piece
        // T-Piece 3x3 matrix corners relative to top-left (x,y)
        const corners = [
            {x: 0, y: 0}, // Top-Left
            {x: 2, y: 0}, // Top-Right
            {x: 0, y: 2}, // Bottom-Left
            {x: 2, y: 2}  // Bottom-Right
        ]
        
        let occupied = 0
        const occupiedCorners = []
        corners.forEach((c, index) => {
            const bx = x + c.x
            const by = y + c.y
            if (bx < 0 || bx >= COLS || by >= ROWS || (by >= 0 && board[by][bx] !== 0)) {
                occupied++
                occupiedCorners[index] = true
            } else {
                occupiedCorners[index] = false
            }
        })
        
        if (occupied < 3) return false

        if (lastMoveWasRotate180) return 't-spin'
        if (piece.lastKickIndex === 4) return 't-spin'

        const frontCornersMap = {
            0: [0, 1],
            1: [1, 3],
            2: [3, 2],
            3: [2, 0]
        }
        
        const frontIndices = frontCornersMap[rotation]
        const frontOccupiedCount = (occupiedCorners[frontIndices[0]] ? 1 : 0) + (occupiedCorners[frontIndices[1]] ? 1 : 0)

        // 标准 SRS 判定：
        // - 前方两个角都被占用 → 正规 T-spin
        // - 前方只有一个角被占用（加上后方至少一个被占用达到3角条件）→ T-spin Mini
        if (frontOccupiedCount === 2) {
            return 't-spin'
        } else {
            return 't-spin-mini'
        }
    }

    /**
     * 统一计算锁定时的 Spin 类型。
     * - T：优先使用 3-corner 判定；不满足但 immobile 时按 All-Mini+ 记作 Mini
     * - 其他方块：旋转后 immobile 记作对应方块的 all-spin
     */
    static getSpinLabel(board, piece, lastMoveWasRotate, lastMoveWasRotate180) {
        if (!lastMoveWasRotate) return null

        const tSpin = Rules.checkTSpin(board, piece, lastMoveWasRotate, lastMoveWasRotate180)
        if (tSpin) return tSpin

        if (!CollisionDetector.isImmobile(board, piece)) return null

        if (piece.type === 6) return 't-spin-mini'

        const typeNames = [null, 'i', 'j', 'l', 'o', 's', 't', 'z', 'bomb']
        return (typeNames[piece.type] || 'all') + '-spin'
    }
}
