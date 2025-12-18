import {
    BASE_DAMAGE,
    COMBO_CONFIG,
    BONUS,
    LIMITS,
    DIFFICULT_CLEARS,
    DEFAULT_OPTIONS
} from '../config/garbageConfig'

/**
 * 垃圾行系统 (Garbage System)
 *
 * 功能：
 * 1. 计算攻击伤害（基于 Tetr.io Multiplier Combo 系统）
 * 2. 管理垃圾行队列（接收、抵消、插入）
 * 3. 维护 Combo 和 B2B 状态
 * 4. 支持 B2B Charge (Surge) 机制
 *
 * 设计理念：
 * - 完全解耦：不依赖游戏引擎，纯数据处理
 * - 事件驱动：通过回调函数通信
 * - 易于测试：纯函数 + 清晰的状态管理
 * - 联机就绪：数据格式标准化，可直接序列化传输
 */
export class GarbageSystem {
    constructor(options = {}) {
        // 合并配置
        this.options = { ...DEFAULT_OPTIONS, ...options }

        // 状态管理
        this.reset()
    }

    /**
     * 重置所有状态
     */
    reset() {
        // 垃圾行队列：[{amount, holeColumn, fromPlayer, timestamp}]
        this.pendingGarbage = []

        // Combo 计数器（连续消行次数 - 1）
        this.combo = 0

        // B2B 状态
        this.b2bLevel = 0              // B2B 等级
        this.b2bCharge = 0             // Surge 充能状态 (0: 未充能, 1: 已充能)
        this.lastClearWasDifficult = false

        // 统计数据
        this.stats = {
            totalSent: 0,         // 总发送攻击
            totalReceived: 0,     // 总接收垃圾行
            totalCancelled: 0,    // 总抵消攻击
            maxCombo: 0,          // 最大 Combo
            maxB2B: 0,            // 最大 B2B
            tetrisCount: 0,       // Tetris 次数
            tSpinCount: 0,        // T-Spin 次数
            perfectClearCount: 0  // Perfect Clear 次数
        }
    }

    /**
     * 计算攻击伤害
     *
     * @param {Object} clearData - 消行数据
     * @param {number} clearData.rowCount - 消除行数 (0-4)
     * @param {string|null} clearData.spinType - 旋转类型 ('t-spin', 't-spin-mini', 'i-spin', etc.)
     * @param {boolean} clearData.isPerfectClear - 是否全清
     * @param {boolean} clearData.clearedGarbage - 是否消除了垃圾行
     *
     * @returns {Object} attack - 攻击详情
     * @returns {number} attack.damage - 总伤害（整数）
     * @returns {number} attack.sent - 实际发送（抵消后）
     * @returns {number} attack.cancelled - 抵消的垃圾行
     * @returns {string} attack.actionType - 动作类型
     * @returns {Object} attack.breakdown - 伤害分解
     */
    calculateAttack(clearData) {
        const { rowCount, spinType, isPerfectClear, clearedGarbage } = clearData

        // 1. 确定动作类型
        const actionType = this._getActionType(rowCount, spinType)

        // 2. 获取基础伤害
        let baseDamage = BASE_DAMAGE[actionType] || 0

        // 3. 判断是否 Difficult Clear
        const isDifficult = DIFFICULT_CLEARS.includes(actionType)

        // 4. Combo 加成
        let comboBonus = 0
        let comboMultiplier = 1.0

        if (this.options.mode === 'multiplier') {
            // Multiplier 模式: damage = base × (1 + 0.25 × combo)
            comboMultiplier = 1 + COMBO_CONFIG.MULTIPLIER * this.combo
            comboBonus = baseDamage * (comboMultiplier - 1)
        } else {
            // Classic 模式: damage = base + (0.5 × combo)
            comboBonus = COMBO_CONFIG.CLASSIC * this.combo
        }

        let totalDamage = baseDamage * comboMultiplier

        // 5. B2B 加成
        let b2bBonus = 0
        if (isDifficult && this.b2bLevel > 0 && rowCount > 0) {
            b2bBonus = BONUS.B2B
            totalDamage += b2bBonus
        }

        // 6. Perfect Clear 奖励
        let pcBonus = 0
        if (isPerfectClear) {
            pcBonus = BONUS.PERFECT_CLEAR
            totalDamage += pcBonus
            this.stats.perfectClearCount++
        }

        // 7. 垃圾行清除奖励
        let garbageBonus = 0
        if (clearedGarbage && (isDifficult || rowCount === 4)) {
            garbageBonus = BONUS.GARBAGE_CLEAR
            totalDamage += garbageBonus
        }

        // 8. B2B Charge (Surge) 释放
        let surgeBonus = 0
        if (this.options.enableB2BCharge && this.b2bCharge > 0 && isDifficult) {
            surgeBonus = this.options.b2bChargePower +
                        (this.b2bLevel - this.options.b2bChargeStartAt)
            totalDamage += surgeBonus
            this.b2bCharge = 0 // 释放后重置
        }

        // 9. 取整
        const finalDamage = Math.floor(totalDamage)

        // 10. 抵消对方垃圾行
        const cancelled = this.cancelGarbage(finalDamage)
        const sent = finalDamage - cancelled

        // 11. 更新状态
        this._updateState(rowCount, isDifficult, actionType)

        // 12. 更新统计
        this.stats.totalSent += sent
        this.stats.totalCancelled += cancelled
        this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo)
        this.stats.maxB2B = Math.max(this.stats.maxB2B, this.b2bLevel)

