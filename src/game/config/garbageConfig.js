/**
 * 垃圾行系统配置
 * 基于 Tetr.io 的 Multiplier Combo 系统
 */

// 基础攻击伤害表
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

    // All-Spin (其他方块旋转)
    'i-spin': 4,
    'j-spin': 4,
    'l-spin': 4,
    's-spin': 4,
    'z-spin': 4,
    'o-spin': 4
}

// Combo 加成配置
export const COMBO_CONFIG = {
    // Multiplier 模式 (Tetr.io 默认)
    // 公式: damage = base × (1 + multiplier × combo)
    MULTIPLIER: 0.25,

    // Classic 模式 (传统俄罗斯方块)
    // 公式: damage = base + (classic × combo)
    CLASSIC: 0.5
}

// 特殊奖励
export const BONUS = {
    PERFECT_CLEAR: 10,      // 全清奖励（固定值）
    GARBAGE_CLEAR: 1,       // 清除垃圾行奖励（Tetris/T-Spin）
    B2B: 1,                 // Back-to-Back 奖励
    B2B_CHARGE_START: 4,    // B2B 充能开始阈值
    B2B_CHARGE_POWER: 4     // Surge 基础威力
}

// 垃圾行限制
export const LIMITS = {
    MAX_PENDING_QUEUE: 99,   // 最大待接收垃圾行队列
    MAX_FLUSH_PER_LOCK: 20,  // 每次锁定最多插入垃圾行数
    GARBAGE_DELAY_FRAMES: 20 // 垃圾行传输延迟（帧数）
}

// Difficult Clear 判定（触发 B2B 的动作）
export const DIFFICULT_CLEARS = [
    'tetris',
    't-spin-0',
    't-spin-1',
    't-spin-2',
    't-spin-3',
    't-spin-mini-0',
    't-spin-mini-1',
    't-spin-mini-2',
    'i-spin',
    'j-spin',
    'l-spin',
    's-spin',
    'z-spin',
    'o-spin'
]

// 默认配置
export const DEFAULT_OPTIONS = {
    mode: 'multiplier',         // 'multiplier' | 'classic'
    enableB2BCharge: true,      // 是否启用 B2B Charge (Surge)
    b2bChargeStartAt: BONUS.B2B_CHARGE_START,
    b2bChargePower: BONUS.B2B_CHARGE_POWER,
    maxPendingGarbage: LIMITS.MAX_PENDING_QUEUE,
    maxFlushPerLock: LIMITS.MAX_FLUSH_PER_LOCK,
    garbageDelayFrames: LIMITS.GARBAGE_DELAY_FRAMES
}
