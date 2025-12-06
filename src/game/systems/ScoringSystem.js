import { SCORING, MAX_SPEED_LEVEL } from '../config/config'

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

    calculate(rowCount, spinType, isPerfectClear) {
        let roundScore = 0
        let specialEvent = null
        let isDifficult = false
        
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
        this.level = Math.floor(this.lines / 10) + 1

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
        if (this.level <= 10) {
            return 1000 - (this.level - 1) * 100
        } else if (this.level <= MAX_SPEED_LEVEL) {
            return 100 - (this.level - 10) * 8
        } else {
            return 20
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
