import {
    BASE_DAMAGE,
    COMBO_CONFIG,
    BONUS,
    DIFFICULT_CLEARS,
    DEFAULT_OPTIONS
} from '../config/garbageConfig'

/**
 * 垃圾行系统 (Garbage System) - 双槽位版本
 *
 * 功能：
 * 1. 计算攻击伤害（基于 TETR.IO Multiplier Combo 系统）
 * 2. 管理双槽位队列（发送槽 outgoing + 接收槽 incoming）
 * 3. 维护 Combo 和 B2B 状态
 * 4. 支持 B2B Charge (Surge) 机制
 * 5. 支持垃圾行激活延迟（Windup 机制）
 *
 * 设计理念：
 * - 完全解耦：不依赖游戏引擎，纯数据处理
 * - 事件驱动：通过回调函数通信
 * - 易于测试：纯函数 + 清晰的状态管理
 * - 联机就绪：数据格式标准化，可直接序列化传输
 * - 双槽位机制：分离发送和接收逻辑
 */
export class GarbageSystem {
    constructor(options = {}) {
        // 合并配置
        this.options = { ...DEFAULT_OPTIONS, ...options }

        // NEW: 回调函数
        this.onStateChange = null  // 状态变化回调

        // 状态管理
        this.reset()
    }

