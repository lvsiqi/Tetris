export class SoundManager {
    constructor() {
        this.ctx = null
        this.enabled = true
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)()
        }
    }

    playTone(freq, type, duration, vol = 0.1) {
        if (!this.enabled) return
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

    move() { 
        this.playTone(300, 'triangle', 0.05, 0.05) 
    }

    rotate() { 
        this.playTone(500, 'sine', 0.05, 0.05) 
    }

    drop() { 
        this.playTone(150, 'square', 0.1, 0.08) 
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
            
            gain.gain.setValueAtTime(0.1, now + i * 0.08)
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
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(800, now)
        osc.frequency.exponentialRampToValueAtTime(100, now + 1.5)
        
        gain.gain.setValueAtTime(0.3, now)
        gain.gain.linearRampToValueAtTime(0, now + 1.5)
        
        osc.connect(gain)
        gain.connect(this.ctx.destination)
        
        osc.start(now)
        osc.stop(now + 1.5)
    }

    pause() {
        this.playTone(400, 'sine', 0.1, 0.1)
        setTimeout(() => this.playTone(300, 'sine', 0.1, 0.1), 100)
    }

    resume() {
        this.playTone(300, 'sine', 0.1, 0.1)
        setTimeout(() => this.playTone(400, 'sine', 0.1, 0.1), 100)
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
        noiseGain.gain.setValueAtTime(0.5, this.ctx.currentTime)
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
            gain.gain.linearRampToValueAtTime(0.1, startTime + 0.05)
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.8)
            
            osc.connect(gain)
            gain.connect(this.ctx.destination)
            
            osc.start(startTime)
            osc.stop(startTime + 0.8)
        })
    }
}
