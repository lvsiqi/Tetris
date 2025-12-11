export const LOCK_DELAY_MS = 350
export const DEFAULT_DROP_INTERVAL = 1000
export const FPS = 60
export const DAS = 130
export const ARR = 25
export const MAX_LOCK_RESETS = 10
export const MAX_SPEED_LEVEL = 20
export const GHOST_ALPHA = 0.35
export const GHOST_HIDE_HEIGHT = 12 // 设置为0以完全禁用投影
export const BOMB_PROBABILITY = 0.03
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
