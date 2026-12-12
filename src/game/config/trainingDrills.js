import { COLS, ROWS, BLOCK_TYPES } from './constants'

const emptyBoard = () =>
    Array.from({ length: ROWS }, () => Array(COLS).fill(BLOCK_TYPES.EMPTY))

/**
 * 造一个底部竖井：
 * - 井宽 holeEnd - holeStart + 1
 * - 井顶加一块“屋檐”，方便练习旋转塞入 / All-Spin
 */
function wellBoard(holeStart, holeEnd, roof = true, roofRow = ROWS - 2) {
    const board = emptyBoard()
    const top = ROWS - 4
    for (let y = top; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (x < holeStart || x > holeEnd) {
                board[y][x] = BLOCK_TYPES.I
            }
        }
    }
    if (roof && roofRow >= 0 && roofRow < ROWS) {
        board[roofRow][holeStart] = BLOCK_TYPES.I
    }
    return board
}

function tsdBoard() {
    const board = wellBoard(4, 6, false)
    board[15][4] = BLOCK_TYPES.I
    board[17][4] = BLOCK_TYPES.I
    board[17][6] = BLOCK_TYPES.I
    return board
}

export const TRAINING_DRILLS = [
    {
        id: 'tspin',
        name: 'T-Spin Double',
        kicker: 'T-SPIN DOUBLE',
        description: '已验证题面。提示：右移 1 格 → 顺转 1 次 → 落底 → 再顺转 1 次。',
        goalText: 'T-Spin Double · 2 行',
        piece: BLOCK_TYPES.T,
        board: tsdBoard(),
        goal: { spin: 't-spin', lines: 2 }
    },
    {
        id: 'free',
        name: '自由沙盒',
        kicker: 'SANDBOX',
        description: '空棋盘，没有目标。每一次锁定都会显示 Spin 类型和消行数。',
        goalText: '无目标 · 观察 Spin 判定',
        piece: null,
        board: emptyBoard(),
        goal: null
    }
]
