/**
 * AI Configuration
 * Default weights for the Tetris AI heuristic evaluation
 *
 * 基于 El-Tetris / Dellacherie 算法，借鉴 Cold Clear / MisaMino 优化
 * 注意：各权重经过协调，避免互相冲突
 */
export const DEFAULT_AI_WEIGHTS = {
    // ==================== 基础评估权重 ====================
    landingHeight: -4.5,        // 落点高度惩罚（越低越好）
    rowsEliminated: 3.4,        // 消行基础奖励（会被 lineClearMultiplier 放大）
    rowTransitions: -3.2,       // 行方向空实交替惩罚
    columnTransitions: -9.3,    // 列方向空实交替惩罚（最重要）
    holes: -7.89,               // 空洞基础惩罚（会被深度加权）
    wells: -3.39,               // 井深惩罚（I 槽会被抵消）
    bumpiness: -0.5,            // 表面平整度惩罚（排除 I 槽列）

    // ==================== 消行阶梯奖励 ====================
    // 鼓励多消，Tetris(4消) 获得最高奖励
    // 最终奖励 = rowsEliminated × rowCount × lineClearMultiplier[rowCount]
    lineClearMultiplier: {
        1: 1.0,     // 单消：基础奖励
        2: 2.2,     // 双消：鼓励
        3: 3.5,     // 三消：更高奖励
        4: 6.0      // Tetris：最高奖励（鼓励保留 I 槽）
    },

    // ==================== 高级评估（借鉴主流AI）====================
    // 空洞深度分层惩罚：深层空洞更难修复
    // 惩罚公式：holes × (1 + coveredLayers × multiplier)
    holeDepthMultiplier: 0.3,   // 每多一层覆盖，额外惩罚 30%（降低以避免过度惩罚）

    // I 槽管理：鼓励在边缘保留 Tetris 井
    // 满足条件时：井惩罚会被抵消 + 额外奖励
    iWellBonus: 4.0,            // I 槽净奖励（提高以鼓励保留 Tetris 井）
    iWellColumn: 9,             // I 槽位置（0=最左，9=最右）
    iWellMinDepth: 2,           // I 槽最小深度（放宽条件）
    iWellMaxDepth: 8,           // I 槽最大深度（允许更深的井）

    // 平均高度评估：比单看最高列更全面
    avgHeightPenalty: -0.2,     // 平均高度惩罚（轻微）

    // ==================== T-Spin / All-Spin ====================
    // T-Spin 奖励与消行数挂钩（只有消行的 T-Spin 才有价值）
    // 设计理念：T-Spin 的价值在于高效消行 + B2B 加成，不鼓励空转炫技
    tSpinBonus: {
        0: 0.0,     // T-Spin 0消：无奖励（空转没意义）
        1: 3.0,     // T-Spin Single：中等奖励（有 B2B）
        2: 6.0,     // T-Spin Double：高奖励（核心攻击手段）
        3: 10.0     // T-Spin Triple：最高奖励（极难极强）
    },
    tSpinMiniBonus: {
        0: 0.0,     // T-Spin Mini 0消：无奖励
        1: 1.0,     // T-Spin Mini Single：低奖励
        2: 2.0      // T-Spin Mini Double：中等奖励
    },
    allSpin: 0.0,               // All-Spin 奖励（默认关闭）

    // ==================== 炸弹系统 ====================
    bombImprovementMultiplier: 2.0,  // 炸弹改善值的放大系数
    sealedHoleMultiplier: 3.0,       // 炸开封闭空洞的奖励倍数

    // ==================== 生存策略配置 ====================
    // 阶段 1: 警戒高度（开始增加惩罚）
    heightPenaltyThreshold: 12,      // 触发高度惩罚的阈值
    heightPenaltyMultiplier: 12,     // 高度惩罚系数

    // 阶段 2: 生存模式（主动切换策略）
    survivalModeThreshold: 14,       // 触发生存模式的高度
    survivalRowsBonus: 1.5,          // 生存模式下消行奖励倍数
    survivalTSpinDiscount: 0.3,      // 生存模式下 T-Spin 奖励折扣
    survivalBombDiscount: 0.5,       // 生存模式下炸弹奖励折扣

    // ==================== 搜索配置 ====================
    maxBfsStates: 50000,             // BFS 最大搜索状态数（防止极端情况卡死）
    beamWidth: 8,                    // Beam Search 宽度（前瞻候选数量）
}

// ==================== AI 动作配置 ====================
// AI 动作间隔计算公式: Math.max(MIN_AI_ACTION_DELAY, ARR - currentLevel)
export const AI_ACTION_DELAY = {
    minActionDelay: 8,               // AI 动作间隔下限（ms）
    thinkDelayBase: 100,             // AI 思考延迟基础值（ms）
    thinkDelayDecrease: 8,           // 每级减少的思考时间（ms）
}
