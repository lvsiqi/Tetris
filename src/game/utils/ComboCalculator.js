/**
 * Combo 计算工具
 * 统一 ScoringSystem 和 GarbageSystem 的 Combo 更新逻辑
 */

/**
 * 计算新的 combo 值
 * @param {number} currentCombo - 当前 combo 值
 * @param {number} rowCount - 消除的行数
 * @param {string|null} spinType - 旋转类型 (如 't-spin', 't-spin-mini', 's-spin' 等)
 * @returns {number} 新的 combo 值
 * 
 * 规则（标准 TETR.IO/现代俄罗斯方块）：
 * 1. 消除行数 > 0：combo++（每次消除 +1，不论消几行）
 * 2. 消除行数 = 0 但有 Spin（如 T-Spin Zero）：combo++（保持连击）
 * 3. 消除行数 = 0 且无 Spin：combo = 0（重置）
 */
export function calculateCombo(currentCombo, rowCount, spinType = null) {
    if (rowCount > 0) {
        // 有消除：每次 +1（标准规则）
        return currentCombo + 1
    } else if (spinType) {
        // 无消除但有 Spin（T-Spin Zero 等）：保持 combo +1
        return currentCombo + 1
    } else {
        // 无消除无 Spin：重置
        return 0
    }
}

/**
 * 判断是否为 Spin 动作（包括 T-Spin Zero）
 * @param {string|null} spinType - 旋转类型
 * @returns {boolean}
 */
export function isSpin(spinType) {
    return spinType && spinType.endsWith('-spin')
}
