import { COLS, ROWS, BLOCK_TYPES } from '../config/constants'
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
            landingHeight: -4.5,
            rowsEliminated: 3.4,
            rowTransitions: -3.2,
            columnTransitions: -9.3,
            holes: -7.89,
            wells: -3.39,
            bumpiness: -0.18,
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
            const score = this.evaluateMove(grid, move)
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
            // Use BFS for hold piece too
            const holdMoves = this.getReachableMoves(grid, pieceToPlay)
            for (const move of holdMoves) {
                const score = this.evaluateMove(grid, move)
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
                
                // For lookahead, use the FAST method (Drop from Top)
                // We don't need complex spins for the future prediction, just surface quality.
                const nextMoves = this.getLandingSpotsFast(nextGrid, actualNextPiece)
                
                let maxNextScore = -Infinity
                for (const nextMove of nextMoves) {
                    const nextScore = this.evaluateMove(nextGrid, nextMove)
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
             // If for some reason path is missing (shouldn't happen with BFS), fallback to findPath
             if (!path || path.length === 0) {
                 path = this.findPath(grid, currentPiece, bestMove)
             }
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
     * BFS Pathfinding to generate action sequence
     * Optimized with A* heuristic and Direct Path check
     * @param {Array<Array<number>>} grid 
     * @param {Piece} startPiece 
     * @param {Object} targetState {x, y, rotation}
     * @returns {Array<string>} Array of actions: 'L', 'R', 'D', 'CW', 'CCW'
     */
    findPath(grid, startPiece, targetState) {
        // 1. Try Direct Path first (Optimization for natural movement)
        // Only use direct path if it's a simple "Rotate -> Move -> Drop" sequence
        // This covers 90% of cases and is very fast.
        const directPath = this._getDirectPath(grid, startPiece, targetState)
        if (directPath) return directPath

        // 2. Fallback to A* Search
        // Priority Queue for A*: { x, y, rotation, path, cost, heuristic }
        const queue = []
        const visited = new Set()
        
        const startNode = {
            x: startPiece.x,
            y: startPiece.y,
            rotation: startPiece.rotation,
            matrix: startPiece.matrix, 
            path: [],
            cost: 0,
            h: this._heuristic(startPiece, targetState)
        }
        
        queue.push(startNode)
        visited.add(`${startNode.x},${startNode.y},${startNode.rotation}`)
        
        let iterations = 0
        const MAX_ITERATIONS = 5000 // Reduced slightly to ensure performance, but improved search logic

        while (queue.length > 0 && iterations < MAX_ITERATIONS) {
            iterations++
            
            // Find node with lowest f = cost + h
            // Optimization: If queue is large, this linear scan is slow. 
            // But for Tetris pathfinding, queue usually stays manageable.
            let minIndex = 0
            let minF = queue[0].cost + queue[0].h
            
            for(let i=1; i<queue.length; i++) {
                const f = queue[i].cost + queue[i].h
                if (f < minF) {
                    minF = f
                    minIndex = i
                }
            }
            
            const current = queue.splice(minIndex, 1)[0]
            
            // Check if reached target
            if (current.x === targetState.x && 
                current.y === targetState.y && 
                current.rotation === targetState.rotation) {
                return current.path
            }
            
            // Explore neighbors
            // Added CCW for spins
            const moves = [
                { action: 'D', dx: 0, dy: 1, dr: 0, cost: 1.0 }, // Drop is cheap
                { action: 'L', dx: -1, dy: 0, dr: 0, cost: 1.2 }, // Move is slightly more
                { action: 'R', dx: 1, dy: 0, dr: 0, cost: 1.2 },
                { action: 'CW', dx: 0, dy: 0, dr: 1, cost: 1.5 }, // Rotation is expensive
                { action: 'CCW', dx: 0, dy: 0, dr: -1, cost: 1.5 }
            ]
            
            for (const move of moves) {
                const nextRotation = (current.rotation + move.dr + 4) % 4
                let nextX = current.x + move.dx
                let nextY = current.y + move.dy
                let nextMatrix = current.matrix
                
                // Check validity
                if (move.dr !== 0) { // Rotation (CW or CCW)
                    nextMatrix = current.matrix.map(row => [...row])
                    this.rotateMatrix(nextMatrix, move.dr) // Pass direction
                    
                    const kicks = Rules.getKicks(startPiece.type, current.rotation, nextRotation)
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
                    // Movement (L, R, D)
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
                        path: [...current.path, move.action],
                        cost: current.cost + move.cost,
                        h: this._heuristic({x: nextX, y: nextY}, targetState)
                    })
                }
            }
        }
        
        return [] // No path found
    }

    _heuristic(node, target) {
        // Manhattan distance
        return Math.abs(node.x - target.x) + Math.abs(node.y - target.y)
    }

    /**
     * Checks if a direct path (Rotate -> Move -> Drop) is possible
     * This mimics natural human movement: align horizontally in air, then drop.
     */
    _getDirectPath(grid, startPiece, targetState) {
        // If target requires a spin (rotation at bottom) or slide (move at bottom),
        // Direct Path will likely fail or be suboptimal.
        // We only use this for simple "Open Air" moves.
        
        // Heuristic: If target Y is deep but we are high, and there are blocks in the way of a direct drop...
        // Actually, the logic below checks collision.
        
        const path = []
        
        // 1. Simulate Rotation first
        let currentRotation = startPiece.rotation
        let currentMatrix = startPiece.matrix.map(row => [...row]) 
        
        const rotationsNeeded = (targetState.rotation - startPiece.rotation + 4) % 4
        // If rotations are needed, we only try simple in-place rotation.
        // If kicks are needed, we assume it's a complex move -> use A*
        for(let i=0; i<rotationsNeeded; i++) {
            const nextRotation = (currentRotation + 1) % 4
            const nextMatrix = currentMatrix.map(row => [...row])
            this.rotateMatrix(nextMatrix, 1)
            
            if (CollisionDetector.check(grid, nextMatrix, startPiece.x, startPiece.y)) {
                return null 
            }
            
            currentRotation = nextRotation
            currentMatrix = nextMatrix
            path.push('CW')
        }
        
        // 2. Simulate Horizontal Move
        let currentX = startPiece.x
        const dx = targetState.x - startPiece.x
        const stepX = dx > 0 ? 1 : -1
        const stepsX = Math.abs(dx)
        
        for(let i=0; i<stepsX; i++) {
            if (CollisionDetector.check(grid, currentMatrix, currentX + stepX, startPiece.y)) {
                return null 
            }
            currentX += stepX
            path.push(stepX > 0 ? 'R' : 'L')
        }
        
        // 3. Simulate Drop
        // Check if we can drop from (currentX, startPiece.y) to targetState.y
        let currentY = startPiece.y
        while (currentY < targetState.y) {
            currentY++
            if (CollisionDetector.check(grid, currentMatrix, currentX, currentY)) {
                return null 
            }
        }
        
        return path
    }

    /**
     * Generates all possible final positions (rotation, x, y) for a piece
     * Uses BFS to find ALL reachable states, including those requiring spins/tucks.
     */
    getReachableMoves(grid, piece) {
        const visited = new Set()
        const landingSpots = [] 
        
        // Queue: { x, y, rotation, matrix, path }
        const queue = []
        
        const startNode = {
            x: piece.x,
            y: piece.y,
            rotation: piece.rotation,
            matrix: piece.matrix,
            path: []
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
                    path: current.path
                })
            }
            
            // Explore neighbors (L, R, D, CW, CCW)
            const moves = [
                { action: 'D', dx: 0, dy: 1, dr: 0 },
                { action: 'L', dx: -1, dy: 0, dr: 0 },
                { action: 'R', dx: 1, dy: 0, dr: 0 },
                { action: 'CW', dx: 0, dy: 0, dr: 1 },
                { action: 'CCW', dx: 0, dy: 0, dr: -1 }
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
                        path: [...current.path, move.action]
                    })
                }
            }
        }
        
        return landingSpots
    }

    /**
     * Fast "Drop from Top" move generator for Lookahead
     * Ignores spins/tucks, assumes direct drop.
     */
    getLandingSpotsFast(grid, piece) {
        const moves = []
        const originalRotation = piece.rotation
        
        // Iterate through all 4 rotations
        for (let r = 0; r < 4; r++) {
            // Create a temp piece with this rotation
            // We need to simulate the rotation logic properly or just set the matrix
            // Since Piece.js handles rotation by matrix manipulation, we can just rotate the matrix
            // But Piece.js doesn't expose a simple "getRotatedMatrix" without modifying the piece.
            // So we clone the piece.
            const tempPiece = piece.clone()
            for (let i = 0; i < r; i++) {
                // Rotate 90 degrees clockwise
                this.rotatePiece(tempPiece)
            }
            
            // For this rotation, find valid X range
            // We iterate all columns. If the piece fits at (x, startY), we drop it.
            // Optimization: Determine min/max X based on piece width
            
            // Simple approach: Try all X from -2 to COLS
            for (let x = -2; x < COLS; x++) {
                tempPiece.x = x
                tempPiece.y = 0 // Start from top (or actual spawn Y if needed, but 0 is safe for checking validity)
                
                // 1. Check if valid at spawn/top
                // Note: In real game, piece spawns at specific Y. 
                // But for AI, we just want to know if it can exist at this X and drop down.
                // We assume if it fits at the top-most valid Y, it can drop.
                
                // Find the highest valid Y for this X (simulating drop)
                // Actually, we should start from the top and see where it lands.
                // If it collides immediately at the very top (spawn zone), it might be invalid.
                
                // Let's find the hard drop position
                let y = -1
                // Start checking from y=0 down to ROWS
                // Optimization: Binary search or just loop
                // But we need to know if it's valid at the START. 
                // If the column is full to the top, we can't place it.
                
                if (CollisionDetector.check(grid, tempPiece.matrix, x, 0)) {
                    // If it collides at the very top, try slightly lower or higher?
                    // Usually if it collides at 0, it's game over or invalid move.
                    continue
                }

                // Find landing Y
                let landingY = 0
                while (!CollisionDetector.check(grid, tempPiece.matrix, x, landingY + 1)) {
                    landingY++
                }
                
                moves.push({
                    rotation: tempPiece.rotation,
                    x: x,
                    y: landingY,
                    matrix: tempPiece.matrix
                })
            }
        }
        return moves
    }

    /**
     * Helper to rotate piece matrix (90 deg clockwise)
     * Simplified version of what's in Piece.js or TetrisEngine
     */
    rotatePiece(piece) {
        this.rotateMatrix(piece.matrix)
        piece.rotation = (piece.rotation + 1) % 4
    }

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
    evaluateMove(grid, move) {
        // Use a temp grid from pool
        const tempGrid = this._allocateGrid()
        const simulation = this.simulateMove(grid, move, tempGrid)
        
        // If move results in game over (e.g. overflow), return -Infinity
        if (simulation.isGameOver) {
            this._releaseGrid(tempGrid)
            return -Infinity
        }

        const score = this.evaluateGrid(simulation.grid, simulation)
        
        // Release grid back to pool
        this._releaseGrid(tempGrid)
        
        return score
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
