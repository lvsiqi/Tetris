import { SCORING, MAX_SPEED_LEVEL, LEVEL_SPEEDS } from '../config/config'

export class ScoringSystem {
    constructor() {
        this.score = 0
        this.lines = 0
        this.level = 1
        this.combo = 0
        this.b2b = false
    }

    reset() {
        this.score = 0
        this.lines = 0
        this.level = 1
        this.combo = 0
        this.b2b = false
    }

    calculate(rowCount, spinType, arena, hasExploded = false) {
        let roundScore = 0
        let specialEvent = null
        let isDifficult = false
        
        // Check for Perfect Clear
        // 只有在有消除行且没有发生炸弹爆炸的情况下，才检查全清
        const isPerfectClear = rowCount > 0 && !hasExploded && arena.isEmpty()

        // 限制分数倍率上限
        const scoreMultiplier = Math.min(this.level, MAX_SPEED_LEVEL)

        // Base Score Calculation
        if (spinType === 't-spin') {
            roundScore = (SCORING.T_SPIN[rowCount] || SCORING.T_SPIN[3]) * scoreMultiplier
            specialEvent = 't-spin'
            isDifficult = true
        } else if (spinType === 't-spin-mini') {
            roundScore = (SCORING.MINI_T_SPIN[rowCount] || SCORING.MINI_T_SPIN[0]) * scoreMultiplier
            specialEvent = 't-spin-mini'
            isDifficult = true
        } else if (spinType && spinType.endsWith('-spin')) {
            specialEvent = spinType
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
            this.b2b = true
        } else if (rowCount > 0) {
            this.b2b = false
        }

        // Combo Bonus
        if (this.combo > 1 && rowCount > 0) {
            roundScore += SCORING.COMBO_MULTIPLIER * this.combo * scoreMultiplier
        }

        // Perfect Clear
        if (isPerfectClear) {
            specialEvent = 'perfect'
            roundScore += SCORING.PERFECT_CLEAR * scoreMultiplier
        }

        // Update State
        if (rowCount > 0) {
            this.combo += rowCount
        } else if (!spinType) {
            // Only reset combo if no lines cleared AND no spin (T-Spin Zero maintains combo)
            this.combo = 0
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

    getDropInterval() {
        // 优化后的速度曲线 (单位: ms)
        if (this.level <= 20) {
            return LEVEL_SPEEDS[this.level - 1];
        } else {
            return LEVEL_SPEEDS[LEVEL_SPEEDS.length - 1];
        }
    }

    getStats() {
        return {
            score: this.score,
            lines: this.lines,
            level: this.level,
            combo: this.combo
        }
    }
}
