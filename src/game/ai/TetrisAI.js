import { COLS, ROWS, BLOCK_TYPES } from '../config/constants'
import { CollisionDetector } from '../utils/CollisionDetector'
import { Piece } from '../models/Piece'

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

        // 1. Evaluate playing the current piece
        const currentMoves = this.getAllPossibleMoves(grid, currentPiece)
        
        for (const move of currentMoves) {
            // 1-Step Evaluation
            let score = this.evaluateMove(grid, move)
            
            // 2-Step Lookahead (if nextPiece is available)
            // Note: This is computationally expensive. 
            // We only do it if we have a valid move and it's not game over immediately.
            if (nextPiece) {
                const nextGrid = this.simulateMove(grid, move).grid
                const nextMoves = this.getAllPossibleMoves(nextGrid, nextPiece)
                
                let maxNextScore = -Infinity
                for (const nextMove of nextMoves) {
                    const nextScore = this.evaluateMove(nextGrid, nextMove)
                    if (nextScore > maxNextScore) {
                        maxNextScore = nextScore
                    }
                }
                
                // If next moves are possible, add the best next score
                if (maxNextScore !== -Infinity) {
                    score += maxNextScore
                } else {
                    // If no moves possible for next piece, this current move leads to death
                    score = -Infinity
                }
            }

            if (score > bestScore) {
                bestScore = score
                bestMove = { ...move, shouldHold: false }
            }
        }

        // 2. Evaluate holding (swapping)
        // If hold is empty, we hold current and play next.
        // If hold has piece, we swap and play hold.
        let pieceToPlay = holdPiece
        let nextForLookahead = nextPiece

        if (!holdPiece) {
            pieceToPlay = nextPiece
            // If we use next piece now, the "next" for lookahead is unknown (from bag), 
            // so we might skip 2-step or just evaluate 1-step for the swapped piece.
            nextForLookahead = null 
        }

        if (pieceToPlay) {
            const holdMoves = this.getAllPossibleMoves(grid, pieceToPlay)
            
            for (const move of holdMoves) {
                let score = this.evaluateMove(grid, move)

                if (nextForLookahead) {
                    const nextGrid = this.simulateMove(grid, move).grid
                    const nextMoves = this.getAllPossibleMoves(nextGrid, nextForLookahead)
                    
                    let maxNextScore = -Infinity
                    for (const nextMove of nextMoves) {
                        const nextScore = this.evaluateMove(nextGrid, nextMove)
                        if (nextScore > maxNextScore) {
                            maxNextScore = nextScore
                        }
                    }
                    
                    if (maxNextScore !== -Infinity) {
                        score += maxNextScore
                    } else {
                        score = -Infinity
                    }
                }

                if (score > bestScore) {
                    bestScore = score
                    bestMove = { ...move, shouldHold: true }
                }
            }
        }

        if (!bestMove) {
            return { bestRotation: 0, bestX: 0, shouldHold: false, score: -Infinity }
        }

        return {
            bestRotation: bestMove.rotation,
            bestX: bestMove.x,
            shouldHold: bestMove.shouldHold,
            score: bestScore
        }
    }

    /**
     * Generates all possible final positions (rotation, x, y) for a piece
     */
    getAllPossibleMoves(grid, piece) {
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
                    rotation: r,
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
        const N = piece.matrix.length
        const result = piece.matrix.map((row, i) =>
            row.map((val, j) => piece.matrix[N - 1 - j][i])
        )
        piece.matrix = result
        piece.rotation = (piece.rotation + 1) % 4
    }

    /**
     * Evaluates a specific move
     */
    evaluateMove(grid, move) {
        const simulation = this.simulateMove(grid, move)
        
        // If move results in game over (e.g. overflow), return -Infinity
        if (simulation.isGameOver) return -Infinity

        const score = this.evaluateGrid(simulation.grid, simulation)
        return score
    }

    /**
     * Simulates placing a piece and clearing lines
     */
    simulateMove(grid, move) {
        // 1. Clone grid
        const newGrid = grid.map(row => [...row])
        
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

        // 3. Clear lines
        let rowsEliminated = 0
        for (let r = ROWS - 1; r >= 0; r--) {
            if (newGrid[r].every(cell => cell !== 0)) {
                newGrid.splice(r, 1)
                newGrid.unshift(new Array(COLS).fill(0))
                rowsEliminated++
                r++ // Check same index again
            }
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
     */
    evaluateGrid(grid, moveStats) {
        let landingHeight = moveStats ? moveStats.landingHeight : 0
        let rowsEliminated = moveStats ? moveStats.rowsEliminated : 0
        
        let rowTransitions = 0
        let colTransitions = 0
        let holes = 0
        let wells = 0
        let bumpiness = 0
        
        // Helper: Get column heights
        const colHeights = new Array(COLS).fill(0)
        for (let c = 0; c < COLS; c++) {
            for (let r = 0; r < ROWS; r++) {
                if (grid[r][c] !== 0) {
                    colHeights[c] = ROWS - r
                    break
                }
            }
        }

        // 1. Row Transitions
        // A transition is when a cell is empty and adjacent is filled, or vice versa.
        // Borders count as filled.
        for (let r = 0; r < ROWS; r++) {
            let lastCell = 1 // Border is filled
            for (let c = 0; c < COLS; c++) {
                const cell = grid[r][c] !== 0 ? 1 : 0
                if (cell !== lastCell) rowTransitions++
                lastCell = cell
            }
            if (lastCell === 0) rowTransitions++ // Right border is filled
        }

        // 2. Column Transitions
        for (let c = 0; c < COLS; c++) {
            let lastCell = 1 // Bottom is filled? No, usually top is empty, bottom is filled.
            // Standard definition: transitions within the column.
            // Let's iterate from top to bottom.
            // Top border is empty? No, usually we don't count top/bottom borders for col transitions in some implementations,
            // but let's stick to "change in state".
            // El-Tetris: "Number of vertical cell transitions"
            for (let r = 0; r < ROWS; r++) {
                const cell = grid[r][c] !== 0 ? 1 : 0
                if (r > 0) {
                    const prevCell = grid[r-1][c] !== 0 ? 1 : 0
                    if (cell !== prevCell) colTransitions++
                }
            }
            // Check bottom boundary? If last cell is 0, and "ground" is 1, that's a transition.
            if (grid[ROWS-1][c] === 0) colTransitions++
        }

        // 3. Holes
        // Empty cell with at least one filled cell above it in the same column.
        for (let c = 0; c < COLS; c++) {
            let blockFound = false
            for (let r = 0; r < ROWS; r++) {
                if (grid[r][c] !== 0) {
                    blockFound = true
                } else if (blockFound) {
                    holes++
                }
            }
        }

        // 4. Wells
        // A "well" is a sequence of empty cells above a filled cell (or bottom), 
        // surrounded by filled cells (or walls) on left and right.
        for (let c = 0; c < COLS; c++) {
            let wellDepth = 0
            for (let r = 0; r < ROWS; r++) {
                // Check walls for this cell
                const leftFilled = (c === 0) || (grid[r][c-1] !== 0)
                const rightFilled = (c === COLS - 1) || (grid[r][c+1] !== 0)

                if (grid[r][c] === 0 && leftFilled && rightFilled) {
                    wellDepth++
                    wells += wellDepth // Accumulated depth (1, 1+2=3, 1+2+3=6...)
                } else {
                    wellDepth = 0
                }
            }
        }

        // 5. Bumpiness
        // Sum of absolute differences of adjacent column heights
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
