/**
 * GravitySystem - 现代重力物理系统
 *
 * 实现 TETR.IO 风格的连续重力机制：
 * - 亚格坐标（浮点 Y 坐标）
 * - 基于 G 值的重力系统（G = 行数/帧）
 * - 平滑的速度曲线
 * - 软降加速
 * - 与锁定延迟系统协同
 *
 * 重力单位说明：
 * - G = 1/60 表示每帧下落 1/60 格，即 1 秒下落 1 格
 * - G = 1 表示每帧下落 1 格（1G 模式）
 * - G = 20 表示每帧下落 20 格（20G 瞬落模式）
 */

import { ROWS } from '../config/constants'
import { GRAVITY_CURVE, SOFT_DROP_MULTIPLIER, SOFT_DROP_MIN_GRAVITY } from '../config/config'

// 标准帧时间（用于归一化）
const FRAME_TIME = 1000 / 60  // 16.67ms

export class GravitySystem {
    constructor() {
        // 浮点 Y 坐标
        this.floatY = 0

        // 当前等级（用于查表）
        this.level = 1

        // 软降状态
        this.isSoftDropping = false

        // 回调函数
        this.onCrossGridLine = null  // 当跨过格线时触发
        this.onLand = null           // 当触底时触发

        // 统计信息
        this.totalDropDistance = 0
    }

    /**
     * 重置重力系统
     * @param {number} startY - 起始 Y 坐标
     */
    reset(startY = 0) {
        this.floatY = startY
        this.isSoftDropping = false
        this.totalDropDistance = 0
    }

    /**
     * 设置当前等级
     * @param {number} level - 游戏等级 (1-20)
     */
    setLevel(level) {
        this.level = Math.max(1, Math.min(level, GRAVITY_CURVE.length))
    }

    /**
     * 获取当前重力值 (G)
     * @returns {number} 重力值（行/帧）
     */
    getGravity() {
        const index = Math.min(this.level - 1, GRAVITY_CURVE.length - 1)
        return GRAVITY_CURVE[index]
    }

    /**
     * 获取当前有效重力（考虑软降）
     * @returns {number} 实际重力值
     */
    getEffectiveGravity() {
        const baseGravity = this.getGravity()
        if (this.isSoftDropping) {
            // 软降时使用较大值：要么是基础重力 x 倍率，要么是最小软降速度
            // 这确保了低等级软降也足够快
            return Math.max(baseGravity * SOFT_DROP_MULTIPLIER, SOFT_DROP_MIN_GRAVITY)
        }
        return baseGravity
    }

    /**
     * 开始软降
     */
    startSoftDrop() {
        this.isSoftDropping = true
    }

    /**
     * 停止软降
     */
    stopSoftDrop() {
        this.isSoftDropping = false
    }

    /**
     * 更新重力（核心方法）
     * @param {number} dt - 时间增量（毫秒）
     * @param {Function} collisionCheck - 碰撞检测函数 (gridY) => boolean
     * @returns {Object} 更新结果 { moved: boolean, landed: boolean, gridY: number }
     */
    update(dt, collisionCheck) {
        const previousGridY = Math.floor(this.floatY)

        // 计算重力增量（归一化到标准帧时间）
        const G = this.getEffectiveGravity()
        const gravityDelta = G * (dt / FRAME_TIME)

        // 应用重力
        this.floatY += gravityDelta
        this.totalDropDistance += gravityDelta

        // 检测是否跨过格线
        const newGridY = Math.floor(this.floatY)

        if (newGridY > previousGridY) {
            // 逐格检测碰撞（处理高速下落跨越多格的情况）
            for (let checkY = previousGridY + 1; checkY <= newGridY; checkY++) {
                if (collisionCheck(checkY)) {
                    // 碰撞发生，回退到上一个有效位置
                    this.floatY = checkY - 1 + 0.9999  // 略低于下一格，避免浮点误差

                    return {
                        moved: checkY - 1 > previousGridY,
                        landed: true,
                        gridY: checkY - 1,
                        crossedLines: checkY - 1 - previousGridY
                    }
                }
            }

            // 没有碰撞，触发跨格回调
            this.onCrossGridLine?.(newGridY, previousGridY)

            return {
                moved: true,
                landed: false,
                gridY: newGridY,
                crossedLines: newGridY - previousGridY
            }
        }

        // 没有跨过格线，检查当前位置是否已着地
        const isLanded = collisionCheck(previousGridY + 1)

        return {
            moved: false,
            landed: isLanded,
            gridY: previousGridY,
            crossedLines: 0
        }
    }

