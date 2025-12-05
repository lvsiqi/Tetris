export const COLS = 10
export const ROWS = 20
export const BLOCK_SIZE = 30
export const NEXT_BLOCK_SIZE = 25

export const BLOCK_TYPES = {
    EMPTY: 0,
    I: 1,
    J: 2,
    L: 3,
    O: 4,
    S: 5,
    T: 6,
    Z: 7,
    BOMB: 8
}

export const COLORS = [
    null,
    '#00f0f0', // I - Cyan
    '#0000f0', // J - Blue
    '#f0a000', // L - Orange
    '#f0f000', // O - Yellow
    '#00f000', // S - Green
    '#a000f0', // T - Purple
    '#f00000', // Z - Red
    '#ff00ff'  // Bomb - Magenta
]

export const SHAPES = [
    [],
    [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
    [[2, 0, 0], [2, 2, 2], [0, 0, 0]], // J
    [[0, 0, 3], [3, 3, 3], [0, 0, 0]], // L
    [[4, 4], [4, 4]], // O
    [[0, 5, 5], [5, 5, 0], [0, 0, 0]], // S
    [[0, 6, 0], [6, 6, 6], [0, 0, 0]], // T
    [[7, 7, 0], [0, 7, 7], [0, 0, 0]], // Z
    [[8]] // Bomb
]

// Game Configuration
export const LOCK_DELAY_MS = 300
export const DEFAULT_DROP_INTERVAL = 1000
export const FPS = 60
export const DAS = 130
export const ARR = 25
export const MAX_LOCK_RESETS = 10
export const MAX_SPEED_LEVEL = 20
export const GHOST_ALPHA = 0.4
export const GHOST_HIDE_HEIGHT = 15 // 当堆叠高度超过此值时，隐藏幽灵方块
export const BOMB_PROBABILITY = 0.03 // 炸弹方块出现的概率

export const SCORING = {
    BASE: [0, 100, 300, 500, 800],
    T_SPIN: [400, 800, 1200, 1600],
    MINI_T_SPIN: [100, 200, 400, 600],
    ALL_SPIN_PER_LINE: 400,
    COMBO_MULTIPLIER: 50,
    PERFECT_CLEAR: 2000,
    B2B_MULTIPLIER: 1.5
}

// SRS Wall Kick Data (Standard)
// Adapted for Y-Down coordinate system (Y values inverted from standard SRS)
export const JLSTZ_KICKS = {
    '0-1': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
    '1-0': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
    '1-2': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
    '2-1': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
    '2-3': [[0,0], [1,0], [1,-1], [0,2], [1,2]],
    '3-2': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
    '3-0': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
    '0-3': [[0,0], [1,0], [1,-1], [0,2], [1,2]]
}

export const I_KICKS = {
    '0-1': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
    '1-0': [[0,0], [2,0], [-1,0], [2,-1], [-1,2]],
    '1-2': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]],
    '2-1': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
    '2-3': [[0,0], [2,0], [-1,0], [2,-1], [-1,2]],
    '3-2': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
    '3-0': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
    '0-3': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]]
}

// 180 Degree Kicks (Tetr.io / Jstris Standard)
// Adapted for Y-Down
export const KICKS_180 = {
    '0-2': [[0,0], [0,-1], [1,-1], [-1,-1], [1,0], [-1,0]],
    '1-3': [[0,0], [1,0], [1,-2], [1,-1], [0,-2], [0,-1]],
    '2-0': [[0,0], [0,1], [-1,1], [1,1], [-1,0], [1,0]],
    '3-1': [[0,0], [-1,0], [-1,-2], [-1,-1], [0,-2], [0,-1]]
}
