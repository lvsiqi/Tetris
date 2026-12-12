import { MAX_ACTIVE_PARTICLES, EXPLOSION_PARTICLE_COUNT } from './config'

/**
 * 特效系统统一配方
 *
 * 这里只放“效果参数”，不放视觉样式；CSS 负责外观，Canvas 负责粒子。
 * 不启用自动性能降级：现代设备按完整预算运行，仅为 reduced-motion 提供降级路径。
 */
export const EFFECT_TUNING = {
    particles: {
        maxActive: MAX_ACTIVE_PARTICLES,

        rowBurstPerBlock: 12,
        rowBurstReduced: 3,

        bombBurst: EXPLOSION_PARTICLE_COUNT,
        bombBurstReduced: 6,

        hardDropSparks: 10,
        hardDropSparksReduced: 2,

        confetti: 80,
        confettiReduced: 0,
        confettiColors: ['#35e2ff', '#7c5cff', '#f3f5fb', '#ffcf5c'],

        // 寿命衰减按固定 60Hz 计算
        normalDecay: 0.02,
        trailDecay: 0.03,
        confettiDecay: 0.01,
        shockwaveDecay: 0.05,
        beamDecay: 0.08,
        lockDecay: 0.02,

        confettiLife: 4.0
    },

    impulse: {
        lock: 8,
        hardDropMin: 10,
        hardDropMax: 12,
        hardDropScale: 0.55,
        garbagePerLine: 0.7,
        garbageMax: 8,
        springK: 0.8,
        friction: 0.3,
        maxOffset: 15
    },

    attack: {
        durationMs: 800,
        cleanupMs: 1000
    },

    season: {
        autoSwitchMs: 15000,
        maxDpr: 2
    }
}
