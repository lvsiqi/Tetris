import { COLS, ROWS, BLOCK_TYPES } from '../config/constants'
import { DEFAULT_AI_WEIGHTS } from '../config/aiConfig'
import { BOMB_EXPLOSION_RADIUS } from '../config/config'
import { CollisionDetector } from '../utils/CollisionDetector'
import { Rules } from '../utils/Rules'

/**
 * TetrisAI - A heuristic-based AI for Tetris
 * Based on El-Tetris algorithm principles
 */
export class TetrisAI {
    constructor(weights = {}) {
        // Default weights (tuned based on El-Tetris/Dellacherie)
        this.weights = {
            ...DEFAULT_AI_WEIGHTS,
            ...weights
        }
        
        // Memory Optimization: Object Pool for Grids
        this.gridPool = []
    }

    _allocateGrid() {
        if (this.gridPool.length > 0) {
            return this.gridPool.pop()
        }
        // Create new empty grid structure (ROWS x COLS)
        return Array.from({ length: ROWS }, () => new Array(COLS).fill(0))
    }

    _releaseGrid(grid) {
        if (grid && this.gridPool.length < 20) { // Limit pool size
            this.gridPool.push(grid)
        }
    }

    _copyGrid(source, target) {
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                target[r][c] = source[r][c]
            }
        }
    }

    /**
     * Main entry point to get the best move
     * @param {Array<Array<number>>} grid The current game board
     * @param {Piece} currentPiece The current falling piece
     * @param {Piece} nextPiece The next piece in queue
     * @param {Piece} holdPiece The piece currently in hold (can be null)
     * @returns {Object} { rotation, x, shouldHold, score }
     */
    getBestMove(grid, currentPiece, nextPiece, holdPiece) {
        let bestScore = -Infinity
        let bestMove = null

        // Beam Search Parameters
        const BEAM_WIDTH = this.weights.beamWidth ?? 8

        // 1. Evaluate playing the current piece
        // Use BFS to find all reachable positions (including spins/tucks)
        const currentMoves = this.getReachableMoves(grid, currentPiece)
        
        // First pass: Evaluate all current moves (1-step)
        let rankedMoves = []
        for (const move of currentMoves) {
            const score = this.evaluateMove(grid, move, currentPiece.type)
            rankedMoves.push({ move, score, shouldHold: false })
        }

        // 2. Evaluate holding (swapping)
        let pieceToPlay = holdPiece
        let nextForLookahead = nextPiece

        if (!holdPiece) {
            pieceToPlay = nextPiece
            // If we use next piece now, the "next" for lookahead is unknown (from bag), 
            // so we might skip 2-step or just evaluate 1-step for the swapped piece.
            nextForLookahead = null 
        }

        if (pieceToPlay) {
            // Ensure pieceToPlay starts at spawn position for BFS
            // Clone it to avoid modifying the original holdPiece state
            const simPiece = pieceToPlay.clone()
            simPiece.x = Math.floor((COLS - simPiece.matrix[0].length) / 2)
            simPiece.y = 0
            
            // Use BFS for hold piece too
            const holdMoves = this.getReachableMoves(grid, simPiece)
            for (const move of holdMoves) {
                const score = this.evaluateMove(grid, move, pieceToPlay.type)
                rankedMoves.push({ move, score, shouldHold: true })
            }
        }

        // Sort moves by 1-step score (descending)
        rankedMoves.sort((a, b) => b.score - a.score)

        // Pruning: Keep only top N moves for deep search
        const candidates = rankedMoves.slice(0, BEAM_WIDTH)

        // Second pass: 2-Step Lookahead for candidates
        for (const candidate of candidates) {
            let totalScore = candidate.score
            const { move, shouldHold } = candidate
            
            // Determine which piece is "next" based on whether we held or not
            const actualNextPiece = shouldHold ? (holdPiece ? nextForLookahead : null) : nextPiece

            if (actualNextPiece) {
                // Simulate the first move to get the resulting grid
                // Use a temp grid from pool for the intermediate state
                const nextGrid = this._allocateGrid()
                this.simulateMove(grid, move, nextGrid)
                
                // For lookahead, use BFS but don't collect paths for performance
                // This ensures we find spins/tucks for the second piece too
                const nextMoves = this.getReachableMoves(nextGrid, actualNextPiece, false)
                
                let maxNextScore = -Infinity
                for (const nextMove of nextMoves) {
                    const nextScore = this.evaluateMove(nextGrid, nextMove, actualNextPiece.type)
                    if (nextScore > maxNextScore) {
                        maxNextScore = nextScore
                    }
                }
                
                // Release the intermediate grid
                this._releaseGrid(nextGrid)
                
                if (maxNextScore !== -Infinity) {
                    totalScore += maxNextScore
                } else {
                    totalScore = -Infinity // Dead end
                }
            }

            if (totalScore > bestScore) {
                bestScore = totalScore
                bestMove = { ...move, shouldHold }
            }
        }

        if (!bestMove) {
            // Fallback if all deep searches failed (should be rare unless game over)
            if (rankedMoves.length > 0) {
                const fallback = rankedMoves[0]
                return {
                    bestRotation: fallback.move.rotation,
                    bestX: fallback.move.x,
                    bestY: fallback.move.y,
                    shouldHold: fallback.shouldHold,
                    score: fallback.score,
                    path: fallback.move.path // Use the path found by BFS
                }
            }
            return { bestRotation: 0, bestX: 0, shouldHold: false, score: -Infinity }
        }

        // Generate path for the best move
        // Note: If we held, the path is for the NEW piece (which is holdPiece or nextPiece).
        // The engine handles the hold action, then asks AI again.
        // So if shouldHold is true, we don't need a path yet.
        let path = []
        if (!bestMove.shouldHold) {
             // Use the path already calculated by getReachableMoves
             path = bestMove.path
        }

        return {
            bestRotation: bestMove.rotation,
            bestX: bestMove.x,
            bestY: bestMove.y,
            shouldHold: bestMove.shouldHold,
            score: bestScore,
            path: path
        }
    }

    /**
     * Generates all possible final positions (rotation, x, y) for a piece
     * Uses BFS to find ALL reachable states, including those requiring spins/tucks.
     * @param {boolean} collectPath - 是否收集路径（前瞻时可禁用以提升性能）
     * @param {number} maxStates - 最大搜索状态数（默认从配置读取）
     */
    getReachableMoves(grid, piece, collectPath = true, maxStates = null) {
        const stateLimit = maxStates ?? this.weights.maxBfsStates ?? 50000
        const visited = new Set()
        const landingSpots = []

        // Queue: { x, y, rotation, matrix, path, lastAction, lastKickIndex }
        const queue = []

        const startNode = {
            x: piece.x,
            y: piece.y,
            rotation: piece.rotation,
            matrix: piece.matrix,
            path: [],
            lastAction: null,
            lastKickIndex: 0
        }

        queue.push(startNode)
        visited.add(`${startNode.x},${startNode.y},${startNode.rotation}`)

        while (queue.length > 0) {
            // 安全限制：防止极端棋盘状态下搜索过久
            if (visited.size >= stateLimit) {
                break
            }

            const current = queue.shift()

            // Check if this is a landing spot (cannot move down)
            if (CollisionDetector.check(grid, current.matrix, current.x, current.y + 1)) {
                landingSpots.push({
                    x: current.x,
                    y: current.y,
                    rotation: current.rotation,
                    matrix: current.matrix,
                    path: current.path,
                    lastAction: current.lastAction,
                    lastKickIndex: current.lastKickIndex
                })
            }

            // Explore neighbors (CW, CCW, 180, D, L, R)
            // Optimization: Try rotations first to prioritize spin paths in case of same-depth collision
            const moves = [
                { action: 'CW', dx: 0, dy: 0, dr: 1 },
                { action: 'CCW', dx: 0, dy: 0, dr: -1 },
                { action: '180', dx: 0, dy: 0, dr: 2 },
                { action: 'D', dx: 0, dy: 1, dr: 0 },
                { action: 'L', dx: -1, dy: 0, dr: 0 },
                { action: 'R', dx: 1, dy: 0, dr: 0 }
            ]

            for (const move of moves) {
                const nextRotation = (current.rotation + move.dr + 4) % 4
                let nextX = current.x + move.dx
                let nextY = current.y + move.dy
                let nextMatrix = current.matrix
                let kickIndex = 0

                // Check validity
                if (move.dr !== 0) { // Rotation
                    nextMatrix = current.matrix.map(row => [...row])
                    this.rotateMatrix(nextMatrix, move.dr)

                    const kicks = Rules.getKicks(piece.type, current.rotation, nextRotation)
                    let kicked = false

                    for (let i = 0; i < kicks.length; i++) {
                        const [kdx, kdy] = kicks[i]
                        // SRS Y-Up: Positive dy means UP, so we subtract from Y-Down coordinate
                        if (!CollisionDetector.check(grid, nextMatrix, current.x + kdx, current.y - kdy)) {
                            nextX = current.x + kdx
                            nextY = current.y - kdy
                            kickIndex = i
                            kicked = true
                            break
                        }
                    }

                    if (!kicked) continue
                } else {
                    if (CollisionDetector.check(grid, current.matrix, nextX, nextY)) {
                        continue
                    }
                }

                const stateKey = `${nextX},${nextY},${nextRotation}`
                if (!visited.has(stateKey)) {
                    visited.add(stateKey)

                    queue.push({
                        x: nextX,
                        y: nextY,
                        rotation: nextRotation,
                        matrix: nextMatrix,
                        path: collectPath ? [...current.path, move.action] : [],
                        lastAction: move.action,
                        lastKickIndex: move.dr !== 0 ? kickIndex : current.lastKickIndex
                    })
                }
            }
        }

        return landingSpots
    }

    /**
     * Helper to rotate piece matrix
     * Supports 90 deg clockwise (1), counter-clockwise (-1), and 180 deg (2)
     */
    rotateMatrix(matrix, dir = 1) {
        const N = matrix.length
        if (dir === 1) {
            // Clockwise (90°)
            const result = matrix.map((row, i) =>
                row.map((val, j) => matrix[N - 1 - j][i])
            )
            for(let i=0; i<N; i++) {
                for(let j=0; j<N; j++) {
                    matrix[i][j] = result[i][j]
                }
            }
        } else if (dir === -1) {
            // Counter-Clockwise (90°)
            const result = matrix.map((row, i) =>
                row.map((val, j) => matrix[j][N - 1 - i])
            )
            for(let i=0; i<N; i++) {
                for(let j=0; j<N; j++) {
                    matrix[i][j] = result[i][j]
                }
            }
        } else if (dir === 2) {
            // 180° rotation (reverse rows and columns)
            matrix.reverse()
            matrix.forEach(row => row.reverse())
        }
    }

    /**
     * Evaluates a specific move
     */
    evaluateMove(grid, move, pieceType) {
        // Use a temp grid from pool
        const tempGrid = this._allocateGrid()
        const simulation = this.simulateMove(grid, move, tempGrid)

        // If move results in game over (e.g. overflow), return -Infinity
        if (simulation.isGameOver) {
            this._releaseGrid(tempGrid)
            return -Infinity
        }

        // 计算最高列高度（用于生存策略判断）
        const maxHeight = this._getMaxHeight(simulation.grid)

        // 检测是否进入生存模式（高危状态）
        const survivalThreshold = this.weights.survivalModeThreshold ?? 14
        const isSurvivalMode = maxHeight >= survivalThreshold

        // 方案B：智能炸弹评估
        // 如果这一步包含炸弹，评估炸前炸后的局面改善程度
        let bombImprovement = 0
        if (simulation.bombsExploded > 0) {
            bombImprovement = this._evaluateBombImprovement(grid, move, tempGrid)
            // 生存模式下降低炸弹奖励（避免冒险策略）
            if (isSurvivalMode) {
                const bombDiscount = this.weights.survivalBombDiscount ?? 0.5
                bombImprovement *= bombDiscount
            }
        }

        let score = this.evaluateGrid(simulation.grid, simulation)

        // ==================== 消行阶梯奖励 ====================
        // 根据消行数量应用不同倍率，鼓励 2/3/4 消
        if (simulation.rowsEliminated > 0) {
            const multipliers = this.weights.lineClearMultiplier || { 1: 1.0, 2: 2.2, 3: 3.5, 4: 6.0 }
            const multiplier = multipliers[simulation.rowsEliminated] || 1.0
            // 额外奖励 = 基础奖励 × (倍率 - 1)，因为 evaluateGrid 已经计算了 1 倍
            const extraBonus = simulation.rowsEliminated * this.weights.rowsEliminated * (multiplier - 1)
            score += extraBonus
        }

        // ==================== 生存策略 ====================
        // 阶段 1: 高度惩罚（heightPenaltyThreshold 开始生效）
        if (maxHeight > this.weights.heightPenaltyThreshold) {
            // 指数级惩罚，高度越高惩罚越重
            const excess = maxHeight - this.weights.heightPenaltyThreshold
            score -= Math.pow(excess, 2) * this.weights.heightPenaltyMultiplier
        }

        // 阶段 2: 生存模式（survivalModeThreshold 开始生效）
        // 主动切换策略：消行优先，降低花式奖励
        if (isSurvivalMode && simulation.rowsEliminated > 0) {
            // 生存模式下额外奖励消行（在阶梯奖励基础上再加成）
            const rowsBonus = this.weights.survivalRowsBonus ?? 1.5
            score += simulation.rowsEliminated * this.weights.rowsEliminated * (rowsBonus - 1)
        }

        // 用炸弹改善值替代原来的简单清除数量奖励
        score += bombImprovement

        // T-Spin Bonus（与消行数挂钩）
        if (pieceType === 6) { // T-Piece
            // 检查最后一个动作是否为旋转
            let lastAction = move.lastAction
            if (!lastAction && move.path && move.path.length > 0) {
                lastAction = move.path[move.path.length - 1]
            }
            const lastMoveWasRotate = (lastAction === 'CW' || lastAction === 'CCW' || lastAction === '180')
            const lastMoveWasRotate180 = (lastAction === '180')

            // 创建临时 piece 对象用于检测，使用 BFS 记录的 kickIndex
            const tempPiece = {
                type: pieceType,
                x: move.x,
                y: move.y,
                matrix: move.matrix,
                rotation: move.rotation,
                lastKickIndex: move.lastKickIndex ?? 0
            }

            const spinType = Rules.getSpinLabel(grid, tempPiece, lastMoveWasRotate, lastMoveWasRotate180)
            const rowsCleared = simulation.rowsEliminated

            if (spinType === 't-spin') {
                // T-Spin 奖励与消行数挂钩
                const tSpinBonusTable = this.weights.tSpinBonus || { 0: 0, 1: 3.0, 2: 6.0, 3: 10.0 }
                let tSpinBonus = tSpinBonusTable[rowsCleared] ?? 0
                // 生存模式下降低 T-Spin 奖励
                if (isSurvivalMode) {
                    tSpinBonus *= (this.weights.survivalTSpinDiscount ?? 0.3)
                }
                score += tSpinBonus
            } else if (spinType === 't-spin-mini') {
                // T-Spin Mini 奖励与消行数挂钩
                const tSpinMiniBonusTable = this.weights.tSpinMiniBonus || { 0: 0, 1: 1.0, 2: 2.0 }
                let tSpinMiniBonus = tSpinMiniBonusTable[rowsCleared] ?? 0
                // 生存模式下降低奖励
                if (isSurvivalMode) {
                    tSpinMiniBonus *= (this.weights.survivalTSpinDiscount ?? 0.3)
                }
                score += tSpinMiniBonus
            }
        } else {
            // All-Spin / Immobile Bonus for other pieces
            if (this.weights.allSpin && this.weights.allSpin !== 0) {
                if (this._checkImmobile(grid, move)) {
                    // 生存模式下也降低 All-Spin 奖励
                    const allSpinBonus = isSurvivalMode
                        ? this.weights.allSpin * (this.weights.survivalTSpinDiscount ?? 0.3)
                        : this.weights.allSpin
                    score += allSpinBonus
                }
            }
        }

        // Release grid back to pool
        this._releaseGrid(tempGrid)

        return score
    }

    /**
     * 方案B：评估炸弹带来的局面改善程度
     * 对比"炸前"和"炸后"的grid质量
     * @param {Array<Array<number>>} grid 原始grid
     * @param {Object} move 移动对象
     * @param {Array<Array<number>>} gridAfterBomb 炸后grid（已由simulateMove生成）
     * @returns {number} 改善分数（正值=改善，负值=变差）
     */
    _evaluateBombImprovement(grid, move, gridAfterBomb) {
        // 1. 模拟放置方块但不炸弹（创建炸前状态）
        const gridBeforeBomb = this._allocateGrid()
        this._copyGrid(grid, gridBeforeBomb)

        const { x, y, matrix } = move

        // 放置方块（不触发炸弹爆炸）
        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c] !== 0) {
                    const boardY = y + r
                    const boardX = x + c
                    if (boardY >= 0 && boardY < ROWS && boardX >= 0 && boardX < COLS) {
                        gridBeforeBomb[boardY][boardX] = matrix[r][c]
                    }
                }
            }
        }

        // 清除满行（保持一致性）
        this._clearLines(gridBeforeBomb)

        // 2. 评估炸前和炸后的grid质量（不包含 bombsExploded 奖励）
        const beforeScore = this.evaluateGrid(gridBeforeBomb, { landingHeight: 0, rowsEliminated: 0, bombsExploded: 0 })
        const afterScore = this.evaluateGrid(gridAfterBomb, { landingHeight: 0, rowsEliminated: 0, bombsExploded: 0 })

        // 3. 计算改善程度
        let improvement = afterScore - beforeScore

        // 4. 增强：检测炸弹是否"炸开了封闭空洞"
        // 如果炸后的可达空洞数量增加，给予额外奖励
        const sealedHolesBefore = this._countSealedHoles(gridBeforeBomb)
        const sealedHolesAfter = this._countSealedHoles(gridAfterBomb)
        const sealedHolesReduction = sealedHolesBefore - sealedHolesAfter

        if (sealedHolesReduction > 0) {
            // 每炸开1个封闭空洞，奖励由配置决定
            const sealedHoleBonus = sealedHolesReduction * Math.abs(this.weights.holes) * this.weights.sealedHoleMultiplier
            improvement += sealedHoleBonus
        }

        // 5. 应用炸弹权重
        const bombBonus = improvement * this.weights.bombImprovementMultiplier

        // 释放临时grid
        this._releaseGrid(gridBeforeBomb)

        return bombBonus
    }

    /**
     * 计算封闭空洞数量（从顶部无法到达的空洞）
     * 使用洪水填充算法检测可达性
     */
    _countSealedHoles(grid) {
        // 标记哪些空格可从顶部到达
        const reachable = Array.from({ length: ROWS }, () => new Array(COLS).fill(false))

        // BFS从顶部所有空格开始
        const queue = []
        for (let c = 0; c < COLS; c++) {
            if (grid[0][c] === 0) {
                queue.push([0, c])
                reachable[0][c] = true
            }
        }

        // 洪水填充：标记所有从顶部可达的空格
        while (queue.length > 0) {
            const [r, c] = queue.shift()

            // 检查四个方向
            const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]
            for (const [dr, dc] of dirs) {
                const nr = r + dr
                const nc = c + dc

                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
                    if (grid[nr][nc] === 0 && !reachable[nr][nc]) {
                        reachable[nr][nc] = true
                        queue.push([nr, nc])
                    }
                }
            }
        }

        // 统计封闭空洞：空格但不可达
        let sealedHoles = 0
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                if (grid[r][c] === 0 && !reachable[r][c]) {
                    sealedHoles++
                }
            }
        }

        return sealedHoles
    }

    /**
     * 清除满行的辅助方法（不返回结果，直接修改grid）
     */
    _clearLines(grid) {
        let writeRow = ROWS - 1
        for (let readRow = ROWS - 1; readRow >= 0; readRow--) {
            let isFull = true
            for (let c = 0; c < COLS; c++) {
                if (grid[readRow][c] === 0) {
                    isFull = false
                    break
                }
            }

            if (!isFull) {
                if (writeRow !== readRow) {
                    for (let c = 0; c < COLS; c++) {
                        grid[writeRow][c] = grid[readRow][c]
                    }
                }
                writeRow--
            }
        }

        while (writeRow >= 0) {
            for (let c = 0; c < COLS; c++) {
                grid[writeRow][c] = 0
            }
            writeRow--
        }
    }

    /**
     * Checks if a move is an "Immobile" spin (All-Spin)
     * Defined as: Last action was rotation AND piece cannot move Up, Left, or Right
     */
    _checkImmobile(grid, move) {
        const { x, y, matrix, path, lastAction } = move
        
        // 1. Must be a rotation
        let action = lastAction
        if (!action && path && path.length > 0) {
            action = path[path.length - 1]
        }
        if (action !== 'CW' && action !== 'CCW' && action !== '180') return false

        // 2. Check mobility (Up, Left, Right)
        // Down is assumed blocked because we are evaluating a landing spot
        
        // Check Up (y-1)
        if (!CollisionDetector.check(grid, matrix, x, y - 1)) return false
        
        // Check Left (x-1)
        if (!CollisionDetector.check(grid, matrix, x - 1, y)) return false
        
        // Check Right (x+1)
        if (!CollisionDetector.check(grid, matrix, x + 1, y)) return false

        return true
    }

    /**
     * Simulates placing a piece and clearing lines
     * @param {Array<Array<number>>} grid Source grid
     * @param {Object} move Move object
     * @param {Array<Array<number>>} [targetGrid] Optional target grid to write to
     */
    simulateMove(grid, move, targetGrid = null) {
        // 1. Prepare target grid
        const newGrid = targetGrid || this._allocateGrid()
        this._copyGrid(grid, newGrid)

        // 2. Place piece and detect bombs
        const { x, y, matrix } = move
        let isGameOver = false
        const bombs = []

        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c] !== 0) {
                    const boardY = y + r
                    const boardX = x + c

                    if (boardY < 0) {
                        isGameOver = true // Stacked too high
                    } else if (boardY < ROWS && boardX >= 0 && boardX < COLS) {
                        newGrid[boardY][boardX] = matrix[r][c]
                        // 检测炸弹
                        if (matrix[r][c] === BLOCK_TYPES.BOMB) {
                            bombs.push({ x: boardX, y: boardY })
                        }
                    }
                }
            }
        }

        if (isGameOver) return { grid: newGrid, isGameOver: true, rowsEliminated: 0, bombsExploded: 0 }

        // 3. Process bomb explosions (if any)
        let bombsExploded = 0
        if (bombs.length > 0) {
            bombsExploded = this._simulateBombExplosion(newGrid, bombs)
        }

        // 4. Clear lines (In-place optimization, no splice/unshift)
        let rowsEliminated = 0
        let writeRow = ROWS - 1

        for (let readRow = ROWS - 1; readRow >= 0; readRow--) {
            let isFull = true
            for (let c = 0; c < COLS; c++) {
                if (newGrid[readRow][c] === 0) {
                    isFull = false
                    break
                }
            }

            if (!isFull) {
                // Copy readRow to writeRow if they are different
                if (writeRow !== readRow) {
                    for (let c = 0; c < COLS; c++) {
                        newGrid[writeRow][c] = newGrid[readRow][c]
                    }
                }
                writeRow--
            } else {
                rowsEliminated++
            }
        }

        // Fill remaining top rows with 0
        while (writeRow >= 0) {
            for (let c = 0; c < COLS; c++) {
                newGrid[writeRow][c] = 0
            }
            writeRow--
        }

        return {
            grid: newGrid,
            isGameOver: false,
            rowsEliminated,
            bombsExploded,
            landingHeight: ROWS - y // Approximate height of the piece placement
        }
    }

    /**
     * Simulates bomb explosion in a 3x3 area
     * @param {Array<Array<number>>} grid The grid to modify
     * @param {Array} bombs Array of bomb positions [{x, y}]
     * @returns {number} Number of cells cleared by bombs
     */
    _simulateBombExplosion(grid, bombs) {
        let clearedCells = 0

        bombs.forEach(bomb => {
            for (let dy = -BOMB_EXPLOSION_RADIUS; dy <= BOMB_EXPLOSION_RADIUS; dy++) {
                for (let dx = -BOMB_EXPLOSION_RADIUS; dx <= BOMB_EXPLOSION_RADIUS; dx++) {
                    const ny = bomb.y + dy
                    const nx = bomb.x + dx

                    if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
                        if (grid[ny][nx] !== 0) {
                            grid[ny][nx] = 0
                            clearedCells++
                        }
                    }
                }
            }
        })

        return clearedCells
    }

    /**
     * The Core Heuristic Evaluation Function
     * Optimized for single-pass traversal
     * 借鉴 Cold Clear / MisaMino 的高级评估特性
     */
    evaluateGrid(grid, moveStats) {
        let landingHeight = moveStats ? moveStats.landingHeight : 0
        let rowsEliminated = moveStats ? moveStats.rowsEliminated : 0

        let rowTransitions = 0
        let colTransitions = 0
        let weightedHoles = 0  // 深度加权空洞
        let wells = 0
        let bumpiness = 0

        const colHeights = new Array(COLS).fill(0)

        // Single pass column traversal for:
        // - Column Heights
        // - Column Transitions
        // - Holes (with depth weighting)
        // - Wells

        for (let c = 0; c < COLS; c++) {
            let blockFound = false
            let wellDepth = 0
            let coveredLayers = 0  // 当前位置上方的方块层数

            for (let r = 0; r < ROWS; r++) {
                const cell = grid[r][c] !== 0 ? 1 : 0

                // Column Heights & Holes (with depth weighting)
                if (cell === 1) {
                    if (!blockFound) {
                        colHeights[c] = ROWS - r
                        blockFound = true
                    }
                    coveredLayers++  // 方块层数增加
                } else if (blockFound) {
                    // 深度加权：空洞上方覆盖层数越多，惩罚越重
                    // 公式：基础惩罚 × (1 + 覆盖层数 × 系数)
                    // 例如：覆盖2层，系数0.3 → 惩罚 = 1 × (1 + 2 × 0.3) = 1.6
                    const depthMultiplier = this.weights.holeDepthMultiplier ?? 0.3
                    weightedHoles += 1 + (coveredLayers * depthMultiplier)
                    // 注意：遇到空洞后 coveredLayers 不重置，继续累加
                }

                // Column Transitions
                if (r > 0) {
                    const prevCell = grid[r-1][c] !== 0 ? 1 : 0
                    if (cell !== prevCell) colTransitions++
                }

                // Wells
                const leftFilled = (c === 0) || (grid[r][c-1] !== 0)
                const rightFilled = (c === COLS - 1) || (grid[r][c+1] !== 0)

                if (cell === 0 && leftFilled && rightFilled) {
                    wellDepth++
                    wells += wellDepth
                } else {
                    wellDepth = 0
                }
            }

            // Bottom boundary transition
            if (grid[ROWS-1][c] === 0) colTransitions++
        }

        // Row Transitions
        for (let r = 0; r < ROWS; r++) {
            let lastCell = 1 // Border is filled
            for (let c = 0; c < COLS; c++) {
                const cell = grid[r][c] !== 0 ? 1 : 0
                if (cell !== lastCell) rowTransitions++
                lastCell = cell
            }
            if (lastCell === 0) rowTransitions++ // Right border is filled
        }

        // Bumpiness（排除 I 槽列，避免与 I 槽奖励冲突）
        const iWellCol = this.weights.iWellColumn ?? (COLS - 1)
        for (let c = 0; c < COLS - 1; c++) {
            // 跳过 I 槽列与相邻列的高度差计算
            if (c === iWellCol || c + 1 === iWellCol) continue
            bumpiness += Math.abs(colHeights[c] - colHeights[c+1])
        }

        // ==================== 高级评估（借鉴主流AI）====================

        // 1. 平均高度惩罚
        const totalHeight = colHeights.reduce((sum, h) => sum + h, 0)
        const avgHeight = totalHeight / COLS

        // 2. I 槽管理（边缘 Tetris 井奖励）
        // 需要抵消 wells 惩罚，否则 I 槽奖励会被井惩罚完全抵消
        let iWellBonus = 0
        let iWellPenaltyOffset = 0  // 抵消 I 槽产生的井惩罚
        const iWellHeight = colHeights[iWellCol]

        // 检查 I 槽是否为有效的 Tetris 井
        // 放宽条件：深度 2-8 格都可以，不要求必须低于平均高度
        const adjacentCol = iWellCol === 0 ? 1 : iWellCol - 1
        const heightDiff = colHeights[adjacentCol] - iWellHeight

        const minDepth = this.weights.iWellMinDepth ?? 2
        const maxDepth = this.weights.iWellMaxDepth ?? 8

        // 有效 I 槽条件：
        // 1. 深度在合理范围内 (2-8)
        // 2. 井口没有被堵住（相邻列的高度 > I 槽高度）
        if (heightDiff >= minDepth && heightDiff <= maxDepth) {
            // 有效的 I 槽，给予奖励
            // 奖励随深度增加：深度 4 是最佳（正好放一个 I 块）
            const depthFactor = heightDiff >= 4 ? 1.0 : heightDiff / 4
            iWellBonus = (this.weights.iWellBonus ?? 4.0) * depthFactor

            // 计算 I 槽产生的井惩罚并抵消
            // 井惩罚公式：1 + 2 + 3 + ... + depth = depth * (depth + 1) / 2
            const wellPenalty = (heightDiff * (heightDiff + 1) / 2) * Math.abs(this.weights.wells)
            iWellPenaltyOffset = wellPenalty  // 完全抵消 I 槽的井惩罚
        }

        // ==================== 计算最终分数 ====================
        let score = 0
        score += landingHeight * this.weights.landingHeight
        score += rowsEliminated * this.weights.rowsEliminated
        score += rowTransitions * this.weights.rowTransitions
        score += colTransitions * this.weights.columnTransitions

        // 使用深度加权空洞替代简单空洞计数
        score += weightedHoles * this.weights.holes

        score += wells * this.weights.wells
        score += iWellPenaltyOffset  // 抵消 I 槽的井惩罚（如果是有效 I 槽）

        score += bumpiness * this.weights.bumpiness

        // 高级评估
        const avgHeightPenalty = this.weights.avgHeightPenalty ?? -0.3
        score += avgHeight * avgHeightPenalty
        score += iWellBonus

        return score
    }

    _getMaxHeight(grid) {
        const ROWS = grid.length
        const COLS = grid[0].length
        let maxHeight = 0

        for (let c = 0; c < COLS; c++) {
            for (let r = 0; r < ROWS; r++) {
                if (grid[r][c] !== 0) {
                    const height = ROWS - r
                    if (height > maxHeight) {
                        maxHeight = height
                    }
                    break
                }
            }
        }
        return maxHeight
    }
}
