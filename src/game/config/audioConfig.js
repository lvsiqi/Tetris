/**
 * 音效系统统一配置
 *
 * trim 是每个音效的最终音量微调（1 = 设计基准）；
 * throttle 是同类音效的最小触发间隔（ms），避免 DAS/ARR 时机关枪；
 * target 是 sound-lab 离线测量的峰值目标区间，用于检查混音平衡。
 */
export const AUDIO_MIX = {
    master: 0.9,
    bus: 3.5,
    sampleVolume: 0.4,

    compressor: {
        threshold: -10,
        knee: 12,
        ratio: 4,
        attack: 0.002,
        release: 0.2
    },

    events: {
        move: { trim: 1, throttle: 24, target: [0.006, 0.014] },
        rotate: { trim: 1, throttle: 30, target: [0.012, 0.025] },
        land: { trim: 0.85, throttle: 40, target: [0.010, 0.022] },
        hold: { trim: 1, throttle: 40, target: [0.02, 0.04] },
        drop: { trim: 0.9, throttle: 20, target: [0.022, 0.040] },
        dropTight: { trim: 1.15, throttle: 20, target: [0.022, 0.040] },
        hardDrop: { trim: 1, throttle: 40, target: [0.01, 0.022] },
        clear: { trim: 1, throttle: 0, target: [0.05, 0.22] },
        receive: { trim: 1, throttle: 100, target: [0.05, 0.09] },
        explode: { trim: 0.9, throttle: 0, target: [0.15, 0.24] },
        milestone: { trim: 1, throttle: 0, target: [0.12, 0.18] },
        gameOver: { trim: 1, throttle: 0, target: [0.22, 0.35] },
        pause: { trim: 1, throttle: 80, target: [0.06, 0.09] },
        resume: { trim: 1, throttle: 80, target: [0.06, 0.09] },
        countdown: { trim: 1.7, throttle: 0, target: [0.04, 0.07] },
        go: { trim: 1.2, throttle: 0, target: [0.08, 0.13] },
        levelUp: { trim: 0.8, throttle: 0, target: [0.06, 0.10] },
        victory: { trim: 0.85, throttle: 0, target: [0.14, 0.24] }
    }
}
