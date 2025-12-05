import { COLS, ROWS, BLOCK_TYPES } from '../config/constants'

export class Arena {
    constructor(w = COLS, h = ROWS) {
        this.width = w
        this.height = h
        this.matrix = this.createMatrix(w, h)
    }

    createMatrix(w, h) {
        const matrix = []
        while (h--) {
            matrix.push(new Array(w).fill(0))
        }
        return matrix
    }

    reset() {
        this.matrix = this.createMatrix(this.width, this.height)
    }

    // 将方块合并到场地中
    merge(piece) {
        const bombs = []
        let isOffScreen = false

        piece.matrix.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value !== 0) {
                    const boardY = y + piece.y
                    const boardX = x + piece.x

                    // 严格检查边界
                    if (boardY >= 0 && boardY < this.height && boardX >= 0 && boardX < this.width) {
                        this.matrix[boardY][boardX] = value
                        if (value === BLOCK_TYPES.BOMB) {
                            bombs.push({x: boardX, y: boardY})
                        }
                    } else if (boardY < 0) {
                        // 溢出屏幕上方
                        isOffScreen = true
                    }
                }
            })
        })

        return { bombs, isOffScreen }
    }

    // 扫描并清除满行
    sweep() {
        let rowCount = 0
        const clearedRows = [] // 记录被清除的行索引（用于特效）
        const rowsToClear = [] // 待清除的行

        // 第一步：识别满行
        outer: for (let y = this.matrix.length - 1; y >= 0; --y) {
            for (let x = 0; x < this.matrix[y].length; ++x) {
                if (this.matrix[y][x] === 0) {
                    continue outer
                }
            }
            rowsToClear.push(y)
        }

        // 第二步：执行清除（从原来的逻辑迁移过来）
        // 注意：原来的逻辑是 splice 后 unshift，这会改变索引。
        // 为了保持逻辑一致，我们需要按顺序处理。
        // 原逻辑：
        // outer: for (let y = this.board.length - 1; y >= 0; --y) {
        //     ... check ...
        //     this.board.splice(y, 1)[0].fill(0)
        //     this.board.unshift(row)
        //     ++y // 因为删了一行，当前索引指向了下一行（原来的上一行），所以要 ++y 抵消循环的 --y，重新检查这一行
        // }
        
        // 我们这里直接复用原逻辑的修改方式，但把副作用（特效）分离出去
        outer: for (let y = this.matrix.length - 1; y >= 0; --y) {
            for (let x = 0; x < this.matrix[y].length; ++x) {
                if (this.matrix[y][x] === 0) {
                    continue outer
                }
            }
            
            // 记录这一行的数据用于特效（在被清空前）
            // 注意：我们需要克隆这一行，因为后面会 fill(0)
            clearedRows.push({
                index: y,
                data: [...this.matrix[y]]
            })

            const row = this.matrix.splice(y, 1)[0].fill(0)
            this.matrix.unshift(row)
            ++y
            rowCount++
        }

        // 检查全清
        const isPerfectClear = this.matrix.every(row => row.every(cell => cell === 0))

        return {
            rowCount,
            clearedRows, // 包含 {index, data}，用于播放爆炸特效
            isPerfectClear
        }
    }

    // 处理炸弹爆炸清除
    explode(bombs) {
        const explodedCells = [] // 记录被炸掉的格子 {x, y, color}

        bombs.forEach(b => {
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const ny = b.y + dy
                    const nx = b.x + dx
                    if (ny >= 0 && ny < this.height && nx >= 0 && nx < this.width) {
                        if (this.matrix[ny][nx] !== 0) {
                            explodedCells.push({
                                x: nx, 
                                y: ny, 
                                value: this.matrix[ny][nx]
                            })
                            this.matrix[ny][nx] = 0
                        }
                    }
                }
            }
        })

        return explodedCells
    }
}
