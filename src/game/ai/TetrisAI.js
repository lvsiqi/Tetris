import { COLS, ROWS, BLOCK_TYPES } from '../config/constants'
import { DEFAULT_AI_WEIGHTS } from '../config/aiConfig'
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
     */
    getReachableMoves(grid, piece, collectPath = true) {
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
            
            // Explore neighbors (CW, CCW, D, L, R)
            // Optimization: Try rotations first to prioritize spin paths in case of same-depth collision
            const moves = [
                { action: 'CW', dx: 0, dy: 0, dr: 1 },
                { action: 'CCW', dx: 0, dy: 0, dr: -1 },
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
                        if (!CollisionDetector.check(grid, nextMatrix, current.x + kdx, current.y + kdy)) {
                            nextX = current.x + kdx
                            nextY = current.y + kdy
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
     * Helper to rotate piece matrix (90 deg clockwise)
     * Simplified version of what's in Piece.js or TetrisEngine
     */
    rotateMatrix(matrix, dir = 1) {
        const N = matrix.length
        if (dir === 1) {
            // Clockwise
            const result = matrix.map((row, i) =>
                row.map((val, j) => matrix[N - 1 - j][i])
            )
            for(let i=0; i<N; i++) {
                for(let j=0; j<N; j++) {
                    matrix[i][j] = result[i][j]
                }
            }
        } else {
            // Counter-Clockwise
            const result = matrix.map((row, i) =>
                row.map((val, j) => matrix[j][N - 1 - i])
            )
            for(let i=0; i<N; i++) {
                for(let j=0; j<N; j++) {
                    matrix[i][j] = result[i][j]
                }
            }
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

        let score = this.evaluateGrid(simulation.grid, simulation)
        
        // T-Spin Bonus
        if (pieceType === 6) { // T-Piece
            const spinType = this._checkTSpin(grid, move)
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

    _checkTSpin(grid, move) {
        const { x, y, rotation, path, lastAction } = move
        
        // Use lastAction if available (for lookahead where path is empty), otherwise check path
        let action = lastAction
        if (!action && path && path.length > 0) {
            action = path[path.length - 1]
        }
        
        if (action !== 'CW' && action !== 'CCW') return false

        // T-Piece corners relative to (x, y)
        const corners = [
            {x: 0, y: 0}, {x: 2, y: 0},
            {x: 0, y: 2}, {x: 2, y: 2}
        ]
        
        let occupied = 0
        const occupiedCorners = []
        
        corners.forEach((c, index) => {
            const bx = x + c.x
            const by = y + c.y
            // Check boundaries and blocks
            if (bx < 0 || bx >= COLS || by >= ROWS || (by >= 0 && grid[by][bx] !== 0)) {
                occupied++
                occupiedCorners[index] = true
            } else {
                occupiedCorners[index] = false
            }
        })
        
        if (occupied < 3) return false
        
        // Determine if Mini or Full
        // Simplified: Front corners check
        const frontCornersMap = {
            0: [0, 1], 1: [1, 3], 2: [3, 2], 3: [2, 0]
        }
        const frontIndices = frontCornersMap[rotation]
        const frontOccupied = (occupiedCorners[frontIndices[0]] ? 1 : 0) + (occupiedCorners[frontIndices[1]] ? 1 : 0)
        
        // If front corners are occupied, it's usually a Mini T-Spin (or impossible move)
        // If front corners are open (meaning back corners are occupied), it's a Full T-Spin
        return frontOccupied === 2 ? 't-spin-mini' : 't-spin'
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
        
        // 2. Place piece
        const { x, y, matrix } = move
        let isGameOver = false
        
        for (let r = 0; r < matrix.length; r++) {
            for (let c = 0; c < matrix[r].length; c++) {
                if (matrix[r][c] !== 0) {
                    const boardY = y + r
                    const boardX = x + c
                    
                    if (boardY < 0) {
                        isGameOver = true // Stacked too high
                    } else if (boardY < ROWS && boardX >= 0 && boardX < COLS) {
                        newGrid[boardY][boardX] = matrix[r][c]
                    }
                }
            }
        }

        if (isGameOver) return { grid: newGrid, isGameOver: true, rowsEliminated: 0 }

        // 3. Clear lines (In-place optimization, no splice/unshift)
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
            landingHeight: ROWS - y // Approximate height of the piece placement
        }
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

        return score
    }
}
