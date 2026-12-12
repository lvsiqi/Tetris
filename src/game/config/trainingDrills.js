import { COLS, ROWS, BLOCK_TYPES } from './constants'

const emptyBoard = () =>
    Array.from({ length: ROWS }, () => Array(COLS).fill(BLOCK_TYPES.EMPTY))

/**
 * 造一个底部竖井：
 * - 井宽 holeEnd - holeStart + 1
 * - 井顶加一块“屋檐”，方便练习旋转塞入 / All-Spin
 */
function wellBoard(holeStart, holeEnd, roof = true) {
    const board = emptyBoard()
    const top = ROWS - 4
    for (let y = top; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (x < holeStart || x > holeEnd) {
                board[y][x] = BLOCK_TYPES.I
            }
        }
    }
    if (roof && top > 0) {
        board[top - 1][holeStart] = BLOCK_TYPES.I
    }
    return board
}

export const TRAINING_DRILLS = [
    {
        id: 'tspin',
        name: 'T-Spin 槽',
        kicker: 'T-SPIN',
        description: '三格宽竖井 + 屋檐。试着用 T 旋转进入并消除至少一行。',
        goalText: 'T-Spin · 至少 1 行',
        piece: BLOCK_TYPES.T,
        board: wellBoard(4, 6, true),
        goal: { spin: 't-spin', lines: 1 }
    },
    {
        id: 'allspin',
        name: 'All-Spin 井',
        kicker: 'ALL-SPIN',
        description: '两格宽窄井。S / Z / L / J / I 都可以尝试，检测任意 Spin。',
        goalText: '任意 Spin · 至少 1 行',
        piece: BLOCK_TYPES.S,
        board: wellBoard(4, 5, true),
        goal: { spin: 'any', lines: 1 }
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
