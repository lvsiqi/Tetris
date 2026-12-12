export const LOCK_DELAY_MS = 400
export const FPS = 60
export const DAS = 130
export const ARR = 25
export const MAX_LOCK_RESETS = 15  // 增加到 15 次，适应现代重力系统

// ============================================
// 锁定时间递减系统配置
// ============================================

// 锁定时间递减配置
export const LOCK_DELAY_SCALING = {
    // 开始缩短锁定时间的等级（低于此等级使用基础锁定时间）
    startLevel: 21,

    // 最小锁定时间（毫秒），不会低于此值
    minLockDelay: 200,

    // 每级减少的锁定时间（毫秒）
    decreasePerLevel: 20,

    // 是否启用锁定时间递减
    enabled: true
}
export const GHOST_ALPHA = 0.35
export const GHOST_HIDE_HEIGHT = 16 // 设置为0以完全禁用投影
export const BOMB_BAG_PROBABILITY = 0 // 每个 Bag (7个方块) 出现炸弹的概率
export const MAX_FRAME_TIME = 100
export const DEFAULT_HAPTICS_ENABLED = true

// ============================================
// 现代重力系统配置
// ============================================

// 软降倍率（软降时重力 x 此值）
export const SOFT_DROP_MULTIPLIER = 20

// 软降最小速度（G 值），确保低等级软降也足够快
// 1 = 每帧 1 格（60 格/秒），0.5 = 每帧 0.5 格（30 格/秒）
export const SOFT_DROP_MIN_GRAVITY = 1

// 重力曲线配置（G 值 = 行/帧 @ 60fps）
// 设计原则：低等级平缓，高等级陡峭，最高支持 20G
// G = 1/60 表示每帧下落 1/60 格，即 1 秒下落 1 格
// G = 1 表示每帧下落 1 格（1G 模式，60 格/秒）
// G = 20 表示每帧下落 20 格（20G 瞬落模式）
export const GRAVITY_CURVE = [
    // Level 1-5: 新手舒适区（约 1-2 秒落一格）
    1/60,      // Lv1:  1.00 秒/格
    1/52,      // Lv2:  0.87 秒/格
    1/45,      // Lv3:  0.75 秒/格
    1/38,      // Lv4:  0.63 秒/格
    1/30,      // Lv5:  0.50 秒/格

    // Level 6-10: 进阶挑战区（约 0.2-0.4 秒落一格）
    1/24,      // Lv6:  0.40 秒/格
    1/18,      // Lv7:  0.30 秒/格
    1/12,      // Lv8:  0.20 秒/格
    1/9,       // Lv9:  0.15 秒/格
    1/7,       // Lv10: 0.12 秒/格

    // Level 11-15: 高手反应区（约 4-10 格/秒）
    1/6,       // Lv11: ~10 格/秒
    1/5,       // Lv12: ~12 格/秒
    1/4,       // Lv13: ~15 格/秒
    1/3,       // Lv14: ~20 格/秒
    1/2,       // Lv15: ~30 格/秒

    // Level 16-20: 大师极限区（接近瞬落）
    1/1.5,     // Lv16: ~40 格/秒
    1,         // Lv17: 1G（60 格/秒）
    2,         // Lv18: 2G
    5,         // Lv19: 5G
    20,        // Lv20: 20G（瞬落）
]

// ============================================
// 评分系统配置
// ============================================

export const SCORING = {
    BASE: [0, 100, 300, 500, 800],
    T_SPIN: [400, 800, 1200, 1600],
    MINI_T_SPIN: [100, 200, 400, 600],
    ALL_SPIN_PER_LINE: 400,
    COMBO_MULTIPLIER: 50,
    PERFECT_CLEAR: 2000,
    B2B_MULTIPLIER: 1.5
}

// 粒子系统常量
export const MAX_ACTIVE_PARTICLES = 400  // 最大活跃粒子数（平衡性能和效果）
export const EXPLOSION_PARTICLE_COUNT = 30  // 爆炸粒子数量

// 炸弹系统常量
export const BOMB_EXPLOSION_RADIUS = 1  // 炸弹爆炸半径（1 表示 3x3 区域）

// ============================================
// 音效音量配置
// ============================================

export const SOUND_VOLUMES = {
    MOVE: 0.075,        // 移动音效（最轻）
    ROTATE: 0.06,       // 旋转音效
    LAND: 0.17,         // 触底音效
    DROP: 0.32,         // 硬降/锁定音效
    CLEAR: 0.12,        // 消行音效
    GAME_OVER: 0.3,     // 游戏结束音效
    PAUSE: 0.1,         // 暂停音效
    RESUME: 0.1,        // 恢复音效
    EXPLODE: 0.4,       // 爆炸音效（最响）
    MILESTONE: 0.1,     // 里程碑音效
    RECEIVE_LOW: 0.12,  // 接收垃圾行音效（低频部分）
    RECEIVE_HIGH: 0.08, // 接收垃圾行音效（高频部分）
    COUNTDOWN: 0.06,    // 倒计时提示
    GO: 0.1,            // 倒计时结束
    LEVEL_UP: 0.1,      // 升级
    VICTORY: 0.2        // 竞速完成 / 胜利
}