        if (actionType === 'tetris') this.stats.tetrisCount++
        if (actionType.startsWith('t-spin')) this.stats.tSpinCount++

        // 13. 返回攻击详情
        return {
            damage: finalDamage,
            sent: sent,
            cancelled: cancelled,
            actionType: actionType,
            breakdown: {
                base: baseDamage,
                combo: this.combo,
                comboBonus: Math.floor(comboBonus),
                b2bLevel: this.b2bLevel,
                b2bBonus: b2bBonus,
                pcBonus: pcBonus,
                garbageBonus: garbageBonus,
                surgeBonus: surgeBonus
            },
            state: {
                combo: this.combo,
                b2bLevel: this.b2bLevel,
                b2bCharge: this.b2bCharge,
                isDifficult: isDifficult
            }
        }
    }

    /**
     * 接收垃圾行
     *
     * @param {number} amount - 垃圾行数量
     * @param {number} holeColumn - 洞口列（0-9）
     * @param {string} fromPlayer - 发送玩家ID
     * @returns {boolean} 是否成功接收
     */
    receiveGarbage(amount, holeColumn, fromPlayer = null) {
        if (amount <= 0) return false

        // 检查队列容量
        const currentTotal = this.getPendingAmount()
        if (currentTotal + amount > this.options.maxPendingGarbage) {
            // 超出容量，截断
            amount = this.options.maxPendingGarbage - currentTotal
            if (amount <= 0) return false
        }

        // 添加到队列
        this.pendingGarbage.push({
            amount: amount,
            holeColumn: holeColumn,
            fromPlayer: fromPlayer,
            timestamp: Date.now()
        })

        return true
    }

    /**
     * 抵消垃圾行
     *
     * @param {number} attackDamage - 攻击伤害
     * @returns {number} 实际抵消的垃圾行数
     */
    cancelGarbage(attackDamage) {
        let remaining = attackDamage
        let cancelled = 0

        // 从队列尾部开始抵消（后进先出）
        while (remaining > 0 && this.pendingGarbage.length > 0) {
            const lastGarbage = this.pendingGarbage[this.pendingGarbage.length - 1]

            if (remaining >= lastGarbage.amount) {
                // 完全抵消这条垃圾行
                remaining -= lastGarbage.amount
                cancelled += lastGarbage.amount
                this.pendingGarbage.pop()
            } else {
                // 部分抵消
                lastGarbage.amount -= remaining
                cancelled += remaining
                remaining = 0
            }
        }

        return cancelled
    }

    /**
     * 将垃圾行插入场地（生成垃圾行数据）
     * 注意：此方法不直接修改 Arena，仅返回数据
     *
     * @returns {Array} 垃圾行数组 [{amount, holeColumn}]
     */
    flushGarbage() {
        if (this.pendingGarbage.length === 0) return []

        // 计算总量并限制
        let totalLines = this.getPendingAmount()
        totalLines = Math.min(totalLines, this.options.maxFlushPerLock)

        // 生成垃圾行数据
        const garbageLines = []
        let remaining = totalLines

        for (const garbage of this.pendingGarbage) {
            if (remaining <= 0) break

            const lines = Math.min(remaining, garbage.amount)
            for (let i = 0; i < lines; i++) {
                garbageLines.push({
                    holeColumn: garbage.holeColumn,
                    fromPlayer: garbage.fromPlayer
                })
            }
            remaining -= lines
        }

        // 清空队列（实际使用中可能需要保留部分）
        this.pendingGarbage = []
        this.stats.totalReceived += totalLines

        return garbageLines
    }

    /**
     * 获取待接收垃圾行总数
     */
    getPendingAmount() {
        return this.pendingGarbage.reduce((sum, g) => sum + g.amount, 0)
    }

    /**
     * 获取垃圾行队列（用于 UI 显示）
     */
    getGarbageQueue() {
        return this.pendingGarbage.map(g => ({
            amount: g.amount,
            holeColumn: g.holeColumn,
            fromPlayer: g.fromPlayer
        }))
    }

    /**
     * 获取当前 Combo 乘数
     */
    getComboMultiplier() {
        if (this.options.mode === 'multiplier') {
            return 1 + COMBO_CONFIG.MULTIPLIER * this.combo
        } else {
            return 1 + COMBO_CONFIG.CLASSIC * this.combo
        }
    }

    /**
     * 获取统计数据
     */
    getStats() {
        return { ...this.stats }
    }

    /**
     * 导出状态（用于网络同步）
     */
    exportState() {
        return {
            combo: this.combo,
            b2bLevel: this.b2bLevel,
            b2bCharge: this.b2bCharge,
            pendingGarbage: this.pendingGarbage.map(g => ({
                amount: g.amount,
                holeColumn: g.holeColumn
            }))
        }
    }

    /**
     * 导入状态（用于网络同步）
     */
    importState(state) {
        this.combo = state.combo || 0
        this.b2bLevel = state.b2bLevel || 0
        this.b2bCharge = state.b2bCharge || 0
        this.pendingGarbage = state.pendingGarbage || []
    }

    // ==================== 内部方法 ====================

    /**
     * 确定动作类型
     */
    _getActionType(rowCount, spinType) {
        if (spinType) {
            return `${spinType}-${rowCount}`
        }

        const actions = ['single', 'double', 'triple', 'tetris']
        return actions[rowCount - 1] || 'single'
    }

    /**
     * 更新状态（Combo 和 B2B）
     */
    _updateState(rowCount, isDifficult, actionType) {
        // 更新 Combo
        if (rowCount > 0) {
            this.combo++
        } else if (actionType.startsWith('t-spin-0') || actionType.startsWith('t-spin-mini-0')) {
            // T-Spin Zero 保持 Combo
            this.combo++
        } else {
            // 未消行且非特殊情况，重置 Combo
            this.combo = 0
        }

        // 更新 B2B
        if (isDifficult) {
            this.b2bLevel++
            this.lastClearWasDifficult = true

            // 检查是否触发 B2B Charge
            if (this.options.enableB2BCharge &&
                this.b2bLevel >= this.options.b2bChargeStartAt) {
                this.b2bCharge = 1
            }
        } else if (rowCount > 0) {
            // 普通消行打破 B2B
            this.b2bLevel = 0
            this.b2bCharge = 0
            this.lastClearWasDifficult = false
        }
    }
}
