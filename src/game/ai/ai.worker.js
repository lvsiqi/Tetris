import { TetrisAI } from './TetrisAI'
import { Piece } from '../models/Piece'

// Initialize AI instance inside the worker
const ai = new TetrisAI()

/**
 * AI Worker Message Handler
 * Receives game state and returns the best move
 */
self.onmessage = (e) => {
    const { grid, currentPiece, nextPiece, holdPiece, weights, requestId } = e.data
    
    // Update weights if provided (e.g., for dynamic difficulty)
    if (weights) {
        ai.weights = { ...ai.weights, ...weights }
    }

    // Reconstruct Piece objects to restore their methods (like clone)
    const cp = currentPiece ? reconstructPiece(currentPiece) : null
    const np = nextPiece ? reconstructPiece(nextPiece) : null
    const hp = holdPiece ? reconstructPiece(holdPiece) : null

    try {
        // Calculate the best move
        const result = ai.getBestMove(grid, cp, np, hp)
        
        // Send result back to main thread
        self.postMessage({
            success: true,
            result,
            requestId
        })
    } catch (error) {
        self.postMessage({
            success: false,
            error: error.message,
            requestId
        })
    }
}

/**
 * Helper to reconstruct a Piece object from a plain object
 */
function reconstructPiece(data) {
    if (!data) return null
    const piece = new Piece(data.type, data.matrix, data.x, data.y)
    piece.rotation = data.rotation || 0
    piece.lockResetCount = data.lockResetCount || 0
    piece.lowestY = data.lowestY || 0
    piece.lastKickIndex = data.lastKickIndex || 0
    return piece
}