    /**
     * 强制移动到指定 Y 坐标（用于硬降、生成新方块等）
     * @param {number} y - 目标 Y 坐标
     */
    setY(y) {
        this.floatY = y
    }

    /**
     * 获取当前整数 Y 坐标（用于渲染和碰撞检测）
     * @returns {number} 整数 Y 坐标
     */
    getGridY() {
        return Math.floor(this.floatY)
    }

    /**
     * 获取当前浮点 Y 坐标
     * @returns {number} 浮点 Y 坐标
     */
    getFloatY() {
        return this.floatY
    }

    /**
     * 获取亚格偏移量（用于亚像素渲染，0-1 之间）
     * @returns {number} 亚格偏移
     */
    getSubGridOffset() {
        return this.floatY - Math.floor(this.floatY)
    }

    /**
     * 手动下移一格（用于传统软降兼容）
     * @param {Function} collisionCheck - 碰撞检测函数
     * @returns {Object} 移动结果
     */
    dropOneRow(collisionCheck) {
        const currentGridY = this.getGridY()
        const nextGridY = currentGridY + 1

        if (collisionCheck(nextGridY)) {
            // 无法下移，已着地
            this.floatY = currentGridY + 0.9999
            return { moved: false, landed: true, gridY: currentGridY }
        }

        // 成功下移一格
        this.floatY = nextGridY
        this.totalDropDistance += 1

        return {
            moved: true,
            landed: collisionCheck(nextGridY + 1),
            gridY: nextGridY
        }
    }

    /**
     * 计算硬降距离
     * @param {Function} collisionCheck - 碰撞检测函数
     * @returns {number} 可下落的格数
     */
    calculateHardDropDistance(collisionCheck) {
        const startY = this.getGridY()
        let distance = 0

        while (!collisionCheck(startY + distance + 1) && startY + distance + 1 < ROWS) {
            distance++
        }

        return distance
    }

    /**
     * 执行硬降
     * @param {Function} collisionCheck - 碰撞检测函数
     * @returns {Object} 硬降结果
     */
    hardDrop(collisionCheck) {
        const startY = this.getGridY()
        const distance = this.calculateHardDropDistance(collisionCheck)
        const targetY = startY + distance

        this.floatY = targetY + 0.9999  // 落到底部
        this.totalDropDistance += distance

        return {
            startY,
            endY: targetY,
            distance,
            landed: true
        }
    }

    /**
     * 获取等级对应的下落间隔（兼容旧系统）
     * @returns {number} 下落间隔（毫秒）
     */
    getDropIntervalMs() {
        const G = this.getGravity()
        if (G >= 1) {
            // 1G 及以上，使用最小间隔
            return FRAME_TIME / G
        }
        // G < 1 时，计算每格需要的毫秒数
        return FRAME_TIME / G
    }

    /**
     * 获取统计信息
     * @returns {Object} 统计数据
     */
    getStats() {
        return {
            floatY: this.floatY,
            gridY: this.getGridY(),
            level: this.level,
            gravity: this.getGravity(),
            effectiveGravity: this.getEffectiveGravity(),
            isSoftDropping: this.isSoftDropping,
            totalDropDistance: this.totalDropDistance
        }
    }
}
