import { SCORING } from '../config/config'
import { calculateCombo } from '../utils/ComboCalculator'

// 分数倍率上限
const MAX_SCORE_MULTIPLIER = 20

export class ScoringSystem {
    constructor() {
        this.score = 0
        this.lines = 0
        this.level = 1
        this.combo = 0
        this.b2b = false

        // 赛后统计
        this.pieces = 0
        this.maxCombo = 0
        this.tSpins = 0
        this.miniTSpins = 0
        this.perfectClears = 0
        this.clearDistribution = [0, 0, 0, 0, 0] // 按消行数 0-4 统计
    }

    reset() {
        this.score = 0
        this.lines = 0
        this.level = 1
        this.combo = 0
        this.b2b = false

        this.pieces = 0
        this.maxCombo = 0
        this.tSpins = 0
        this.miniTSpins = 0
        this.perfectClears = 0
        this.clearDistribution = [0, 0, 0, 0, 0]
    }

    /** 每锁定一个方块调用一次，用于计算 PPS */
    registerPiece() {
        this.pieces += 1
    }

    calculate(rowCount, spinType, arena, hasExploded = false) {
        let roundScore = 0
        let specialEvent = null
        let isDifficult = false
        
        // Check for Perfect Clear
        // 只有在有消除行且没有发生炸弹爆炸的情况下，才检查全清
        const isPerfectClear = rowCount > 0 && !hasExploded && arena.isEmpty()

        // 限制分数倍率上限
        const scoreMultiplier = Math.min(this.level, MAX_SCORE_MULTIPLIER)

        // Base Score Calculation
        if (spinType === 't-spin') {
            roundScore = (SCORING.T_SPIN[rowCount] || SCORING.T_SPIN[3]) * scoreMultiplier
            specialEvent = `t-spin-${rowCount}`
            isDifficult = true
        } else if (spinType === 't-spin-mini') {
            roundScore = (SCORING.MINI_T_SPIN[rowCount] || SCORING.MINI_T_SPIN[0]) * scoreMultiplier
            specialEvent = `t-spin-mini-${rowCount}`
            isDifficult = true
        } else if (spinType && spinType.endsWith('-spin')) {
            specialEvent = `${spinType}-${rowCount}`
            if (rowCount > 0) {
                roundScore = SCORING.ALL_SPIN_PER_LINE * rowCount * scoreMultiplier
                isDifficult = true
            }
        } else {
            roundScore = SCORING.BASE[rowCount] * scoreMultiplier
            if (rowCount === 4) {
                specialEvent = 'tetris'
                isDifficult = true
            } else if (rowCount === 3) {
                specialEvent = 'triple'
            } else if (rowCount === 2) {
                specialEvent = 'double'
            }
        }
        
        // Back-to-Back Bonus
        if (isDifficult) {
            if (this.b2b && rowCount > 0) {
                roundScore = Math.floor(roundScore * SCORING.B2B_MULTIPLIER)
                specialEvent = 'b2b ' + (specialEvent || '')
            }
            // 只有在产生消行时，才开启/刷新 B2B 状态
            // 0 行的 T-Spin/Mini T-Spin 不应该开启 B2B，但也不应该中断 B2B（保持原状）
            if (rowCount > 0) {
                this.b2b = true
            }
        } else if (rowCount > 0) {
            this.b2b = false
        }

        // Combo Bonus
        // 从第二次连续消行（Combo 1）开始奖励
        if (this.combo > 0 && rowCount > 0) {
            roundScore += SCORING.COMBO_MULTIPLIER * this.combo * scoreMultiplier
        }

        // Perfect Clear
        if (isPerfectClear) {
            specialEvent = 'perfect'
            roundScore += SCORING.PERFECT_CLEAR * scoreMultiplier
        }

        // Update Combo (由 ScoringSystem 统一管理)
        this.combo = calculateCombo(this.combo, rowCount, spinType)
        this.maxCombo = Math.max(this.maxCombo, this.combo)

        // 赛后统计：消行分布 / T-Spin / Perfect Clear
        if (rowCount > 0) {
            this.clearDistribution[rowCount] += 1
        }
        if (spinType === 't-spin') {
            this.tSpins += 1
        } else if (spinType === 't-spin-mini') {
            this.tSpins += 1
            this.miniTSpins += 1
        }
        if (isPerfectClear) {
            this.perfectClears += 1
        }

        this.score += roundScore
        this.lines += rowCount
        
        // Level calculation:
        // Level 1: 0-10 lines (11 lines total)
        // Level 2: 11-20 lines (10 lines total)
        // Level 3: 21-30 lines (10 lines total)
        // Formula: floor((lines - 1) / 10) + 1, but ensuring level 1 for 0 lines.
        if (this.lines <= 10) {
            this.level = 1
        } else {
            this.level = Math.floor((this.lines - 1) / 10) + 1
        }

        return {
            score: this.score,
            lines: this.lines,
            level: this.level,
            combo: this.combo,
            event: specialEvent,
            roundScore,
            rowCount
        }
    }
    
    resetCombo() {
        this.combo = 0
    }

    getStats() {
        return {
            score: this.score,
            lines: this.lines,
            level: this.level,
            combo: this.combo,
            pieces: this.pieces,
            maxCombo: this.maxCombo,
            tSpins: this.tSpins,
            miniTSpins: this.miniTSpins,
            perfectClears: this.perfectClears,
            clearDistribution: [...this.clearDistribution]
        }
    }
}
