import { SOUND_VOLUMES } from '../config/config.js'

export class SoundManager {
    constructor() {
        this.ctx = null
        this.enabled = true
        this.lastPlayTime = {} // 用于防抖
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)()
        }
    }
    
    // 简单的防抖检查
    canPlay(key, minInterval = 50) {
        const now = Date.now()
        if (this.lastPlayTime[key] && (now - this.lastPlayTime[key] < minInterval)) {
            return false
        }
        this.lastPlayTime[key] = now
        return true
    }

    playTone(freq, type, duration, vol = 0.1) {
        if (!this.enabled) return
        // 旋转音效防抖
        if (type === 'sine' && duration === 0.05 && !this.canPlay('rotate', 50)) return

        this.init()
        if (this.ctx.state === 'suspended') this.ctx.resume()
        
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        
        osc.type = type
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime)
        
        gain.gain.setValueAtTime(vol, this.ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration)
        
        osc.connect(gain)
        gain.connect(this.ctx.destination)
        
        osc.start()
        osc.stop(this.ctx.currentTime + duration)
    }

    playPercussion(startFreq, endFreq, type, duration, vol) {
        if (!this.enabled) return
        this.init()
        if (this.ctx.state === 'suspended') this.ctx.resume()
        
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        
        osc.type = type
        osc.frequency.setValueAtTime(startFreq, this.ctx.currentTime)
        osc.frequency.exponentialRampToValueAtTime(endFreq, this.ctx.currentTime + duration)
        
        // 快速起音和衰减，模拟硬物撞击
        gain.gain.setValueAtTime(0, this.ctx.currentTime)
        gain.gain.linearRampToValueAtTime(vol, this.ctx.currentTime + 0.002)
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration)
        
        osc.connect(gain)
        gain.connect(this.ctx.destination)
        
        osc.start()
        osc.stop(this.ctx.currentTime + duration)
    }

    move() {
        // 移动音效：清脆的机械"咔"声 (Tetris.io 风格)
        if (!this.canPlay('move', 50)) return
        // 使用方波 (square) 产生机械感，快速扫频 (600Hz -> 100Hz) 产生打击感
        this.playPercussion(600, 100, 'square', 0.03, SOUND_VOLUMES.MOVE)
    }

    rotate() {
        this.playTone(500, 'sine', 0.05, SOUND_VOLUMES.ROTATE)
    }

    land() {
        // 触底音效：沉闷的"笃"声 (Tetris.io 风格)
        // 低频正弦波快速下潜，音量较小，不喧宾夺主
        this.playPercussion(350, 50, 'sine', 0.03, SOUND_VOLUMES.LAND)
    }

    drop() {
        // 锁定音效：干脆的撞击声 (Tetris.io 风格)
        // 降低起始频率避免"啾"声，使用锯齿波 (sawtooth) 增加粗糙感和冲击力
        // 频率快速下潜 (220Hz -> 20Hz)，模拟重物落地的短促低音
        this.playPercussion(220, 20, 'sawtooth', 0.04, SOUND_VOLUMES.DROP)
    }
    
    clear(lines) {
        if (!this.enabled) return
        this.init()
        if (this.ctx.state === 'suspended') this.ctx.resume()

        const now = this.ctx.currentTime
        const types = ['sine', 'square', 'triangle', 'sawtooth']
        const type = types[Math.min(lines - 1, 3)]
        
        // 简单的琶音效果
        for(let i = 0; i < lines + 2; i++) {
            const osc = this.ctx.createOscillator()
            const gain = this.ctx.createGain()
            
            osc.type = type
            // 频率随消除行数增加
            osc.frequency.setValueAtTime(440 + (i * 100) + (lines * 100), now + i * 0.08)
            
            gain.gain.setValueAtTime(SOUND_VOLUMES.CLEAR, now + i * 0.08)
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.3)
            
            osc.connect(gain)
            gain.connect(this.ctx.destination)
            
            osc.start(now + i * 0.08)
            osc.stop(now + i * 0.08 + 0.3)
        }
    }
    
    gameOver() {
        if (!this.enabled) return
        this.init()
        if (this.ctx.state === 'suspended') this.ctx.resume()

        const now = this.ctx.currentTime
        
        // 熄火声：低沉的三角波下潜，模拟能量耗尽
        const bassOsc = this.ctx.createOscillator()
        const bassGain = this.ctx.createGain()
        bassOsc.type = 'triangle'
        bassOsc.frequency.setValueAtTime(150, now) 
        bassOsc.frequency.exponentialRampToValueAtTime(40, now + 0.8) // 快速下潜
        
        bassGain.gain.setValueAtTime(0, now)
        bassGain.gain.linearRampToValueAtTime(SOUND_VOLUMES.GAME_OVER, now + 0.1)
        bassGain.gain.linearRampToValueAtTime(0, now + 0.8)
        
        bassOsc.connect(bassGain)
        bassGain.connect(this.ctx.destination)
        bassOsc.start(now)
        bassOsc.stop(now + 0.8)
    }

    pause() {
        this.playTone(400, 'sine', 0.1, SOUND_VOLUMES.PAUSE)
        setTimeout(() => this.playTone(300, 'sine', 0.1, SOUND_VOLUMES.PAUSE), 100)
    }

    resume() {
        this.playTone(300, 'sine', 0.1, SOUND_VOLUMES.RESUME)
        setTimeout(() => this.playTone(400, 'sine', 0.1, SOUND_VOLUMES.RESUME), 100)
    }

    explode() {
        if (!this.enabled) return
        this.init()
        if (this.ctx.state === 'suspended') this.ctx.resume()
        
        const bufferSize = this.ctx.sampleRate * 0.5
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1
        }

        const noise = this.ctx.createBufferSource()
        noise.buffer = buffer

        const noiseFilter = this.ctx.createBiquadFilter()
        noiseFilter.type = 'lowpass'
        noiseFilter.frequency.value = 1000
        noiseFilter.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.5)

        const noiseGain = this.ctx.createGain()
        noiseGain.gain.setValueAtTime(SOUND_VOLUMES.EXPLODE, this.ctx.currentTime)
        noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5)

        noise.connect(noiseFilter)
        noiseFilter.connect(noiseGain)
        noiseGain.connect(this.ctx.destination)
        noise.start()
    }

    milestone() {
        if (!this.enabled) return
        this.init()
        if (this.ctx.state === 'suspended') this.ctx.resume()

        const now = this.ctx.currentTime
        // 播放一个大调三和弦 (C Major: C4, E4, G4, C5)
        const notes = [523.25, 659.25, 783.99, 1046.50]

        notes.forEach((freq, i) => {
            const osc = this.ctx.createOscillator()
            const gain = this.ctx.createGain()

            osc.type = 'sine'
            osc.frequency.value = freq

            // 依次播放，形成琶音
            const startTime = now + i * 0.1

            gain.gain.setValueAtTime(0, startTime)
            gain.gain.linearRampToValueAtTime(SOUND_VOLUMES.MILESTONE, startTime + 0.05)
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.8)

            osc.connect(gain)
            gain.connect(this.ctx.destination)

            osc.start(startTime)
            osc.stop(startTime + 0.8)
        })
    }

    /**
     * 垃圾行突出音效（TETR.IO 风格）
     * 播放威胁性的"警报"音效，提醒玩家垃圾行已插入
     */
    receive() {
        if (!this.enabled) return
        // 防止高频触发时音效堆叠
        if (!this.canPlay('receive', 100)) return

        this.init()
        if (this.ctx.state === 'suspended') this.ctx.resume()

        const now = this.ctx.currentTime

        // 第一段：低频警报音（模拟威胁来袭）
        const osc1 = this.ctx.createOscillator()
        const gain1 = this.ctx.createGain()
        osc1.type = 'sawtooth' // 锯齿波产生刺耳的警告感
        osc1.frequency.setValueAtTime(180, now)
        osc1.frequency.exponentialRampToValueAtTime(120, now + 0.15)

        gain1.gain.setValueAtTime(0, now)
        gain1.gain.linearRampToValueAtTime(SOUND_VOLUMES.RECEIVE_LOW, now + 0.02)
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15)

        osc1.connect(gain1)
        gain1.connect(this.ctx.destination)
        osc1.start(now)
        osc1.stop(now + 0.15)

        // 第二段：高频刺耳音（强调危险）
        const osc2 = this.ctx.createOscillator()
        const gain2 = this.ctx.createGain()
        osc2.type = 'square' // 方波增加紧张感
        osc2.frequency.setValueAtTime(800, now + 0.08)
        osc2.frequency.exponentialRampToValueAtTime(400, now + 0.2)

        gain2.gain.setValueAtTime(0, now + 0.08)
        gain2.gain.linearRampToValueAtTime(SOUND_VOLUMES.RECEIVE_HIGH, now + 0.1)
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.2)

        osc2.connect(gain2)
        gain2.connect(this.ctx.destination)
        osc2.start(now + 0.08)
        osc2.stop(now + 0.2)
    }
}
