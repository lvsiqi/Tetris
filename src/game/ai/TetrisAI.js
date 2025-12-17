import { COLS, ROWS, BLOCK_TYPES } from '../config/constants'
import { DEFAULT_AI_WEIGHTS } from '../config/aiConfig'
import { BOMB_EXPLOSION_RADIUS } from '../config/config'
import { CollisionDetector } from '../utils/CollisionDetector'
import { Piece } from '../models/Piece'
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
        const BEAM_WIDTH = 8 // Only consider top N moves for next piece lookahead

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
     * @param {number} maxStates - Maximum states to explore (防止极端情况卡死)
     */
    getReachableMoves(grid, piece, collectPath = true, maxStates = 50000) {
        const visited = new Set()
        const landingSpots = []

        // Queue: { x, y, rotation, matrix, path, lastAction }
        const queue = []

        const startNode = {
            x: piece.x,
            y: piece.y,
            rotation: piece.rotation,
            matrix: piece.matrix,
            path: [],
            lastAction: null
        }

        queue.push(startNode)
        visited.add(`${startNode.x},${startNode.y},${startNode.rotation}`)

        while (queue.length > 0) {
            // 安全限制：防止极端棋盘状态下搜索过久
            if (visited.size >= maxStates) {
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
                    lastAction: current.lastAction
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
                
                // Check validity
                if (move.dr !== 0) { // Rotation
                    nextMatrix = current.matrix.map(row => [...row])
                    this.rotateMatrix(nextMatrix, move.dr)
                    
                    const kicks = Rules.getKicks(piece.type, current.rotation, nextRotation)
                    let kicked = false
                    
                    for (const [kdx, kdy] of kicks) {
                        // SRS Y-Up: Positive dy means UP, so we subtract from Y-Down coordinate
                        if (!CollisionDetector.check(grid, nextMatrix, current.x + kdx, current.y - kdy)) {
                            nextX = current.x + kdx
                            nextY = current.y - kdy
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
                        lastAction: move.action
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

        // 方案B：智能炸弹评估
        // 如果这一步包含炸弹，评估炸前炸后的局面改善程度
        let bombImprovement = 0
        if (simulation.bombsExploded > 0) {
            bombImprovement = this._evaluateBombImprovement(grid, move, tempGrid)
        }

        let score = this.evaluateGrid(simulation.grid, simulation)

        // 动态高度惩罚：当堆叠高度超过一定阈值（如12行）时，大幅增加高度惩罚
        // 防止 AI 在高危状态下依然贪图 T-Spin 或连击而忽视生存
        const maxHeight = this._getMaxHeight(simulation.grid)
        if (maxHeight > this.weights.heightPenaltyThreshold) {
            // 每一行超出都施加指数级惩罚
            // 使用 threshold - 2 作为基准，保持原有的平滑过渡逻辑
            const penaltyBase = Math.max(0, this.weights.heightPenaltyThreshold - 2)
            score -= Math.pow(maxHeight - penaltyBase, 2) * this.weights.heightPenaltyMultiplier
        }

        // 用炸弹改善值替代原来的简单清除数量奖励
        score += bombImprovement

        // T-Spin Bonus
        if (pieceType === 6) { // T-Piece
            // 检查最后一个动作是否为旋转
            let lastAction = move.lastAction
            if (!lastAction && move.path && move.path.length > 0) {
                lastAction = move.path[move.path.length - 1]
            }
            const lastMoveWasRotate = (lastAction === 'CW' || lastAction === 'CCW' || lastAction === '180')
            const lastMoveWasRotate180 = (lastAction === '180')

            // 创建临时 piece 对象用于检测
            const tempPiece = {
                type: pieceType,
                x: move.x,
                y: move.y,
                rotation: move.rotation,
                lastKickIndex: 0 // BFS 路径不记录 kickIndex，设为 0
            }

            const spinType = Rules.checkTSpin(grid, tempPiece, lastMoveWasRotate, lastMoveWasRotate180)
            if (spinType === 't-spin') {
                score += this.weights.tSpin
            } else if (spinType === 't-spin-mini') {
                score += this.weights.tSpinMini
            }
        } else {
            // All-Spin / Immobile Bonus for other pieces
            if (this.weights.allSpin && this.weights.allSpin !== 0) {
                if (this._checkImmobile(grid, move)) {
                    score += this.weights.allSpin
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
        if (action !== 'CW' && action !== 'CCW') return false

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
     */
    evaluateGrid(grid, moveStats) {
        let landingHeight = moveStats ? moveStats.landingHeight : 0
        let rowsEliminated = moveStats ? moveStats.rowsEliminated : 0

        let rowTransitions = 0
        let colTransitions = 0
        let holes = 0
        let wells = 0
        let bumpiness = 0

        const colHeights = new Array(COLS).fill(0)

        // Single pass column traversal for:
        // - Column Heights
        // - Column Transitions
        // - Holes
        // - Wells

        for (let c = 0; c < COLS; c++) {
            let blockFound = false
            let wellDepth = 0

            // Check walls for wells
            // Note: This simple well check assumes adjacent columns are already processed or we access grid directly.
            // Accessing grid directly is fine.

            for (let r = 0; r < ROWS; r++) {
                const cell = grid[r][c] !== 0 ? 1 : 0

                // Column Heights & Holes
                if (cell === 1) {
                    if (!blockFound) {
                        colHeights[c] = ROWS - r
                        blockFound = true
                    }
                } else if (blockFound) {
                    holes++ // Empty cell below a block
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

        // Row Transitions & Bumpiness
        // Row transitions still need row-wise access, but we can optimize or keep as is.
        // Bumpiness needs colHeights which we just computed.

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

        // Bumpiness
        for (let c = 0; c < COLS - 1; c++) {
            bumpiness += Math.abs(colHeights[c] - colHeights[c+1])
        }

        // Calculate final score
        let score = 0
        score += landingHeight * this.weights.landingHeight
        score += rowsEliminated * this.weights.rowsEliminated
        score += rowTransitions * this.weights.rowTransitions
        score += colTransitions * this.weights.columnTransitions
        score += holes * this.weights.holes
        score += wells * this.weights.wells
        score += bumpiness * this.weights.bumpiness

        // 注意：炸弹奖励已在 evaluateMove() 的方案B中处理（对比炸前炸后）
        // 这里不再简单累加 bombsExploded，避免重复计算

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
