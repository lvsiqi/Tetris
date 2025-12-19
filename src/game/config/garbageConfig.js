/**
 * 垃圾行系统配置 (增强版)
 * 基于 TETR.IO 的 Multiplier Combo 系统
 *
 * 设计原则：
 * 1. 所有常量集中管理
 * 2. 支持单机/联机差异化配置
 * 3. 支持自定义房间规则
 * 4. 配置项语义化命名
 */

// ==================== 基础攻击伤害表 ====================
// 保持不变，遵循 TETR.IO 标准
export const BASE_DAMAGE = {
    // 普通消行
    'single': 0,
    'double': 1,
    'triple': 2,
    'tetris': 4,

    // Mini T-Spin
    't-spin-mini-0': 0,
    't-spin-mini-1': 0,
    't-spin-mini-2': 1,

    // T-Spin
    't-spin-0': 0,
    't-spin-1': 2,
    't-spin-2': 4,
    't-spin-3': 6,

    // All-Spin (其他方块旋转) - 按照 tetr.io 标准 (2/4/6)
    'i-spin-1': 2,
    'i-spin-2': 4,
    'i-spin-3': 6,
    'j-spin-1': 2,
    'j-spin-2': 4,
    'j-spin-3': 6,
    'l-spin-1': 2,
    'l-spin-2': 4,
    'l-spin-3': 6,
    's-spin-1': 2,
    's-spin-2': 4,
    'z-spin-1': 2,
    'z-spin-2': 4,
    'o-spin-1': 2,
    'o-spin-2': 4
}

// ==================== Combo 配置 ====================
export const COMBO_CONFIG = {
    MODE: 'multiplier',       // 默认模式: 'multiplier' | 'classic'

    // Multiplier 模式 (TETR.IO 默认)
    // 公式: damage = base × (1 + MULTIPLIER × combo)
    MULTIPLIER: 0.25,

    // Classic 模式 (传统俄罗斯方块)
    // 公式: damage = base + (CLASSIC × combo)
    CLASSIC: 0.5,

    // 最大 Combo（仅用于统计显示，不影响伤害计算）
    MAX_COMBO: 999
}

// ==================== B2B 配置 ====================
export const B2B_CONFIG = {
    // B2B 加成（固定值）
    BONUS: 1,

    // B2B Level 上限（防止无限累积）
    MAX_LEVEL: 15,

    // B2B Charge (Surge) 配置
    CHARGE_START: 4,          // B2B >= 4 时开始充能
    CHARGE_POWER: 4,          // Surge 基础威力
    ENABLE_CHARGE: true       // 是否启用 Surge 机制
}

// ==================== 特殊奖励 ====================
export const BONUS = {
    PERFECT_CLEAR: 10,        // 全清奖励（固定值）
    GARBAGE_CLEAR: 1,         // 清除垃圾行奖励（Tetris/T-Spin）
    B2B: B2B_CONFIG.BONUS     // B2B 加成（引用上方配置）
}

// ==================== 队列容量限制 ====================
export const QUEUE_LIMITS = {
    // 发送槽（Outgoing Queue）
    MAX_OUTGOING: 100,        // 最大发送槽容量
    OUTGOING_MERGE_WINDOW: 300,  // 连消合并窗口（ms）

    // 接收槽（Incoming Queue）
    MAX_INCOMING: 99,         // 最大接收槽容量
    MAX_ACTIVE: 20,           // 最大激活垃圾行数（超过部分排队）
    MAX_FLUSH_PER_LOCK: 20     // 每次锁定最多插入垃圾行数（建议 8-10，防止瞬间暴毙）
}

// ==================== 延迟与激活配置 ====================
export const DELAY_CONFIG = {
    // 垃圾行激活延迟（Activation Delay）
    ACTIVATION_DELAY: 1000,      // 接收到激活的延迟（ms）
    WINDING_THRESHOLD: 500,      // 进入 winding 状态的时间阈值（ms）

    // Windup 分块机制（大量垃圾行时分批激活）
    WINDUP_THRESHOLD: 8,         // 触发 Windup 的最小垃圾行数
    WINDUP_CHUNK_SIZE: 4,        // 每块大小（行数）
    WINDUP_CHUNK_DELAY: 500,     // 分块间隔（ms）

    // 网络延迟（仅联机模式，服务端转发延迟）
    NETWORK_DELAY: 333           // 服务器转发延迟（ms）
}

