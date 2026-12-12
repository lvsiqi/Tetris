import { SOUND_VOLUMES } from '../config/config.js'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/**
 * 现代方块音效引擎
 *
 * 设计目标：
 * - 不使用外部采样，全部用 Web Audio 合成，避免版权问题
 * - 点击/落地/锁定由「噪声瞬态 + 低频 body」叠层，接近现代方块游戏的 thock 手感
 * - 消行/里程碑用带混响的琶音，而不是裸方波
 * - 每次触发带轻微随机音高/声像，避免机关枪式重复
 * - 所有声音走 master -> compressor -> destination，防止叠音削波
 */
export class SoundManager {
    constructor(options = {}) {
        this.ctx = options.context || null
        this.master = null
        this.bus = null
        this.reverbIn = null
        this.noiseBuffer = null
        this.enabled = true
        this.volume = 1
        this.lastPlayTime = {}
        this._ownsContext = !options.context
    }

    unlock() {
        if (!this.ctx) return
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {})
        }
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext
            if (!AudioCtx) {
                this.enabled = false
                return
            }
            this.ctx = new AudioCtx()
        }

        this.unlock()
        if (!this.master) {
            this.buildGraph()
        }
    }

    buildGraph() {
        const ctx = this.ctx

        // 动态压缩：叠音时保持干净，不削波
        const compressor = ctx.createDynamicsCompressor()
        compressor.threshold.value = -10
        compressor.knee.value = 12
        compressor.ratio.value = 4
        compressor.attack.value = 0.002
        compressor.release.value = 0.2

        this.master = ctx.createGain()
        this.master.gain.value = 0.9 * this.volume
        this.master.connect(compressor)
        compressor.connect(ctx.destination)

        // 干声总线
        this.bus = ctx.createGain()
        this.bus.gain.value = 3.5
        this.bus.connect(this.master)

        // 短混响：给消行/锁定一点空间感
        const convolver = ctx.createConvolver()
        convolver.buffer = this.createImpulseResponse(0.55, 2.6)
        const wet = ctx.createGain()
        wet.gain.value = 0.16
        this.reverbIn = ctx.createGain()
        this.reverbIn.gain.value = 3.5
        this.reverbIn.connect(convolver)
        convolver.connect(wet)
        wet.connect(this.master)

        this.noiseBuffer = this.createNoiseBuffer(1)
    }

    setEnabled(value) {
        this.enabled = !!value
    }

    setVolume(value) {
        this.volume = clamp(Number(value) || 0, 0, 1)
        if (this.master) {
            this.master.gain.value = 0.9 * this.volume
        }
    }

    createNoiseBuffer(seconds) {
        const ctx = this.ctx
        const length = Math.max(1, Math.floor(ctx.sampleRate * seconds))
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
        const data = buffer.getChannelData(0)
        for (let i = 0; i < length; i++) {
            data[i] = Math.random() * 2 - 1
        }
        return buffer
    }

    createImpulseResponse(seconds, decay) {
        const ctx = this.ctx
        const length = Math.max(1, Math.floor(ctx.sampleRate * seconds))
        const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
        for (let channel = 0; channel < 2; channel++) {
            const data = buffer.getChannelData(channel)
            for (let i = 0; i < length; i++) {
                const t = i / length
                data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay)
            }
        }
        return buffer
    }

    /** 防抖：同一类音效的最小间隔（毫秒） */
    canPlay(key, minInterval = 20) {
        const now = Date.now()
        if (this.lastPlayTime[key] && now - this.lastPlayTime[key] < minInterval) {
            return false
        }
        this.lastPlayTime[key] = now
        return true
    }

    ready(key, minInterval) {
        if (!this.enabled) return false
        this.init()
        if (!this.ctx) return false
        return this.canPlay(key, minInterval)
    }

    jitter(amount = 0.02) {
        return 1 + (Math.random() * 2 - 1) * amount
    }

    connectVoice(node, pan = 0, reverb = 0) {
        const ctx = this.ctx
        let output = node

        if (ctx.createStereoPanner) {
            const panner = ctx.createStereoPanner()
            panner.pan.value = clamp(pan, -1, 1)
            output.connect(panner)
            output = panner
        }

        output.connect(this.bus)

        if (reverb > 0 && this.reverbIn) {
            const send = ctx.createGain()
            send.gain.value = clamp(reverb, 0, 1)
            output.connect(send)
            send.connect(this.reverbIn)
        }
    }

    /**
     * 单个音调声部
     * @param {object} options
     */
    tone(options = {}) {
        if (!this.ctx) return
        const {
            type = 'sine',
            freq = 440,
            freqEnd = null,
            duration = 0.1,
            gain = 0.08,
            attack = 0.002,
            pan = 0,
            reverb = 0,
            start = 0,
            filterType = null,
            filterFreq = null,
            filterEnd = null,
            q = 0.8
        } = options

        if (gain <= 0) return
        const ctx = this.ctx
        const t = ctx.currentTime + start

        const osc = ctx.createOscillator()
        osc.type = type
        osc.frequency.setValueAtTime(Math.max(1, freq), t)
        if (freqEnd) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + duration)
        }

        let node = osc
        if (filterType) {
            const filter = ctx.createBiquadFilter()
            filter.type = filterType
            filter.frequency.setValueAtTime(filterFreq || 1200, t)
            if (filterEnd) {
                filter.frequency.exponentialRampToValueAtTime(Math.max(20, filterEnd), t + duration)
            }
            filter.Q.value = q
            node.connect(filter)
            node = filter
        }

        const envelope = ctx.createGain()
        envelope.gain.setValueAtTime(0.0001, t)
        envelope.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t + Math.min(attack, duration * 0.5))
        envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration)

        node.connect(envelope)
        this.connectVoice(envelope, pan, reverb)

        osc.start(t)
        osc.stop(t + duration + 0.03)
    }

    /** 噪声瞬态：点击、thock、爆炸的核心 */
    noise(options = {}) {
        if (!this.ctx || !this.noiseBuffer) return
        const {
            duration = 0.05,
            gain = 0.05,
            filterType = 'bandpass',
            freq = 2000,
            freqEnd = null,
            q = 1,
            attack = 0.001,
            pan = 0,
            reverb = 0,
            start = 0
        } = options

        if (gain <= 0) return
        const ctx = this.ctx
        const t = ctx.currentTime + start

        const source = ctx.createBufferSource()
        source.buffer = this.noiseBuffer

        const filter = ctx.createBiquadFilter()
        filter.type = filterType
        filter.frequency.setValueAtTime(Math.max(20, freq), t)
        if (freqEnd) {
            filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration)
        }
        filter.Q.value = q

        const envelope = ctx.createGain()
        envelope.gain.setValueAtTime(0.0001, t)
        envelope.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), t + Math.min(attack, duration * 0.5))
        envelope.gain.exponentialRampToValueAtTime(0.0001, t + duration)

        source.connect(filter)
        filter.connect(envelope)
        this.connectVoice(envelope, pan, reverb)

        source.start(t)
        source.stop(t + duration + 0.02)
    }

    /** 低频 thump：落地、锁定、撞击的 body */
    thump(freq, freqEnd, duration, gain, pan = 0, reverb = 0) {
        this.tone({
            type: 'sine',
            freq,
            freqEnd,
            duration,
            gain,
            attack: 0.001,
            pan,
            reverb
        })
    }

    // ============================================================
    // 游戏音效
    // ============================================================

    move(direction = 0) {
        if (!this.ready('move', 22)) return
        const v = SOUND_VOLUMES.MOVE
        const pan = clamp(direction * 0.16, -0.3, 0.3) + (Math.random() - 0.5) * 0.06
        const pitch = this.jitter(0.03)

        this.noise({
            duration: 0.012,
            gain: v * 0.5,
            filterType: 'bandpass',
            freq: 3400 * pitch,
            q: 1.2,
            pan
        })
        this.tone({
            type: 'triangle',
            freq: 1500 * pitch,
            freqEnd: 980,
            duration: 0.02,
            gain: v * 0.32,
            pan
        })
    }

    rotate(direction = 0) {
        if (!this.ready('rotate', 28)) return
        const v = SOUND_VOLUMES.ROTATE
        const pan = clamp(direction * 0.1, -0.2, 0.2)
        const pitch = this.jitter(0.025)

        this.noise({
            duration: 0.018,
            gain: v * 0.55,
            filterType: 'bandpass',
            freq: 2300 * pitch,
            q: 1.6,
            pan
        })
        this.tone({
            type: 'sine',
            freq: 560 * pitch,
            freqEnd: 420,
            duration: 0.05,
            gain: v * 0.8,
            pan,
            reverb: 0.06
        })
    }

    land() {
        if (!this.ready('land', 36)) return
        const v = SOUND_VOLUMES.LAND
        this.thump(140, 68, 0.075, v * 0.7)
        this.noise({
            duration: 0.045,
            gain: v * 0.28,
            filterType: 'lowpass',
            freq: 620,
            freqEnd: 180,
            q: 0.7
        })
    }

    drop() {
        // 默认锁定：低调的木质 thock，重点在 body，噪声只留一点点
        if (!this.ready('drop', 18)) return
        const v = SOUND_VOLUMES.DROP
        const pitch = this.jitter(0.012)

        this.thump(150 * pitch, 78, 0.075, v * 0.4, 0, 0.05)
        this.noise({
            duration: 0.032,
            gain: v * 0.085,
            filterType: 'lowpass',
            freq: 720,
            freqEnd: 220,
            q: 0.6,
            reverb: 0.05
        })
        this.noise({
            duration: 0.006,
            gain: v * 0.028,
            filterType: 'bandpass',
            freq: 1800,
            q: 1.8
        })
    }

    dropTight() {
        // 备选锁定：更短更亮，仍然收掉高频毛刺
        if (!this.ready('dropTight', 18)) return
        const v = SOUND_VOLUMES.DROP
        const pitch = this.jitter(0.015)

        this.thump(220 * pitch, 110, 0.045, v * 0.34, 0, 0.04)
        this.noise({
            duration: 0.02,
            gain: v * 0.1,
            filterType: 'bandpass',
            freq: 1400,
            freqEnd: 900,
            q: 1.5,
            reverb: 0.05
        })
        this.noise({
            duration: 0.005,
            gain: v * 0.04,
            filterType: 'bandpass',
            freq: 2600,
            q: 2
        })
    }

    hardDrop(distance = 4) {
        // 硬降 whoosh；真正的落点由随后的 drop() 锁定音完成
        if (!this.ready('hardDrop', 40)) return
        const v = SOUND_VOLUMES.DROP
        const strength = clamp(distance / 12, 0.4, 1)

        this.noise({
            duration: 0.08,
            gain: v * 0.14 * strength,
            filterType: 'bandpass',
            freq: 400,
            freqEnd: 2600,
            q: 1.1
        })
        this.thump(95, 55, 0.1, v * 0.12 * strength)
    }

    hold() {
        if (!this.ready('hold', 40)) return
        const v = SOUND_VOLUMES.ROTATE
        this.tone({
            type: 'sine',
            freq: 780,
            freqEnd: 620,
            duration: 0.055,
            gain: v * 0.7
        })
        this.tone({
            type: 'sine',
            freq: 520,
            freqEnd: 440,
            duration: 0.05,
            gain: v * 0.4,
            start: 0.05
        })
    }

    clear(lines) {
        if (!this.ready('clear', 0)) return
        const count = clamp(lines, 1, 4)
        const v = SOUND_VOLUMES.CLEAR

        const chords = {
            1: [659.25, 987.77],
            2: [587.33, 880.0, 1174.66],
            3: [523.25, 783.99, 1046.5, 1318.51],
            4: [523.25, 659.25, 783.99, 1046.5, 1318.51]
        }
        const notes = chords[count] || chords[1]

        notes.forEach((freq, index) => {
            this.tone({
                type: index % 2 === 0 ? 'sine' : 'triangle',
                freq,
                duration: count === 4 ? 0.6 : 0.42,
                gain: v * (count === 4 ? 0.32 : 0.3),
                attack: 0.004,
                start: index * 0.045,
                pan: (index / Math.max(1, notes.length - 1) - 0.5) * 0.35,
                reverb: 0.28
            })
        })

        if (count === 4) {
            this.thump(130.81, 130.81, 0.5, v * 0.35, 0, 0.2)
            this.noise({
                duration: 0.32,
                gain: v * 0.12,
                filterType: 'highpass',
                freq: 6000,
                q: 0.7,
                reverb: 0.25
            })
        } else if (count >= 2) {
            this.noise({
                duration: 0.18,
                gain: v * 0.06,
                filterType: 'highpass',
                freq: 5000,
                q: 0.8,
                start: 0.03,
                reverb: 0.2
            })
        }
    }

    receive() {
        if (!this.ready('receive', 100)) return
        const low = SOUND_VOLUMES.RECEIVE_LOW
        const high = SOUND_VOLUMES.RECEIVE_HIGH

        // 低频警报
        this.tone({
            type: 'sawtooth',
            freq: 170,
            freqEnd: 105,
            duration: 0.18,
            gain: low * 0.5,
            filterType: 'lowpass',
            filterFreq: 760,
            reverb: 0.12
        })
        this.thump(95, 55, 0.2, low * 0.45, 0, 0.1)
        // 高频提示，不刺耳
        this.tone({
            type: 'square',
            freq: 520,
            freqEnd: 390,
            duration: 0.07,
            gain: high * 0.45,
            start: 0.06,
            filterType: 'lowpass',
            filterFreq: 1900
        })
    }

    explode() {
        if (!this.ready('explode', 0)) return
        const v = SOUND_VOLUMES.EXPLODE

        this.noise({
            duration: 0.55,
            gain: v * 0.62,
            filterType: 'lowpass',
            freq: 1900,
            freqEnd: 80,
            q: 0.9,
            reverb: 0.25
        })
        this.thump(85, 28, 0.5, v * 0.5, 0, 0.3)
        this.noise({
            duration: 0.05,
            gain: v * 0.18,
            filterType: 'highpass',
            freq: 2200
        })
    }

    milestone() {
        if (!this.ready('milestone', 0)) return
        const v = SOUND_VOLUMES.MILESTONE
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]

        notes.forEach((freq, index) => {
            this.tone({
                type: 'triangle',
                freq,
                duration: 0.7,
                gain: v * 0.32,
                attack: 0.006,
                start: index * 0.07,
                pan: (index / (notes.length - 1) - 0.5) * 0.4,
                reverb: 0.4
            })
        })
        this.thump(130.81, 130.81, 0.6, v * 0.3, 0, 0.3)
    }

    gameOver() {
        if (!this.ready('gameOver', 0)) return
        const v = SOUND_VOLUMES.GAME_OVER

        this.tone({
            type: 'triangle',
            freq: 220,
            freqEnd: 55,
            duration: 0.9,
            gain: v * 0.5,
            attack: 0.01,
            reverb: 0.3
        })
        this.tone({
            type: 'sine',
            freq: 110,
            freqEnd: 34,
            duration: 1.0,
            gain: v * 0.32,
            attack: 0.01,
            reverb: 0.35
        })
        this.noise({
            duration: 0.75,
            gain: v * 0.14,
            filterType: 'lowpass',
            freq: 1200,
            freqEnd: 90,
            q: 0.8,
            reverb: 0.2
        })
    }

    pause() {
        if (!this.ready('pause', 80)) return
        const v = SOUND_VOLUMES.PAUSE
        this.tone({ type: 'sine', freq: 440, freqEnd: 660, duration: 0.09, gain: v * 0.7, reverb: 0.15 })
        this.tone({ type: 'sine', freq: 660, freqEnd: 880, duration: 0.08, gain: v * 0.4, start: 0.07, reverb: 0.15 })
    }

    resume() {
        if (!this.ready('resume', 80)) return
        const v = SOUND_VOLUMES.RESUME
        this.tone({ type: 'sine', freq: 660, freqEnd: 440, duration: 0.09, gain: v * 0.7, reverb: 0.15 })
        this.tone({ type: 'sine', freq: 440, freqEnd: 660, duration: 0.08, gain: v * 0.4, start: 0.07, reverb: 0.15 })
    }

    /** 兼容旧调用：直接播放一个音 */
    playTone(freq, type, duration, vol = 0.1) {
        if (!this.ready('tone', 0)) return
        this.tone({ type, freq, duration, gain: vol, reverb: 0.05 })
    }
}
