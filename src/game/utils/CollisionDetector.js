import { COLS, ROWS } from '../config/constants'

/**
 * CollisionDetector - 碰撞检测工具类
 *
 * 支持现代重力系统的碰撞检测：
 * - 整数坐标碰撞检测（传统方式）
 * - 浮点坐标转换后的碰撞检测
 * - 连续碰撞检测（用于高速下落）
 */
export class CollisionDetector {
    /**
     * 检测碰撞（核心方法）
     * @param {Array} board - 游戏棋盘
     * @param {Array} matrix - 方块矩阵
     * @param {number} x - X 坐标（整数）
     * @param {number} y - Y 坐标（整数或浮点，会自动取整）
     * @returns {boolean} 是否碰撞
     */
    static check(board, matrix, x, y) {
        // 确保使用整数坐标
        const intY = Math.floor(y)

        for (let r = 0; r < matrix.length; ++r) {
            for (let c = 0; c < matrix[r].length; ++c) {
                if (matrix[r][c] !== 0) {
                    const ny = r + intY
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

    /**
     * 检测方块是否无法移动（用于 All-Spin 检测）
     * @param {Array} board - 游戏棋盘
     * @param {Object} piece - 方块对象
     * @returns {boolean} 是否无法移动
     */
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

    /**
     * 计算方块可下落的最大距离（用于硬降和 Ghost）
     * @param {Array} board - 游戏棋盘
     * @param {Array} matrix - 方块矩阵
     * @param {number} x - X 坐标
     * @param {number} startY - 起始 Y 坐标
     * @returns {number} 可下落的格数
     */
    static getDropDistance(board, matrix, x, startY) {
        const intStartY = Math.floor(startY)
        let distance = 0

        while (!CollisionDetector.check(board, matrix, x, intStartY + distance + 1)) {
            distance++
            // 安全限制，防止无限循环
            if (intStartY + distance >= ROWS) break
        }

        return distance
    }

    /**
     * 获取硬降目标 Y 坐标
     * @param {Array} board - 游戏棋盘
     * @param {Array} matrix - 方块矩阵
     * @param {number} x - X 坐标
     * @param {number} startY - 起始 Y 坐标
     * @returns {number} 目标 Y 坐标
     */
    static getHardDropY(board, matrix, x, startY) {
        const intStartY = Math.floor(startY)
        return intStartY + CollisionDetector.getDropDistance(board, matrix, x, startY)
    }

    /**
     * 检测连续下落过程中的碰撞（用于高速重力）
     * @param {Array} board - 游戏棋盘
     * @param {Array} matrix - 方块矩阵
     * @param {number} x - X 坐标
     * @param {number} fromY - 起始 Y 坐标（浮点）
     * @param {number} toY - 目标 Y 坐标（浮点）
     * @returns {Object} { collided: boolean, collisionY: number }
     */
    static checkContinuous(board, matrix, x, fromY, toY) {
        const fromIntY = Math.floor(fromY)
        const toIntY = Math.floor(toY)

        // 如果在同一格内，不需要检测中间碰撞
        if (fromIntY === toIntY) {
            return {
                collided: CollisionDetector.check(board, matrix, x, toIntY + 1),
                collisionY: toIntY
            }
        }

        // 逐格检测
        for (let y = fromIntY + 1; y <= toIntY; y++) {
            if (CollisionDetector.check(board, matrix, x, y)) {
                return {
                    collided: true,
                    collisionY: y - 1  // 返回碰撞前的位置
                }
            }
        }

        return {
            collided: false,
            collisionY: toIntY
        }
    }
}
