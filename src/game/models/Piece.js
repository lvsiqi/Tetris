/**
 * Piece - 俄罗斯方块模型
 *
 * 支持现代重力系统的双坐标设计：
 * - x: 整数 X 坐标（左右移动保持整数）
 * - y: 整数 Y 坐标（用于碰撞检测和渲染）
 * - floatY: 浮点 Y 坐标（用于连续重力计算）
 *
 * 渲染时使用整数 y，物理计算时使用 floatY
 */
export class Piece {
    constructor(type, matrix, x, y) {
        this.type = type
        this.matrix = matrix
        this.x = x

        // 双 Y 坐标系统
        this._intY = y          // 整数 Y（用于碰撞检测和渲染）
        this._floatY = y        // 浮点 Y（用于连续重力）

        this.rotation = 0
        this.lockResetCount = 0
        this.lowestY = 0        // 记录最低到达位置（用于锁定重置判断）
        this.lastKickIndex = 0  // 最后一次成功的墙踢索引
    }

    /**
     * 整数 Y 坐标（getter）
     * 向后兼容：现有代码仍可使用 piece.y
     */
    get y() {
        return this._intY
    }

    /**
     * 整数 Y 坐标（setter）
     * 同时更新 floatY 保持同步
     */
    set y(value) {
        this._intY = Math.floor(value)
        // 如果直接设置 y，同步更新 floatY（保持整数边界）
        this._floatY = this._intY
    }

    /**
     * 浮点 Y 坐标（getter）
     */
    get floatY() {
        return this._floatY
    }

    /**
     * 浮点 Y 坐标（setter）
     * 自动更新整数 Y
     */
    set floatY(value) {
        this._floatY = value
        this._intY = Math.floor(value)
    }

    /**
     * 获取亚格偏移量（0-1 之间）
     * 用于亚像素渲染
     */
    get subGridOffset() {
        return this._floatY - this._intY
    }

    /**
     * 检查是否到达新的最低点
     * 用于锁定延迟重置判断
     * @returns {boolean} 是否创造新低点
     */
    checkNewLowest() {
        if (this._intY > this.lowestY) {
            this.lowestY = this._intY
            return true
        }
        return false
    }

    /**
     * 重置锁定计数器（当到达新低点时调用）
     */
    resetLockCount() {
        this.lockResetCount = 0
    }

    /**
     * 增加锁定重置计数
     * @param {number} max - 最大重置次数
     * @returns {boolean} 是否还可以继续重置
     */
    incrementLockReset(max) {
        if (this.lockResetCount < max) {
            this.lockResetCount++
            return true
        }
        return false
    }

    /**
     * 克隆当前方块
     * @returns {Piece} 新的方块实例
     */
    clone() {
        const p = new Piece(this.type, this.matrix.map(row => [...row]), this.x, this._intY)
        p._floatY = this._floatY
        p.rotation = this.rotation
        p.lockResetCount = this.lockResetCount
        p.lowestY = this.lowestY
        p.lastKickIndex = this.lastKickIndex
        return p
    }

    /**
     * 重置位置（生成新方块或交换 Hold 时使用）
     * @param {number} x - X 坐标
     * @param {number} y - Y 坐标
     */
    resetPosition(x, y) {
        this.x = x
        this._intY = y
        this._floatY = y
        this.rotation = 0
        this.lockResetCount = 0
        this.lowestY = y
        this.lastKickIndex = 0
    }

    /**
     * 获取方块的边界框
     * @returns {Object} { minX, maxX, minY, maxY }
     */
    getBoundingBox() {
        let minX = this.matrix[0].length, maxX = 0
        let minY = this.matrix.length, maxY = 0

        for (let r = 0; r < this.matrix.length; r++) {
            for (let c = 0; c < this.matrix[r].length; c++) {
                if (this.matrix[r][c] !== 0) {
                    minX = Math.min(minX, c)
                    maxX = Math.max(maxX, c)
                    minY = Math.min(minY, r)
                    maxY = Math.max(maxY, r)
                }
            }
        }

        return {
            minX: this.x + minX,
            maxX: this.x + maxX,
            minY: this._intY + minY,
            maxY: this._intY + maxY
        }
    }
}
