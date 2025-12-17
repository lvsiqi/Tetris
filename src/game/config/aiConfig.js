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
    tSpin: 4.0,
    tSpinMini: 1.0,
    allSpin: 0.0,
    //炸弹系统相关
    bumpiness: -0.5, // 平整度敏感度
    bombImprovementMultiplier: 2.0,  // 炸弹改善值的放大系数
    sealedHoleMultiplier: 3.0,  // 炸开封闭空洞的奖励倍数
    
    // 生存模式配置
    heightPenaltyThreshold: 16, // 触发强力惩罚的高度阈值
    heightPenaltyMultiplier: 10 // 高度惩罚系数
}
