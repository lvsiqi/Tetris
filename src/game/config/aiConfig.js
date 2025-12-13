/**
 * AI Configuration
 * Default weights for the Tetris AI heuristic evaluation
 */
export const DEFAULT_AI_WEIGHTS = {
    landingHeight: -4.5,
    rowsEliminated: 3.4,
    rowTransitions: -3.2,
    columnTransitions: -9.3,
    holes: -7.89,
    wells: -3.39,
    bumpiness: -0.18,
    tSpin: 4.0,
    tSpinMini: 1.0,
    allSpin: 0.0
}
