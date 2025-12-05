import { COLS, ROWS } from '../config/constants'

export class CollisionDetector {
    static check(board, matrix, x, y) {
        for (let r = 0; r < matrix.length; ++r) {
            for (let c = 0; c < matrix[r].length; ++c) {
                if (matrix[r][c] !== 0) {
                    const ny = r + y
                    const nx = c + x
                    
                    // 1. 底部越界检查
                    if (ny >= ROWS) return true
                    
                    // 2. 左右墙壁越界检查
                    if (nx < 0 || nx >= COLS) return true
                    
                    // 3. 堆叠碰撞检查
                    if (ny >= 0 && board[ny][nx] !== 0) return true
                }
            }
        }
        return false
    }
    
    static isImmobile(board, piece) {
        // Check if the piece is stuck (cannot move Left, Right, or Up)
        const moves = [
            {x: -1, y: 0}, // Left
            {x: 1, y: 0},  // Right
            {x: 0, y: -1}  // Up
        ]
        
        return moves.every(dir => {
            return CollisionDetector.check(board, piece.matrix, piece.x + dir.x, piece.y + dir.y)
        })
    }
}
