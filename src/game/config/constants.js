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
    BOMB: 8,
    GARBAGE: 99  // 垃圾行方块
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
    '#ff00ff', // Bomb - Magenta
    ...Array(90).fill(null), // 占位 9-98
    '#808080'  // 99: Garbage - Gray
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

// SRS Wall Kick Data (Standard)
// Standard SRS uses Y-Up coordinate system (Positive Y is Up)
export const JLSTZ_KICKS = {
    '0-1': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
    '1-0': [[0,0], [1,0], [1,-1], [0,2], [1,2]],
    '1-2': [[0,0], [1,0], [1,-1], [0,2], [1,2]],
    '2-1': [[0,0], [-1,0], [-1,1], [0,-2], [-1,-2]],
    '2-3': [[0,0], [1,0], [1,1], [0,-2], [1,-2]],
    '3-2': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
    '3-0': [[0,0], [-1,0], [-1,-1], [0,2], [-1,2]],
    '0-3': [[0,0], [1,0], [1,1], [0,-2], [1,-2]]
}

// TETR.IO SRS+ (I-piece kicks are symmetric about the y-axis)
export const I_KICKS = {
    '0-1': [[0,0], [1,0], [-2,0], [-2,-1], [1,2]],
    '1-0': [[0,0], [-1,0], [2,0], [-1,-2], [2,1]],
    '1-2': [[0,0], [-1,0], [2,0], [-1,2], [2,-1]],
    '2-1': [[0,0], [-2,0], [1,0], [-2,1], [1,-2]],
    '2-3': [[0,0], [2,0], [-1,0], [2,1], [-1,-2]],
    '3-2': [[0,0], [1,0], [-2,0], [1,2], [-2,-1]],
    '3-0': [[0,0], [1,0], [-2,0], [1,-2], [-2,1]],
    '0-3': [[0,0], [-1,0], [2,0], [2,-1], [-1,2]]
}

// 180 Degree Kicks (Tetr.io / Jstris Standard)
// Standard SRS+ (Y-Up)
export const KICKS_180 = {
    '0-2': [[0,0], [0,1], [1,1], [-1,1], [1,0], [-1,0]],
    '1-3': [[0,0], [1,0], [1,2], [1,1], [0,2], [0,1]],
    '2-0': [[0,0], [0,-1], [-1,-1], [1,-1], [-1,0], [1,0]],
    '3-1': [[0,0], [-1,0], [-1,2], [-1,1], [0,2], [0,1]]
}

// TETR.IO S/Z/I 180 Degree Kicks (only two tests, Y-Up)
export const SZI_180_KICKS = {
    '0-2': [[0,0], [0,1]],
    '1-3': [[0,0], [1,0]],
    '2-0': [[0,0], [0,-1]],
    '3-1': [[0,0], [-1,0]]
}

export const GAME_STATES = {
    READY: 'READY',         // 菜单/未开始
    PLAYING: 'PLAYING',     // 正常游戏进行中
    PAUSED: 'PAUSED',       // 暂停
    GAMEOVER: 'GAMEOVER',   // 结束
    ANIMATING: 'ANIMATING'  // 动画播放中 (预留)
}

export const GAME_MODES = {
    CLASSIC: 'CLASSIC',     // 经典模式 (无限)
    SPRINT: 'SPRINT',       // 40行竞速
    TRAINING: 'TRAINING'    // 全 Spin 训练
}

export const ACTIONS = {
    LEFT: 'left',
    RIGHT: 'right',
    SOFT_DROP: 'drop',
    HARD_DROP: 'hardDrop',
    ROTATE_CW: 'rotateCW',
    ROTATE_CCW: 'rotateCCW',
    ROTATE_180: 'rotate180',
    HOLD: 'hold',
    PAUSE: 'pause',
    THEME_LOCK: 'themeLock',
    THEME_SWITCH: 'themeSwitch',
    TOGGLE_AI: 'toggleAI',
    DEBUG_GARBAGE: 'debugGarbage',
    DEBUG_ATTACK: 'debugAttack'
}
