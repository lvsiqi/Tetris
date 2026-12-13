import {
    BASE_DAMAGE,
    COMBO_CONFIG,
    BONUS,
    DIFFICULT_CLEARS,
    DEFAULT_OPTIONS,
    VISUAL_CONFIG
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

        // 🔑 优化：节流相关属性，避免高频回调
        this._lastStateChangeTime = 0
        this._stateChangeThrottle = 100  // 100ms 节流

        // 状态管理
        this.reset()
    }

    /**
     * 重置所有状态
     */
    reset() {
        // 发送槽：我即将发送给对手的攻击
        this.outgoingQueue = []
        this.outgoingTotal = 0 // 缓存发送槽总量

        // 坦克计时器 (TETR.IO 风格)
        this.tankTimer = 0
        this.isTanking = false

        // 接收槽：对手发送给我的攻击（按时间排序）
        // 状态机：pending(待激活/缓冲中) → active(已激活/红色)
        this.incomingQueue = []

        // Windup 分批发送状态
        this.isWindupActive = false
        this.windupTimer = 0

        // 🔑 防御性坦克标记：消行时锁定，本次不插入垃圾行
        this.garbageLocked = false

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
     * @param {number} combo - 当前 combo 值（由 ScoringSystem 管理）
     *
     * @returns {Object} attack - 攻击详情
     * @returns {number} attack.damage - 总伤害（整数）
     * @returns {number} attack.sent - 实际发送（抵消后）
     * @returns {number} attack.cancelled - 抵消的垃圾行
     * @returns {string} attack.actionType - 动作类型
     * @returns {number} attack.holeColumn - 洞口列（由发送方决定）
     * @returns {Object} attack.breakdown - 伤害分解
     */
    calculateAttack(clearData, combo) {
        const { rowCount, spinType, isPerfectClear, clearedGarbage, hasExploded } = clearData
        const safeCombo = Math.max(0, Math.floor(Number(combo) || 0))

        // 0. 炸弹消行逻辑：炸弹带来的消行和全清不产生攻击，且会重置 B2B
        if (hasExploded) {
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

        // 4. Combo 加成（使用传入的 combo 值）
        let comboBonus = 0
        let comboMultiplier = 1.0

        if (this.options.mode === 'multiplier') {
            // Multiplier 模式: damage = base × (1 + 0.25 × combo)
            comboMultiplier = 1 + COMBO_CONFIG.MULTIPLIER * safeCombo
            comboBonus = baseDamage * (comboMultiplier - 1)
        } else {
            // Classic 模式: damage = base + (0.5 × combo)
            comboBonus = COMBO_CONFIG.CLASSIC * safeCombo
        }

        const totalDamageBase = this.options.mode === 'multiplier'
            ? baseDamage * comboMultiplier
            : baseDamage + comboBonus
        let totalDamage = totalDamageBase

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
        // 坦克抵消可能超过本次攻击，sent 不能为负数
        const sent = Math.max(0, finalDamage - cancelled)

        // 10.5 坦克机制 (TETR.IO 风格)
        if (rowCount > 0) {
            // 防御性坦克：消行时锁定，本次锁定不插入垃圾行
            this.garbageLocked = true

            // 只有真的产生待发送攻击才重置坦克计时；
            // 本次攻击被完全抵消时不能拖延已存在的坦克。
            if (sent > 0) {
                this.tankTimer = this.options.tankDelay
                this.isTanking = true
            } else {
                this._syncTankState()
            }
        } else {
            // 无消行时解锁，允许插入垃圾行
            this.garbageLocked = false
            this._syncTankState()
        }

        // 11. 更新状态（B2B）
        this._updateState(rowCount, isDifficult)

        // 12. 生成洞口列（由发送方决定）
        const holeColumn = this._generateHoleColumn()

        // 13. 更新统计
        this.stats.totalSent += sent
        this.stats.totalCancelled += cancelled
        this.stats.maxCombo = Math.max(this.stats.maxCombo, safeCombo)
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
                combo: safeCombo,
                comboBonus: Math.floor(comboBonus),
                b2bLevel: this.b2bLevel,
                b2bBonus: b2bBonus,
                pcBonus: pcBonus,
                garbageBonus: garbageBonus,
                surgeBonus: surgeBonus
            },
            state: {
                combo: safeCombo,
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
        if (!attack) return null
        const amount = Math.max(0, Math.floor(Number(attack.sent) || 0))
        if (amount <= 0) return null

        const now = Date.now()

        // 移除旧的 OUTGOING_MERGE_WINDOW 逻辑
        // 现在完全依赖 Tank 机制 (tankTimer) 来控制攻击发送
        // 所有的攻击都会先进入队列，直到 Tank 计时器结束时统一合并发送
        
        // 新增攻击
        this.outgoingQueue.push({
            amount,
            damage: attack.damage,
            holeColumn: attack.holeColumn,
            actionType: attack.actionType,
            state: { ...attack.state },
            timestamp: now,
            status: 'pending'  // 'pending' = 等待发送
        })

        // 更新缓存总量
        this.outgoingTotal += amount

        // 限制发送槽容量
        while (this.outgoingTotal > this.options.maxOutgoing) {
            const removed = this.outgoingQueue.shift()
            if (removed) this.outgoingTotal -= removed.amount
        }

        // 触发状态变化回调
        if (this.onStateChange) {
            this.onStateChange()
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
        this.outgoingTotal = 0
    }

    // ==================== 接收槽管理 ====================

    /**
     * 接收对手的攻击（支持多洞口）
     *
     * 🔑 关键：垃圾行洞口是每次消行时决定的
     * - 单次消行产生的垃圾行共享一个洞口
     * - 坦克合并发送的多次攻击，每次攻击有独立洞口
     *
     * @param {number} amount - 垃圾行数量
     * @param {number|Array<number>} holeColumnOrHoles - 洞口列（单个数字）或每行洞口数组
     * @param {string} fromPlayer - 发送玩家ID
     * @returns {boolean} 是否成功接收
     */
    receiveAttack(amount, holeColumnOrHoles, fromPlayer = null) {
        const total = Math.max(0, Math.floor(Number(amount) || 0))
        if (total <= 0) return false

        const minHole = this.options.minHoleColumn ?? 0
        const maxHole = this.options.maxHoleColumn ?? 9
        const normalizeHole = (value) => {
            const n = Math.floor(Number(value))
            if (Number.isFinite(n) && n >= minHole && n <= maxHole) return n
            return Math.floor(Math.random() * (maxHole - minHole + 1)) + minHole
        }

        // 🔑 兼容两种格式：单洞口（数字）或多洞口（数组）
        let holes
        if (Array.isArray(holeColumnOrHoles)) {
            holes = holeColumnOrHoles
                .slice(0, total)
                .map(normalizeHole)
            // 洞口数组比行数短时补齐，避免 undefined 导致整行实心垃圾
            while (holes.length < total) {
                holes.push(normalizeHole(undefined))
            }
        } else {
            // 单洞口：扩展为数组；缺失/非法洞口统一随机
            holes = Array(total).fill(normalizeHole(holeColumnOrHoles))
        }

        let remainingIncoming = total
        let holeIndex = 0  // 当前处理到第几个洞口

        // 🔑 修复：TETR.IO 风格 - 接收攻击时，优先从自己的坦克槽 (Outgoing) 中抵消
        if (this.outgoingTotal > 0) {
            // 遍历发送槽（从最新的开始，即 LIFO）
            for (let i = this.outgoingQueue.length - 1; i >= 0; i--) {
                const outgoing = this.outgoingQueue[i]

                if (remainingIncoming >= outgoing.amount) {
                    // 垃圾行更多，完全抵消这条攻击
                    remainingIncoming -= outgoing.amount
                    holeIndex += outgoing.amount  // 跳过被抵消的洞口
                    this.stats.totalCancelled += outgoing.amount
                    this.outgoingTotal -= outgoing.amount
                    this.outgoingQueue.splice(i, 1)
                } else {
                    // 攻击更多，部分抵消
                    holeIndex += remainingIncoming  // 跳过被抵消的洞口
                    outgoing.amount -= remainingIncoming
                    this.stats.totalCancelled += remainingIncoming
                    this.outgoingTotal -= remainingIncoming
                    remainingIncoming = 0
                }

                if (remainingIncoming <= 0) break
            }
        }

        // 自己的发送槽可能被这次接收完全抵消，清理坦克状态
        this._syncTankState()

        // 如果抵消后还有剩余垃圾，才进入接收槽
        if (remainingIncoming <= 0) {
            if (this.onStateChange) this.onStateChange()
            return true
        }

        // 检查队列容量
        const currentTotal = this.getPendingAmount()
        if (currentTotal + remainingIncoming > this.options.maxIncoming) {
            // 超出容量，截断
            remainingIncoming = this.options.maxIncoming - currentTotal
            if (remainingIncoming <= 0) return false
        }

        const now = Date.now()

        // 🔑 提取剩余未被抵消的洞口
        const remainingHoles = holes.slice(holeIndex, holeIndex + remainingIncoming)

        // 🔑 按洞口分组添加到接收槽
        // 连续相同洞口的行合并为一条记录，不同洞口分开存储
        let currentHole = remainingHoles[0]
        let currentCount = 0

        for (let i = 0; i < remainingHoles.length; i++) {
            if (remainingHoles[i] === currentHole) {
                currentCount++
            } else {
                // 洞口变化，保存当前组
                this.incomingQueue.push({
                    amount: currentCount,
                    holeColumn: currentHole,
                    fromPlayer: fromPlayer,
                    receivedAt: now,
                    activateAt: now + this.options.activationDelay,
                    status: 'pending'
                })
                // 开始新组
                currentHole = remainingHoles[i]
                currentCount = 1
            }
        }

        // 保存最后一组
        if (currentCount > 0) {
            this.incomingQueue.push({
                amount: currentCount,
                holeColumn: currentHole,
                fromPlayer: fromPlayer,
                receivedAt: now,
                activateAt: now + this.options.activationDelay,
                status: 'pending'
            })
        }

        this.stats.totalReceived += remainingIncoming

        // 触发状态变化回调
        if (this.onStateChange) {
            this.onStateChange()
        }

        return true
    }

    /**
     * 抵消垃圾行（LIFO 策略）
     * 支持从当前攻击抵消，以及从坦克槽 (Outgoing) 抵消
     * @param {number} attackDamage - 当前消行产生的攻击伤害
     * @returns {number} 实际抵消的垃圾行数
     */
    cancelGarbage(attackDamage) {
        let remainingAttack = attackDamage
        let totalCancelled = 0

        // 1. 首先使用当前消行产生的攻击力进行抵消
        totalCancelled += this._cancelFromAmount(remainingAttack)
        
        // 2. 如果左侧接收槽还有垃圾，且右侧坦克槽 (Outgoing) 还有存货，进行“坦克抵消”
        if (this.getPendingAmount() > 0 && this.outgoingTotal > 0) {
            // 遍历发送槽（从最新的开始，即 LIFO）
            for (let i = this.outgoingQueue.length - 1; i >= 0; i--) {
                const outgoing = this.outgoingQueue[i]

                const cancelledByTank = this._cancelFromAmount(outgoing.amount)
                
                if (cancelledByTank > 0) {
                    outgoing.amount -= cancelledByTank
                    totalCancelled += cancelledByTank
                    this.outgoingTotal -= cancelledByTank
                    
                    // 如果该条攻击被扣完了，移除它
                    if (outgoing.amount <= 0) {
                        this.outgoingQueue.splice(i, 1)
                    }
                }
                
                // 如果左侧已经清空，停止抵消
                if (this.getPendingAmount() <= 0) break
            }
        }

        return totalCancelled
    }

    /**
     * 内部方法：使用指定数值抵消接收槽
     * @private
     */
    _cancelFromAmount(amount) {
        let remaining = amount
        let cancelled = 0

        // 定义抵消优先级顺序（两阶段状态机）
        const priorities = []
        if (this.options.allowActiveCancel) priorities.push('active')
        if (this.options.allowPendingCancel) priorities.push('pending')

        const isFIFO = this.options.cancelStrategy === 'FIFO'

        // 按照优先级顺序抵消
        for (const status of priorities) {
            if (remaining <= 0) break

            if (isFIFO) {
                // FIFO (先进先出) - 从数组头部开始（抵消最早进入的）
                for (let i = 0; i < this.incomingQueue.length; i++) {
                    if (remaining <= 0) break
                    const garbage = this.incomingQueue[i]

                    if (garbage.status !== status) continue

                    if (remaining >= garbage.amount) {
                        remaining -= garbage.amount
                        cancelled += garbage.amount
                        this.incomingQueue.splice(i, 1)
                        i-- // 调整索引
                    } else {
                        garbage.amount -= remaining
                        cancelled += remaining
                        remaining = 0
                    }
                }
            } else {
                // LIFO (后进先出) - 从数组末尾开始（抵消最新进入的）
                for (let i = this.incomingQueue.length - 1; i >= 0; i--) {
                    if (remaining <= 0) break
                    const garbage = this.incomingQueue[i]

                    if (garbage.status !== status) continue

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
        }

        return cancelled
    }

    /**
     * 发送槽清空时同步坦克/分批状态，避免残留计时器在下一次攻击时误触发。
     * @private
     */
    _syncTankState() {
        if (this.outgoingTotal > 0) return
        this.tankTimer = 0
        this.isTanking = false
        this.isWindupActive = false
        this.windupTimer = 0
    }

    /**
     * 全局更新逻辑（每帧调用）
     * 处理坦克计时器和接收槽状态
     * @param {number} deltaTime - 时间增量 (ms)
     * @param {Function} onAttackCallback - 坦克到期时的攻击回调
     */
    update(deltaTime, onAttackCallback) {
        // 1. 更新坦克计时器 (TETR.IO 风格)
        if (this.isTanking && this.outgoingQueue.length > 0) {
            this.tankTimer -= deltaTime

            if (this.tankTimer <= 0) {
                this.tankTimer = 0
                this.isTanking = false

                // 坦克到期，发送累积的攻击
                this._releaseTankAttacks(onAttackCallback)
            }
        } else if (this.isTanking) {
            // 发送槽被抵消/消费完，清掉残留坦克状态
            this._syncTankState()
        }

        // 2. 处理 Windup 分批发送队列
        this._processWindupSending(deltaTime, onAttackCallback)

        // 3. 更新接收槽状态
        this.updateIncoming(deltaTime)
    }

    /**
     * 释放坦克累积的攻击
     * 如果总量超过 Windup 阈值，分批发送
     *
     * 🔑 关键：每次消行产生的攻击有独立洞口
     * - Tetris 产生的 4 行共享一个洞口
     * - Double 产生的 2 行共享另一个洞口
     * - 坦克合并发送时需要保留每个攻击的原始洞口结构
     *
     * @private
     */
    /**
     * 释放坦克累积的攻击
     * 如果总量超过 Windup 阈值，开启分批发送模式
     *
     * @private
     */
    _releaseTankAttacks(onAttackCallback) {
        const totalAmount = this.outgoingTotal
        if (totalAmount <= 0) return

        // 判断是否需要 Windup 分批发送
        if (totalAmount > this.options.windupThreshold) {
            // 🔑 开启分批模式，不再预设队列，而是动态提取
            this.isWindupActive = true
            this.windupTimer = 0 // 立即触发第一批
        } else {
            // 直接发送（不分批）
            this._sendAllOutgoing(onAttackCallback)
        }

        // 触发状态变化回调
        if (this.onStateChange) {
            this.onStateChange()
        }
    }

    /**
     * 直接发送所有发送槽中的攻击
     * @private
     */
    _sendAllOutgoing(onAttackCallback) {
        if (this.outgoingTotal <= 0) return

        const totalAmount = this.outgoingTotal
        const expandedHoles = []
        const structure = []
        const lastAttack = this.outgoingQueue[this.outgoingQueue.length - 1]

        for (const attack of this.outgoingQueue) {
            structure.push({ amount: attack.amount, holeColumn: attack.holeColumn })
            for (let i = 0; i < attack.amount; i++) {
                expandedHoles.push(attack.holeColumn)
            }
        }

        const combinedAttack = {
            ...lastAttack,
            sent: totalAmount,
            damage: totalAmount,
            amount: totalAmount,
            isTankRelease: true,
            structure: structure,
            holes: expandedHoles
        }

        if (onAttackCallback) {
            onAttackCallback(combinedAttack)
        }

        this.outgoingQueue = []
        this.outgoingTotal = 0
    }

    /**
     * 处理 Windup 分批发送逻辑
     * @private
     */
    _processWindupSending(deltaTime, onAttackCallback) {
        if (!this.isWindupActive) return

        // 如果发送槽已经空了（可能被抵消完了），结束分批模式
        if (this.outgoingTotal <= 0) {
            this.isWindupActive = false
            return
        }

        this.windupTimer -= deltaTime

        if (this.windupTimer <= 0) {
            // 重置计时器
            this.windupTimer = this.options.windupChunkDelay

            // 提取本批次的行数
            const chunkSize = this.options.windupChunkSize
            const amountToSend = Math.min(chunkSize, this.outgoingTotal)

            if (amountToSend > 0) {
                // 🔑 动态提取洞口信息
                const holes = []
                let remaining = amountToSend
                const structure = []

                // 从队列头部提取（FIFO 发送）
                while (remaining > 0 && this.outgoingQueue.length > 0) {
                    const attack = this.outgoingQueue[0]
                    const take = Math.min(remaining, attack.amount)
                    
                    structure.push({ amount: take, holeColumn: attack.holeColumn })
                    for (let i = 0; i < take; i++) {
                        holes.push(attack.holeColumn)
                    }

                    remaining -= take
                    attack.amount -= take
                    this.outgoingTotal -= take

                    if (attack.amount <= 0) {
                        this.outgoingQueue.shift()
                    }
                }

                // 发送本批次
                if (onAttackCallback) {
                    onAttackCallback({
                        sent: amountToSend,
                        amount: amountToSend,
                        holeColumn: holes[0],
                        holes: holes,
                        structure: structure,
                        isWindupChunk: true,
                        isTankRelease: true
                    })
                }

                // 触发状态变化回调（UI 更新）
                if (this.onStateChange) this.onStateChange()
            }

            // 检查是否发送完毕
            if (this.outgoingTotal <= 0) {
                this.isWindupActive = false
            }
        }
    }

    /**
     * 获取发送槽的颜色（根据攻击量动态变化）
     */
    getOutgoingColor() {
        const total = this.outgoingTotal  // 直接访问属性
        const configs = VISUAL_CONFIG.OUTGOING_COLORS
        
        let activeConfig = configs[0]
        for (const config of configs) {
            if (total >= config.threshold) {
                activeConfig = config
            } else {
                break
            }
        }
        return activeConfig.color
    }

    /**
     * 更新接收槽状态（每帧调用）
     * 两阶段状态机：pending(待激活) → active(已激活)
     * @param {number} _deltaTime - 时间增量（ms）（保留参数以便未来扩展）
     */
    updateIncoming(_deltaTime) {
        const now = Date.now()
        let stateChanged = false

        // 更新每个垃圾行的状态
        for (const garbage of this.incomingQueue) {
            const oldStatus = garbage.status

            // 简化为两阶段：时间到了就激活
            if (now >= garbage.activateAt) {
                garbage.status = 'active'
            }
            // 否则保持 pending 状态

            if (oldStatus !== garbage.status) {
                stateChanged = true
            }
        }

        // 🔑 优化：节流回调，最多每 100ms 触发一次
        if (stateChanged && this.onStateChange) {
            const timeSinceLastCall = now - this._lastStateChangeTime
            if (timeSinceLastCall >= this._stateChangeThrottle) {
                this._lastStateChangeTime = now
                this.onStateChange()
            }
        }
    }

    /**
     * 获取已激活的垃圾行（用于插入场地）
     * 🔑 防御性坦克：如果 garbageLocked=true，返回空数组（本次不插入）
     *
     * @param {boolean} removeFromQueue - 是否同时从队列中移除（默认true）
     * @returns {Array} 垃圾行数据 [{holeColumn, fromPlayer}]
     */
    getActiveGarbage(removeFromQueue = true) {
        // 🔑 防御性坦克：消行时锁定，本次不插入垃圾行
        if (this.garbageLocked) {
            return []
        }

        const garbageLines = []
        let totalFlushed = 0

        // 从前往后遍历（因为后面可能会splice删除）
        for (let i = 0; i < this.incomingQueue.length && totalFlushed < this.options.maxFlushPerLock; i++) {
            const garbage = this.incomingQueue[i]

            // 只处理已激活的垃圾行
            if (garbage.status !== 'active') continue

            // 计算本次可以插入多少行
            const canFlush = Math.min(
                garbage.amount,
                this.options.maxFlushPerLock - totalFlushed
            )

            // 生成垃圾行数据
            for (let j = 0; j < canFlush; j++) {
                garbageLines.push({
                    holeColumn: garbage.holeColumn,
                    fromPlayer: garbage.fromPlayer
                })
            }
            totalFlushed += canFlush

            // 🔑 关键修复：如果需要移除，立即从队列中扣除或删除
            if (removeFromQueue) {
                if (canFlush >= garbage.amount) {
                    // 完全消耗，直接删除
                    this.incomingQueue.splice(i, 1)
                    i--  // 调整索引，因为删除了元素
                } else {
                    // 部分消耗，减少数量
                    garbage.amount -= canFlush
                }
            }
        }

        return garbageLines
    }

    /**
     * 获取待接收垃圾行总数
     */
    getPendingAmount() {
        return this.incomingQueue.reduce((sum, g) => sum + g.amount, 0)
    }

    /**
     * 解锁垃圾行插入（方块锁定且无消行时调用）
     * 允许下次插入垃圾行
     */
    unlockGarbage() {
        this.garbageLocked = false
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
     * 更新状态（B2B）
     * 注意：Combo 由 ScoringSystem 统一管理
     * @private
     */
    _updateState(rowCount, isDifficult) {
        // 更新 B2B
        if (isDifficult) {
            // 只有在产生消行时，才增加 B2B Level
            // 0 行的 T-Spin/Mini T-Spin 不应该增加 B2B Level，但也不应该中断 B2B（保持原状）
            if (rowCount > 0) {
                this.b2bLevel++
                // 限制 B2B Level 上限（防止无限累积）
                this.b2bLevel = Math.min(this.b2bLevel, this.options.maxB2BLevel)
            }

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
     * 注意：combo 由 ScoringSystem 管理，不在此导出
     */
    exportState() {
        return {
            outgoingQueue: this.outgoingQueue.map(a => ({ ...a })),
            incomingQueue: this.incomingQueue.map(a => ({ ...a })),
            b2bLevel: this.b2bLevel,
            b2bCharge: this.b2bCharge,
            lastHoleColumn: this.lastHoleColumn,
            stats: { ...this.stats }
        }
    }

    /**
     * 导入状态（用于网络同步）
     * 注意：combo 由 ScoringSystem 管理，不在此导入
     */
    importState(state) {
        this.outgoingQueue = state.outgoingQueue || []
        this.incomingQueue = state.incomingQueue || []
        this.outgoingTotal = this.outgoingQueue.reduce((sum, a) => sum + (Number(a.amount) || 0), 0)
        this.tankTimer = 0
        this.isTanking = false
        this.isWindupActive = false
        this.windupTimer = 0
        this.b2bLevel = state.b2bLevel || 0
        this.b2bCharge = state.b2bCharge || 0
        this.lastHoleColumn = state.lastHoleColumn || null
        this.stats = state.stats || {}
    }

    /**
     * 获取当前 Combo 乘数
     * @param {number} combo - combo 值（来自 ScoringSystem）
     */
    getComboMultiplier(combo) {
        if (this.options.mode === 'multiplier') {
            return 1 + COMBO_CONFIG.MULTIPLIER * combo
        } else {
            return 1 + COMBO_CONFIG.CLASSIC * combo
        }
    }

    /**
     * 获取统计数据
     */
    getStats() {
        return { ...this.stats }
    }
}
