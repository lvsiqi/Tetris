/**
 * 音效管理器 - 微信小游戏适配版
 * 使用 wx.createInnerAudioContext 替代 Web Audio API
 */

import { playSound, initAudio, setAudioEnabled } from '../../adapters/audio'

export class SoundManager {
    constructor() {
        this.enabled = true
        this.initialized = false
    }

    init() {
        if (this.initialized) return
        initAudio()
        this.initialized = true
    }

    setEnabled(enabled) {
        this.enabled = enabled
        setAudioEnabled(enabled)
    }

    // 移动音效
    move() {
        if (!this.enabled) return
        playSound('move', 0.3)
    }

    // 旋转音效
    rotate() {
        if (!this.enabled) return
        playSound('rotate', 0.4)
    }

    // 落地音效
    land() {
        if (!this.enabled) return
        playSound('land', 0.4)
    }

    // 硬降/锁定音效
    drop() {
        if (!this.enabled) return
        playSound('drop', 0.5)
    }

    // 消除音效 (根据消除行数播放不同音效)
    clear(lines = 1) {
        if (!this.enabled) return
        if (lines >= 4) {
            playSound('clear4', 0.6)  // Tetris
        } else if (lines === 3) {
            playSound('clear3', 0.5)
        } else if (lines === 2) {
            playSound('clear2', 0.5)
        } else {
            playSound('clear1', 0.5)
        }
    }

    // 升级音效 (复用 clear4)
    levelUp() {
        if (!this.enabled) return
        playSound('clear4', 0.6)
    }

    // 游戏结束音效
    gameOver() {
        if (!this.enabled) return
        playSound('gameOver', 0.7)
    }

    // Hold 音效 (复用 move)
    hold() {
        if (!this.enabled) return
        playSound('move', 0.4)
    }

    // 连击音效 (复用 clear 系列)
    combo(count) {
        if (!this.enabled) return
        const soundName = count >= 4 ? 'clear4' : `clear${Math.min(count, 3)}`
        playSound(soundName, Math.min(0.3 + count * 0.1, 0.8))
    }

    // T-Spin 音效 (复用 clear3)
    tspin() {
        if (!this.enabled) return
        playSound('clear3', 0.6)
    }

    // 炸弹爆炸音效 (复用 clear4)
    bomb() {
        if (!this.enabled) return
        playSound('clear4', 0.7)
    }

    // 里程碑音效 (复用 clear4)
    milestone() {
        if (!this.enabled) return
        playSound('clear4', 0.6)
    }

    // 暂停
    pause() {
        if (!this.enabled) return
        playSound('pause', 0.5)
    }

    // 恢复
    resume() {
        if (!this.enabled) return
        playSound('resume', 0.5)
    }
}