// ==================== 抵消策略配置 ====================
export const CANCEL_CONFIG = {
    // 抵消策略
    STRATEGY: 'LIFO',             // 'LIFO' (后进先出) | 'FIFO' (先进先出)

    // 抵消范围
    ALLOW_ACTIVE_CANCEL: true,    // 允许抵消已激活的垃圾行（红色）
    ALLOW_WINDING_CANCEL: true,   // 允许抵消即将激活的垃圾行（橙色）
    ALLOW_QUEUED_CANCEL: false    // 允许抵消排队中的垃圾行（黄色，不推荐）
}

// ==================== 洞口生成配置 ====================
export const HOLE_CONFIG = {
    // 洞口生成策略
    AVOID_SAME_HOLE: true,        // 避免连续相同洞口
    SAME_HOLE_PROBABILITY: 0.5,   // 允许相同洞口的概率（当 AVOID_SAME_HOLE = true 时）

    // 洞口范围（通常为 0-9，对应 10 列）
    MIN_COLUMN: 0,
    MAX_COLUMN: 9
}

// ==================== Difficult Clear 判定 ====================
// 保持不变，遵循 TETR.IO 标准
export const DIFFICULT_CLEARS = [
    'tetris',
    't-spin-0',
    't-spin-1',
    't-spin-2',
    't-spin-3',
    't-spin-mini-0',
    't-spin-mini-1',
    't-spin-mini-2',
    'i-spin-1',
    'i-spin-2',
    'i-spin-3',
    'j-spin-1',
    'j-spin-2',
    'j-spin-3',
    'l-spin-1',
    'l-spin-2',
    'l-spin-3',
    's-spin-1',
    's-spin-2',
    'z-spin-1',
    'z-spin-2',
    'o-spin-1',
    'o-spin-2'
]

// ==================== 预设配置选项 ====================

/**
 * 单机模式配置（更宽松的规则，适合练习）
 */
export const SOLO_MODE_OPTIONS = {
    // Combo 模式
    mode: COMBO_CONFIG.MODE,

    // B2B 配置
    enableB2BCharge: B2B_CONFIG.ENABLE_CHARGE,
    maxB2BLevel: B2B_CONFIG.MAX_LEVEL,
    b2bChargeStartAt: B2B_CONFIG.CHARGE_START,
    b2bChargePower: B2B_CONFIG.CHARGE_POWER,

    // 队列限制
    maxOutgoing: QUEUE_LIMITS.MAX_OUTGOING,
    outgoingMergeWindow: QUEUE_LIMITS.OUTGOING_MERGE_WINDOW,
    maxIncoming: QUEUE_LIMITS.MAX_INCOMING,
    maxActive: QUEUE_LIMITS.MAX_ACTIVE,
    maxFlushPerLock: QUEUE_LIMITS.MAX_FLUSH_PER_LOCK,

    // 延迟配置（单机模式：更短的延迟，更快的反馈）
    activationDelay: 500,         // 0.5s（比联机短）
    windingThreshold: 250,        // 0.25s
    windupThreshold: 10,          // 10 行以上才触发 Windup（比联机高）
    windupChunkSize: DELAY_CONFIG.WINDUP_CHUNK_SIZE,
    windupChunkDelay: DELAY_CONFIG.WINDUP_CHUNK_DELAY,

    // 抵消策略
    cancelStrategy: CANCEL_CONFIG.STRATEGY,
    allowActiveCancel: CANCEL_CONFIG.ALLOW_ACTIVE_CANCEL,
    allowWindingCancel: CANCEL_CONFIG.ALLOW_WINDING_CANCEL,
    allowQueuedCancel: CANCEL_CONFIG.ALLOW_QUEUED_CANCEL,

    // 洞口生成
    avoidSameHole: HOLE_CONFIG.AVOID_SAME_HOLE,
    sameHoleProbability: HOLE_CONFIG.SAME_HOLE_PROBABILITY,
    minHoleColumn: HOLE_CONFIG.MIN_COLUMN,
    maxHoleColumn: HOLE_CONFIG.MAX_COLUMN
}

/**
 * 联机模式配置（标准 TETR.IO 规则）
 */