    /**
     * 重置所有状态
     */
    reset() {
        // 发送槽：我即将发送给对手的攻击
        this.outgoingQueue = []

        // 接收槽：对手发送给我的攻击（按时间排序）
        this.incomingQueue = []

        // Combo 计数器（连续消行次数）
        this.combo = 0

        // B2B 状态
        this.b2bLevel = 0              // B2B 等级
        this.b2bCharge = 0             // Surge 充能状态 (0: 未充能, 1: 已充能)
        this.lastClearWasDifficult = false

        // 洞口生成状态
        this.lastHoleColumn = null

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

    // ==================== 攻击计算 ====================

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
     * @returns {number} attack.holeColumn - 洞口列（由发送方决定）
     * @returns {Object} attack.breakdown - 伤害分解
     */
    calculateAttack(clearData) {
        const { rowCount, spinType, isPerfectClear, clearedGarbage, hasExploded } = clearData

        // 0. 炸弹消行逻辑：炸弹带来的消行和全清不产生攻击，且会重置 Combo 和 B2B
        if (hasExploded) {
            this.combo = 0
            this.b2bLevel = 0
            this.b2bCharge = 0
            return {
                damage: 0,
                sent: 0,
                cancelled: 0,
                actionType: 'bomb-explosion',
                holeColumn: 0,
                breakdown: {
                    base: 0,
                    combo: 0,
                    comboBonus: 0,
                    b2bLevel: 0,
                    b2bBonus: 0,
                    pcBonus: 0,
                    garbageBonus: 0,
                    surgeBonus: 0
                },
                state: {
                    combo: 0,
                    b2bLevel: 0,
                    b2bCharge: 0,
                    isDifficult: false
                }
            }
        }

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

        // 10. 抵消接收槽中的垃圾行
        const cancelled = this.cancelGarbage(finalDamage)
        const sent = finalDamage - cancelled

        // 11. 更新状态（Combo 和 B2B）
        this._updateState(rowCount, isDifficult, actionType)

        // 12. 生成洞口列（由发送方决定）
        const holeColumn = this._generateHoleColumn()

        // 13. 更新统计
        this.stats.totalSent += sent
        this.stats.totalCancelled += cancelled
        this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo)
        this.stats.maxB2B = Math.max(this.stats.maxB2B, this.b2bLevel)

        if (actionType === 'tetris') this.stats.tetrisCount++
        if (actionType.startsWith('t-spin')) this.stats.tSpinCount++

        // 14. 返回攻击详情
        return {
            damage: finalDamage,
            sent: sent,
            cancelled: cancelled,
            actionType: actionType,
            holeColumn: holeColumn,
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

    // ==================== 发送槽管理 ====================

    /**
     * 将攻击加入发送槽
     * @param {Object} attack - 攻击数据（来自 calculateAttack）
     * @returns {number} timestamp - 攻击的时间戳
     */
    addToOutgoing(attack) {
        if (attack.sent <= 0) return null

        const now = Date.now()

        // 检查是否可以与最后一个攻击合并（连消时）
        const lastOutgoing = this.outgoingQueue[this.outgoingQueue.length - 1]

        if (lastOutgoing &&
            lastOutgoing.status === 'pending' &&
            (now - lastOutgoing.timestamp) < this.options.outgoingMergeWindow) {
            // 合并攻击（连消累积）
            lastOutgoing.amount += attack.sent
            lastOutgoing.damage += attack.damage
            lastOutgoing.timestamp = now
            lastOutgoing.combo = attack.state.combo
            lastOutgoing.b2bLevel = attack.state.b2bLevel
            // 保持第一个攻击的洞口（或更新为最新的）
            // lastOutgoing.holeColumn = attack.holeColumn
        } else {
            // 新增攻击
            this.outgoingQueue.push({
                amount: attack.sent,
                damage: attack.damage,
                holeColumn: attack.holeColumn,
                actionType: attack.actionType,
                combo: attack.state.combo,
                b2bLevel: attack.state.b2bLevel,
                timestamp: now,
                status: 'pending'  // 'pending' = 等待发送
            })
        }

        // 限制发送槽容量
        while (this._getOutgoingTotal() > this.options.maxOutgoing) {
            this.outgoingQueue.shift()  // 移除最旧的
        }

        return now
    }

    /**
     * 获取待发送的攻击（用于网络发送）
     */
    getOutgoingAttacks() {
        return this.outgoingQueue.filter(a => a.status === 'pending')
    }

    /**
     * 标记攻击为已发送（网络确认后调用）
     * @param {Array<number>} attackTimestamps - 攻击时间戳数组
     */
    markAsSent(attackTimestamps) {
        this.outgoingQueue = this.outgoingQueue.filter(a => {
            if (attackTimestamps.includes(a.timestamp)) {
                a.status = 'sent'
                return false  // 从队列中移除
            }
            return true
        })
    }

    /**
     * 清空发送槽（单机模式不需要发送槽）
     */
    clearOutgoing() {
        this.outgoingQueue = []
    }

    /**
     * 获取发送槽总量
     */
    _getOutgoingTotal() {
        return this.outgoingQueue.reduce((sum, a) => sum + a.amount, 0)
    }

    // ==================== 接收槽管理 ====================

    /**
     * 接收对手的攻击
     * @param {number} amount - 垃圾行数量
     * @param {number} holeColumn - 洞口列
     * @param {string} fromPlayer - 发送玩家ID
     * @returns {boolean} 是否成功接收
     */
    receiveAttack(amount, holeColumn, fromPlayer = null) {
        if (amount <= 0) return false

        // 检查队列容量
        const currentTotal = this.getPendingAmount()
        if (currentTotal + amount > this.options.maxIncoming) {
            // 超出容量，截断
            amount = this.options.maxIncoming - currentTotal
            if (amount <= 0) return false
        }

        const now = Date.now()

        // 添加到接收槽
        this.incomingQueue.push({
            amount: amount,
            holeColumn: holeColumn,
            fromPlayer: fromPlayer,
            receivedAt: now,
            activateAt: now + this.options.activationDelay,
            status: 'queued',  // 'queued' | 'winding' | 'active'
            windupChunk: null  // Windup 分块索引
        })

        this.stats.totalReceived += amount

        return true
    }

    /**
     * 抵消垃圾行（LIFO 策略）
     * @param {number} attackDamage - 攻击伤害
     * @returns {number} 实际抵消的垃圾行数
     */
    cancelGarbage(attackDamage) {
        let remaining = attackDamage
        let cancelled = 0

        // 优先抵消已激活的垃圾行（红色）
        if (this.options.allowActiveCancel) {
            for (let i = this.incomingQueue.length - 1; i >= 0; i--) {
                if (remaining <= 0) break

                const garbage = this.incomingQueue[i]
                if (garbage.status !== 'active') continue

                if (remaining >= garbage.amount) {
                    // 完全抵消
                    remaining -= garbage.amount
                    cancelled += garbage.amount
                    this.incomingQueue.splice(i, 1)
                } else {
                    // 部分抵消
                    garbage.amount -= remaining
                    cancelled += remaining
                    remaining = 0
                }
            }
        }

        // 如果还有剩余，抵消即将激活的垃圾行（橙色）
        if (remaining > 0 && this.options.allowWindingCancel) {
            for (let i = this.incomingQueue.length - 1; i >= 0; i--) {
                if (remaining <= 0) break

                const garbage = this.incomingQueue[i]
                if (garbage.status !== 'winding') continue

                if (remaining >= garbage.amount) {
                    remaining -= garbage.amount
                    cancelled += garbage.amount
                    this.incomingQueue.splice(i, 1)
                } else {
                    garbage.amount -= remaining
                    cancelled += remaining
                    remaining = 0
                }
            }
        }

        // 如果还有剩余，抵消排队中的垃圾行（黄色）
        if (remaining > 0 && this.options.allowQueuedCancel) {
            for (let i = this.incomingQueue.length - 1; i >= 0; i--) {
                if (remaining <= 0) break

                const garbage = this.incomingQueue[i]
                if (garbage.status !== 'queued') continue

                if (remaining >= garbage.amount) {
                    remaining -= garbage.amount
                    cancelled += garbage.amount
                    this.incomingQueue.splice(i, 1)
                } else {
                    garbage.amount -= remaining
                    cancelled += remaining
                    remaining = 0
                }
            }
        }

        return cancelled
    }

    /**
     * 更新接收槽状态（每帧调用）
     * @param {number} _deltaTime - 时间增量（ms）（保留参数以便未来扩展）
     */
    updateIncoming(_deltaTime) {
        const now = Date.now()
        let stateChanged = false

        // 更新每个垃圾行的状态
        for (const garbage of this.incomingQueue) {
            const oldStatus = garbage.status
            const timeUntilActive = garbage.activateAt - now

            // 根据剩余时间更新状态
            if (timeUntilActive <= 0) {
                garbage.status = 'active'  // 已激活（红色）
            } else if (timeUntilActive <= this.options.windingThreshold) {
                garbage.status = 'winding'  // 即将激活（橙色）
            } else {
                garbage.status = 'queued'  // 排队中（黄色）
            }

            // 检测状态变化
            if (oldStatus !== garbage.status) {
                stateChanged = true
            }
        }

        // Windup 分块处理（大量垃圾行时分批激活）
        this._processWindup(now)

        // NEW: 如果状态改变，触发回调
        if (stateChanged && this.onStateChange) {
            this.onStateChange()
        }
    }

    /**
     * Windup 分块处理
     * @private
     */
    _processWindup(now) {
        // 计算总排队量
        const totalQueued = this.incomingQueue
            .filter(g => g.status === 'queued')
            .reduce((sum, g) => sum + g.amount, 0)

        // 如果总量超过阈值，应用 Windup
        if (totalQueued > this.options.windupThreshold) {
            const chunks = Math.ceil(totalQueued / this.options.windupChunkSize)
            let chunkIndex = 0

            for (const garbage of this.incomingQueue) {
                // 只处理尚未分配 Windup 的排队垃圾行
                if (garbage.status === 'queued' && garbage.windupChunk === null) {
                    garbage.windupChunk = chunkIndex
                    // 延迟激活时间
                    garbage.activateAt = now +
                        this.options.activationDelay +
                        (chunkIndex * this.options.windupChunkDelay)

                    chunkIndex = (chunkIndex + 1) % chunks
                }
            }
        }
    }

    /**
     * 获取已激活的垃圾行（用于插入场地）
     * @returns {Array} 垃圾行数据 [{holeColumn, fromPlayer}]
     */
    getActiveGarbage() {
        const active = this.incomingQueue.filter(g => g.status === 'active')
        const garbageLines = []
        let totalFlushed = 0

        for (const garbage of active) {
            if (totalFlushed >= this.options.maxFlushPerLock) break

            const canFlush = Math.min(
                garbage.amount, 
                this.options.maxFlushPerLock - totalFlushed
            )

            for (let i = 0; i < canFlush; i++) {
                garbageLines.push({
                    holeColumn: garbage.holeColumn,
                    fromPlayer: garbage.fromPlayer
                })
            }
            totalFlushed += canFlush
        }

        return garbageLines
    }

    /**
     * 移除已插入的垃圾行
     * @param {number} count - 已插入的数量
     */
    removeInserted(count) {
        let remaining = count

        for (let i = 0; i < this.incomingQueue.length && remaining > 0; i++) {
            const garbage = this.incomingQueue[i]

            if (garbage.status !== 'active') continue

            if (remaining >= garbage.amount) {
                remaining -= garbage.amount
                this.incomingQueue.splice(i, 1)
                i--  // 调整索引
            } else {
                garbage.amount -= remaining
                remaining = 0
            }
        }
    }

    /**
     * 获取待接收垃圾行总数
     */
    getPendingAmount() {
        return this.incomingQueue.reduce((sum, g) => sum + g.amount, 0)
    }

    /**
     * 获取垃圾行队列（用于 UI 显示）
     */
    getGarbageQueue() {
        return this.incomingQueue.map(g => ({
            amount: g.amount,
            holeColumn: g.holeColumn,
            fromPlayer: g.fromPlayer,
            status: g.status
        }))
    }

    // ==================== 兼容旧接口（保持向后兼容）====================

    /**
     * 兼容旧的 receiveGarbage 接口
     * @deprecated 使用 receiveAttack 代替
     */
    receiveGarbage(amount, holeColumn, fromPlayer = null) {
        return this.receiveAttack(amount, holeColumn, fromPlayer)
    }

    /**
     * 兼容旧的 flushGarbage 接口
     * @deprecated 使用 getActiveGarbage + removeInserted 代替
     */
    flushGarbage() {
        const garbageLines = this.getActiveGarbage()

        if (garbageLines.length > 0) {
            // 清空队列（旧逻辑）
            this.removeInserted(garbageLines.length)
        }

        return garbageLines
    }

    // ==================== 内部辅助方法 ====================

    /**
     * 确定动作类型
     * @private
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
     * @private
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
            // 限制 B2B Level 上限（防止无限累积）
            this.b2bLevel = Math.min(this.b2bLevel, this.options.maxB2BLevel)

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

    /**
     * 生成洞口列（避免连续相同）
     * @private
     */
    _generateHoleColumn() {
        const min = this.options.minHoleColumn || 0
        const max = this.options.maxHoleColumn || 9
        let holeColumn

        if (this.options.avoidSameHole && this.lastHoleColumn !== null) {
            // 避免连续相同洞口（50% 概率）
            do {
                holeColumn = Math.floor(Math.random() * (max - min + 1)) + min
            } while (
                holeColumn === this.lastHoleColumn &&
                Math.random() < this.options.sameHoleProbability
            )
        } else {
            holeColumn = Math.floor(Math.random() * (max - min + 1)) + min
        }

        this.lastHoleColumn = holeColumn
        return holeColumn
    }

    // ==================== 状态导出/导入 ====================

    /**
     * 导出状态（用于网络同步）
     */
    exportState() {
        return {
            outgoingQueue: this.outgoingQueue.map(a => ({ ...a })),
            incomingQueue: this.incomingQueue.map(a => ({ ...a })),
            combo: this.combo,
            b2bLevel: this.b2bLevel,
            b2bCharge: this.b2bCharge,
            lastHoleColumn: this.lastHoleColumn,
            stats: { ...this.stats }
        }
    }

    /**
     * 导入状态（用于网络同步）
     */
    importState(state) {
        this.outgoingQueue = state.outgoingQueue || []
        this.incomingQueue = state.incomingQueue || []
        this.combo = state.combo || 0
        this.b2bLevel = state.b2bLevel || 0
        this.b2bCharge = state.b2bCharge || 0
        this.lastHoleColumn = state.lastHoleColumn || null
        this.stats = state.stats || {}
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
}
