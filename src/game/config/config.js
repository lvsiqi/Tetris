export const LOCK_DELAY_MS = 350
export const DEFAULT_DROP_INTERVAL = 1000
export const FPS = 60
export const DAS = 130
export const ARR = 25
export const MAX_LOCK_RESETS = 10
export const MAX_SPEED_LEVEL = 20
export const GHOST_ALPHA = 0.35
export const GHOST_HIDE_HEIGHT = 16 // 设置为0以完全禁用投影
export const BOMB_BAG_PROBABILITY = 0.1 // 每个 Bag (7个方块) 出现炸弹的概率
export const MAX_FRAME_TIME = 100
export const SOFT_DROP_THRESHOLD = 600
export const DEFAULT_HAPTICS_ENABLED = true

// 优化后的速度曲线 (单位: ms)
// Lv1-5:  1000, 850, 700, 600, 500 (新手舒适区)
// Lv6-10: 400, 300, 200, 150, 120 (进阶挑战区)
// Lv11-15: 100, 90, 80, 70, 60    (高手反应区)
// Lv16-20: 50, 40, 30, 20, 16     (大师极限区)
export const LEVEL_SPEEDS = [
    1000, 850, 700, 600, 500, 
    400, 300, 200, 150, 120, 
    100, 90, 80, 70, 60, 
    50, 40, 30, 20, 16
]

export const SCORING = {
    BASE: [0, 100, 300, 500, 800],
    T_SPIN: [400, 800, 1200, 1600],
    MINI_T_SPIN: [100, 200, 400, 600],
    ALL_SPIN_PER_LINE: 400,
    COMBO_MULTIPLIER: 50,
    PERFECT_CLEAR: 2000,
    B2B_MULTIPLIER: 1.5
}

// AI 配置常量
export const MIN_AI_ACTION_DELAY = 8  // ms, AI 动作间隔下限
export const AI_THINK_DELAY_BASE = 100  // ms, AI 思考延迟基础值
export const AI_THINK_DELAY_DECREASE = 8  // ms, 每级减少的思考时间

// 粒子系统常量
export const MAX_ACTIVE_PARTICLES = 400  // 最大活跃粒子数（平衡性能和效果）
export const EXPLOSION_PARTICLE_COUNT = 30  // 爆炸粒子数量

// 炸弹系统常量
export const BOMB_EXPLOSION_RADIUS = 1  // 炸弹爆炸半径（1 表示 3x3 区域）