export const MULTIPLAYER_MODE_OPTIONS = {
    // 继承单机模式的基础配置
    ...SOLO_MODE_OPTIONS,

    // 联机特有配置（覆盖单机配置）
    activationDelay: DELAY_CONFIG.ACTIVATION_DELAY,  // 1s（标准延迟）
    windingThreshold: DELAY_CONFIG.WINDING_THRESHOLD,  // 0.5s
    windupThreshold: DELAY_CONFIG.WINDUP_THRESHOLD,  // 8 行触发（更容易触发）

    // 联机抵消策略（更严格）
    allowActiveCancel: true,     // 允许抵消已激活的
    allowWindingCancel: true,    // 允许抵消即将激活的
    allowQueuedCancel: false     // 不允许抵消排队中的（保持紧张感）
}

/**
 * 创建自定义配置
 * 用于房主创建自定义规则房间
 *
 * @param {Object} overrides - 覆盖的配置项
 * @returns {Object} 合并后的配置
 *
 * @example
 * // 创建一个低延迟、高上限的自定义房间
 * const customConfig = createCustomOptions({
 *   activationDelay: 300,
 *   maxB2BLevel: 20,
 *   maxFlushPerLock: 10
 * })
 */
export function createCustomOptions(overrides = {}) {
    return {
        ...MULTIPLAYER_MODE_OPTIONS,
        ...overrides
    }
}

// ==================== 默认导出 ====================
// 默认使用单机模式配置
export const DEFAULT_OPTIONS = SOLO_MODE_OPTIONS

// ==================== 配置验证函数 ====================

/**
 * 验证配置项的合法性
 * @param {Object} options - 配置对象
 * @returns {Object} { valid: boolean, errors: string[] }
 */
export function validateOptions(options) {
    const errors = []

    // 验证数值范围
    if (options.maxB2BLevel !== undefined) {
        if (options.maxB2BLevel < 1 || options.maxB2BLevel > 50) {
            errors.push('maxB2BLevel 必须在 1-50 之间')
        }
    }

    if (options.activationDelay !== undefined) {
        if (options.activationDelay < 0 || options.activationDelay > 5000) {
            errors.push('activationDelay 必须在 0-5000ms 之间')
        }
    }

    if (options.maxFlushPerLock !== undefined) {
        if (options.maxFlushPerLock < 1 || options.maxFlushPerLock > 50) {
            errors.push('maxFlushPerLock 必须在 1-50 之间')
        }
    }

    // 验证模式
    if (options.mode !== undefined) {
        if (!['multiplier', 'classic'].includes(options.mode)) {
            errors.push('mode 必须是 "multiplier" 或 "classic"')
        }
    }

    // 验证抵消策略
    if (options.cancelStrategy !== undefined) {
        if (!['LIFO', 'FIFO'].includes(options.cancelStrategy)) {
            errors.push('cancelStrategy 必须是 "LIFO" 或 "FIFO"')
        }
    }

    return {
        valid: errors.length === 0,
        errors: errors
    }
}

// ==================== 配置预设集合 ====================

/**
 * 预设配置集合（供 UI 快速选择）
 */
export const CONFIG_PRESETS = {
    // 标准模式
    standard: {
        name: '标准模式',
        description: '遵循 TETR.IO 标准规则',
        options: MULTIPLAYER_MODE_OPTIONS
    },

    // 休闲模式（更宽松）
    casual: {
        name: '休闲模式',
        description: '更长的反应时间，更少的垃圾行',
        options: createCustomOptions({
            activationDelay: 1500,
            windupThreshold: 6,
            maxFlushPerLock: 10,
            maxB2BLevel: 10
        })
    },

    // 竞技模式（更严格）
    competitive: {
        name: '竞技模式',
        description: '更短的反应时间，更多的垃圾行',
        options: createCustomOptions({
            activationDelay: 500,
            windupThreshold: 12,
            maxFlushPerLock: 30,
            maxB2BLevel: 20,
            allowQueuedCancel: false
        })
    },

    // 极限模式（最困难）
    extreme: {
        name: '极限模式',
        description: '瞬间激活，无上限垃圾行',
        options: createCustomOptions({
            activationDelay: 200,
            windupThreshold: 999,  // 禁用 Windup
            maxFlushPerLock: 50,
            maxB2BLevel: 30
        })
    }
}
