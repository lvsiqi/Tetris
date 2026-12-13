import { COLS, ROWS, BLOCK_TYPES } from '../config/constants'
import { BOMB_EXPLOSION_RADIUS } from '../config/config'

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
        const clearedRows = []
        let clearedGarbage = false // 是否消除了垃圾行

        // 1. 收集满行信息
        for (let y = this.matrix.length - 1; y >= 0; --y) {
            let isFull = true
            for (let x = 0; x < this.matrix[y].length; ++x) {
                if (this.matrix[y][x] === 0) {
                    isFull = false
                    break
                }
            }

            if (isFull) {
                // 检查是否包含垃圾行
                const hasGarbage = this.matrix[y].some(cell => cell === BLOCK_TYPES.GARBAGE)
                if (hasGarbage) {
                    clearedGarbage = true
                }

                clearedRows.push({
                    index: y,
                    data: [...this.matrix[y]]
                })
                rowCount++
            }
        }

        // 如果没有消除，直接返回
        if (rowCount === 0) {
            return { rowCount, clearedRows, clearedGarbage: false }
        }

        // 2. 构建新矩阵：保留未消除的行
        const newMatrix = this.matrix.filter((row, index) => {
            // 检查该行是否在 clearedRows 中
            return !clearedRows.some(c => c.index === index)
        })

        // 3. 顶部补齐空行
        while (newMatrix.length < this.height) {
            newMatrix.unshift(new Array(this.width).fill(0))
        }

        // 4. 更新矩阵
        this.matrix = newMatrix

        return {
            rowCount,
            clearedRows, // 包含 {index, data}，用于播放爆炸特效
            clearedGarbage // 是否消除了垃圾行
        }
    }

    isEmpty() {
        return this.matrix.every(row => row.every(cell => cell === 0))
    }

    /**
     * 检查行是否包含垃圾行方块
     */
    containsGarbage(rowIndex) {
        if (rowIndex < 0 || rowIndex >= this.height) return false
        return this.matrix[rowIndex].some(cell => cell === BLOCK_TYPES.GARBAGE)
    }

    /**
     * 插入垃圾行到场地底部
     * @param {Array} garbageLines - 垃圾行数据 [{holeColumn, fromPlayer}]
     * @returns {boolean} 是否插入成功（未溢出）
     */
    insertGarbage(garbageLines) {
        if (!garbageLines || garbageLines.length === 0) return true

        const lineCount = garbageLines.length
        // 一次插入达到整个场地高度就不可能还有空间，直接判溢出，
        // 同时避免 lineCount > height 时访问不存在的顶部行。
        if (lineCount >= this.height) return false

        let overflow = false

        // 检查是否会溢出（顶部行是否为空）
        for (let i = 0; i < lineCount; i++) {
            const row = this.matrix[i]
            if (row.some(cell => cell !== 0)) {
                overflow = true
                break
            }
        }

        // 1. 将现有内容向上移动
        const newMatrix = []
        for (let y = lineCount; y < this.height; y++) {
            newMatrix.push([...this.matrix[y]])
        }

        // 2. 底部插入垃圾行
        garbageLines.forEach(garbage => {
            const row = new Array(this.width).fill(BLOCK_TYPES.GARBAGE)
            const rawHole = Math.floor(Number(garbage?.holeColumn))
            const hole = Number.isFinite(rawHole) && rawHole >= 0 && rawHole < this.width
                ? rawHole
                : Math.floor(Math.random() * this.width)
            row[hole] = 0 // 洞口
            newMatrix.push(row)
        })

        // 3. 更新矩阵
        this.matrix = newMatrix

        return !overflow
    }

    // 处理炸弹爆炸清除
    explode(bombs) {
        const explodedCells = [] // 记录被炸掉的格子 {x, y, color}

        bombs.forEach(b => {
            for (let dy = -BOMB_EXPLOSION_RADIUS; dy <= BOMB_EXPLOSION_RADIUS; dy++) {
                for (let dx = -BOMB_EXPLOSION_RADIUS; dx <= BOMB_EXPLOSION_RADIUS; dx++) {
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

    /**
     * NEW: 导出棋盘矩阵的深拷贝（用于网络同步）
     * @returns {Array} 深拷贝的矩阵数据
     */
    exportMatrix() {
        return this.matrix.map(row => [...row])
    }
}
