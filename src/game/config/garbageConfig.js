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
    TANK_DELAY: 800,          // TETR.IO 风格坦克延迟（ms），每次消行重置

    // 接收槽（Incoming Queue）
    MAX_INCOMING: 99,         // 最大接收槽容量
    MAX_ACTIVE: 20,           // 最大激活垃圾行数（超过部分排队）
    MAX_FLUSH_PER_LOCK: 20     // 每次锁定最多插入垃圾行数（建议 8-10，防止瞬间暴毙）
}

// ==================== 视觉反馈配置 ====================
export const VISUAL_CONFIG = {
    // 攻击槽颜色阈值（根据行数变色）
    OUTGOING_COLORS: [
        { threshold: 0, color: '#00f2ff', label: 'safe' },      // 青色 (0-3行)
        { threshold: 4, color: '#ffcc00', label: 'warning' },   // 黄色 (4-7行)
        { threshold: 8, color: '#ff6600', label: 'danger' },    // 橙色 (8-11行)
        { threshold: 12, color: '#ff0033', label: 'critical' }  // 红色 (12行以上)
    ]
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
    STRATEGY: 'FIFO',             // 'LIFO' (后进先出) | 'FIFO' (先进先出)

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

// ==================== 基础配置构建函数 ====================

/**
 * 创建基础配置（所有配置的公共部分）
 * @private
 */
function createBaseOptions() {
    return {
        // Combo 模式
        mode: COMBO_CONFIG.MODE,

        // B2B 配置
        enableB2BCharge: B2B_CONFIG.ENABLE_CHARGE,
        maxB2BLevel: B2B_CONFIG.MAX_LEVEL,
        b2bChargeStartAt: B2B_CONFIG.CHARGE_START,
        b2bChargePower: B2B_CONFIG.CHARGE_POWER,

        // 队列限制
        maxOutgoing: QUEUE_LIMITS.MAX_OUTGOING,
        tankDelay: QUEUE_LIMITS.TANK_DELAY,
        maxIncoming: QUEUE_LIMITS.MAX_INCOMING,
        maxActive: QUEUE_LIMITS.MAX_ACTIVE,
        maxFlushPerLock: QUEUE_LIMITS.MAX_FLUSH_PER_LOCK,

        // Windup 配置
        windupChunkSize: DELAY_CONFIG.WINDUP_CHUNK_SIZE,
        windupChunkDelay: DELAY_CONFIG.WINDUP_CHUNK_DELAY,

        // 抵消策略
        cancelStrategy: CANCEL_CONFIG.STRATEGY,

        // 洞口生成
        avoidSameHole: HOLE_CONFIG.AVOID_SAME_HOLE,
        sameHoleProbability: HOLE_CONFIG.SAME_HOLE_PROBABILITY,
        minHoleColumn: HOLE_CONFIG.MIN_COLUMN,
        maxHoleColumn: HOLE_CONFIG.MAX_COLUMN
    }
}

// ==================== 配置预设集合 ====================

/**
 * 预设配置集合（供 UI 快速选择）
 * 所有模式都从这里统一管理
 */
export const CONFIG_PRESETS = {
    // 单机练习模式（快速反馈）
    solo: {
        id: 'solo',
        name: '单机练习',
        description: '更短的延迟，适合练习和熟悉游戏',
        icon: '🎮',
        options: {
            ...createBaseOptions(),
            activationDelay: 500,         // 0.5s（快速反馈）
            windingThreshold: 250,        // 0.25s
            windupThreshold: 10,          // 10 行以上才触发 Windup
            maxFlushPerLock: 20,
            allowActiveCancel: true,
            allowWindingCancel: true,
            allowQueuedCancel: false
        }
    },

    // 标准模式（TETR.IO 规则）
    standard: {
        id: 'standard',
        name: '标准模式',
        description: '遵循 TETR.IO 标准规则，平衡的竞技体验',
        icon: '⚖️',
        options: {
            ...createBaseOptions(),
            activationDelay: DELAY_CONFIG.ACTIVATION_DELAY,  // 1s
            windingThreshold: DELAY_CONFIG.WINDING_THRESHOLD,  // 0.5s
            windupThreshold: DELAY_CONFIG.WINDUP_THRESHOLD,  // 8 行
            maxFlushPerLock: 20,
            allowActiveCancel: true,
            allowWindingCancel: true,
            allowQueuedCancel: false
        }
    },

    // 休闲模式（更宽松）
    casual: {
        id: 'casual',
        name: '休闲模式',
        description: '更长的反应时间，更少的垃圾行，适合新手',
        icon: '😊',
        options: {
            ...createBaseOptions(),
            activationDelay: 1500,        // 1.5s
            windingThreshold: 750,        // 0.75s
            windupThreshold: 6,           // 6 行触发
            maxFlushPerLock: 10,          // 单次最多 10 行
            maxB2BLevel: 10,              // B2B 上限降低
            allowActiveCancel: true,
            allowWindingCancel: true,
            allowQueuedCancel: false
        }
    },

    // 竞技模式（更严格）
    competitive: {
        id: 'competitive',
        name: '竞技模式',
        description: '更短的反应时间，更多的垃圾行，高手对决',
        icon: '🔥',
        options: {
            ...createBaseOptions(),
            activationDelay: 500,         // 0.5s
            windingThreshold: 250,        // 0.25s
            windupThreshold: 12,          // 12 行才触发
            maxFlushPerLock: 30,          // 单次最多 30 行
            maxB2BLevel: 20,              // B2B 上限提高
            allowActiveCancel: true,
            allowWindingCancel: true,
            allowQueuedCancel: false
        }
    },

    // 极限模式（最困难）
    extreme: {
        id: 'extreme',
        name: '极限模式',
        description: '瞬间激活，无上限垃圾行，极致挑战',
        icon: '💀',
        options: {
            ...createBaseOptions(),
            activationDelay: 200,         // 0.2s（瞬间）
            windingThreshold: 100,        // 0.1s
            windupThreshold: 999,         // 禁用 Windup
            maxFlushPerLock: 50,          // 单次最多 50 行
            maxB2BLevel: 30,              // B2B 无限制
            allowActiveCancel: true,
            allowWindingCancel: true,
            allowQueuedCancel: false
        }
    }
}

/**
 * 向后兼容：单机模式配置
 * @deprecated 请使用 CONFIG_PRESETS.solo.options
 */
export const SOLO_MODE_OPTIONS = CONFIG_PRESETS.solo.options

/**
 * 向后兼容：联机模式配置
 * @deprecated 请使用 CONFIG_PRESETS.standard.options
 */
export const MULTIPLAYER_MODE_OPTIONS = CONFIG_PRESETS.standard.options

/**
 * 创建自定义配置
 * @param {Object} overrides - 覆盖的配置项
 * @returns {Object} 合并后的配置
 */
export function createCustomOptions(overrides = {}) {
    return {
        ...CONFIG_PRESETS.standard.options,
        ...overrides
    }
}

// ==================== 默认导出 ====================
export const DEFAULT_OPTIONS = CONFIG_PRESETS.solo.options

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

// ==================== 辅助函数 ====================

/**
 * 获取预设配置列表（用于 UI 下拉框）
 */
export function getPresetList() {
    return Object.entries(CONFIG_PRESETS).map(([key, preset]) => ({
        value: key,
        label: preset.name,
        description: preset.description,
        icon: preset.icon
    }))
}

/**
 * 根据 ID 获取预设配置
 */
export function getPresetById(presetId) {
    return CONFIG_PRESETS[presetId] || CONFIG_PRESETS.standard
}
