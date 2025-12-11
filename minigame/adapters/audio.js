/**
 * 音效系统适配层
 * 使用 wx.createInnerAudioContext 替代 Web Audio API
 */

// 音效池配置
const AUDIO_POOL_SIZE = 5  // 每种音效的实例数量

// 音效文件路径 (使用实际的音效文件)
const AUDIO_FILES = {
    move: 'audio/tetris_move.wav',
    rotate: 'audio/tetris_rotate.wav',
    drop: 'audio/tetris_drop.wav',
    land: 'audio/tetris_land.wav',
    clear1: 'audio/tetris_clear_1.wav',
    clear2: 'audio/tetris_clear_2.wav',
    clear3: 'audio/tetris_clear_3.wav',
    clear4: 'audio/tetris_clear_4.wav',  // Tetris (4行消除)
    gameOver: 'audio/tetris_gameover.wav',
    pause: 'audio/tetris_pause.wav',
    resume: 'audio/tetris_resume.wav'
}

/**
 * 音效管理器类
 */
class AudioManager {
    constructor() {
        this.enabled = true
        this.pools = {}  // 音效池
        this.initialized = false
    }

    /**
     * 初始化音效池
     * 预加载所有音效
     */
    init() {
        if (this.initialized) return

        Object.keys(AUDIO_FILES).forEach(name => {
            this.pools[name] = []
            for (let i = 0; i < AUDIO_POOL_SIZE; i++) {
                const audio = wx.createInnerAudioContext()
                audio.src = AUDIO_FILES[name]
                audio.volume = 0.5
                this.pools[name].push({
                    instance: audio,
                    playing: false
                })
            }
        })

        this.initialized = true
    }

    /**
     * 播放音效
     * @param {string} name - 音效名称
     * @param {number} volume - 音量 (0-1)
     */
    play(name, volume = 0.5) {
        if (!this.enabled || !this.pools[name]) return

        // 从池中找一个空闲的音效实例
        const pool = this.pools[name]
        let audioItem = pool.find(item => !item.playing)

        // 如果没有空闲的，使用第一个（强制重播）
        if (!audioItem) {
            audioItem = pool[0]
            audioItem.instance.stop()
        }

        audioItem.playing = true
        audioItem.instance.volume = volume
        audioItem.instance.seek(0)
        audioItem.instance.play()

        // 播放结束后标记为空闲
        audioItem.instance.onEnded(() => {
            audioItem.playing = false
        })
    }

    /**
     * 设置是否启用音效
     */
    setEnabled(enabled) {
        this.enabled = enabled
    }

    /**
     * 停止所有音效
     */
    stopAll() {
        Object.values(this.pools).forEach(pool => {
            pool.forEach(item => {
                item.instance.stop()
                item.playing = false
            })
        })
    }

    /**
     * 销毁所有音效实例
     */
    destroy() {
        Object.values(this.pools).forEach(pool => {
            pool.forEach(item => {
                item.instance.destroy()
            })
        })
        this.pools = {}
        this.initialized = false
    }
}

// 导出单例
export const audioManager = new AudioManager()

// 便捷方法
export function playSound(name, volume) {
    audioManager.play(name, volume)
}

export function initAudio() {
    audioManager.init()
}

export function setAudioEnabled(enabled) {
    audioManager.setEnabled(enabled)
}
