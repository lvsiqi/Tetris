import { SOUND_VOLUMES } from '../config/config.js'
import { AUDIO_MIX } from '../config/audioConfig.js'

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

        // 本地采样包（public/sounds/local/manifest.json）
        this.samples = {}
        this.sampleGains = {}
        this.sampleLoadStarted = false
        this.samplesLoaded = false
        this.onSamplesLoaded = null
        this.sampleVolume = AUDIO_MIX.sampleVolume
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
        this.loadLocalSamples()
    }

    buildGraph() {
        const ctx = this.ctx

        // 动态压缩：叠音时保持干净，不削波
        const compressor = ctx.createDynamicsCompressor()
        compressor.threshold.value = AUDIO_MIX.compressor.threshold
        compressor.knee.value = AUDIO_MIX.compressor.knee
        compressor.ratio.value = AUDIO_MIX.compressor.ratio
        compressor.attack.value = AUDIO_MIX.compressor.attack
        compressor.release.value = AUDIO_MIX.compressor.release

        this.master = ctx.createGain()
        this.master.gain.value = AUDIO_MIX.master * this.volume
        this.master.connect(compressor)
        compressor.connect(ctx.destination)

        // 干声总线
        this.bus = ctx.createGain()
        this.bus.gain.value = AUDIO_MIX.bus
        this.bus.connect(this.master)

        // 短混响：给消行/锁定一点空间感
        const convolver = ctx.createConvolver()
        convolver.buffer = this.createImpulseResponse(0.55, 2.6)
        const wet = ctx.createGain()
        wet.gain.value = 0.11
        const reverbTone = ctx.createBiquadFilter()
        reverbTone.type = 'lowpass'
        reverbTone.frequency.value = 2400
        reverbTone.Q.value = 0.6
        this.reverbIn = ctx.createGain()
        this.reverbIn.gain.value = AUDIO_MIX.bus
        this.reverbIn.connect(reverbTone)
        reverbTone.connect(convolver)
        convolver.connect(wet)
        wet.connect(this.master)

        this.noiseBuffer = this.createNoiseBuffer(1)

        // 切后台时挂起，回来再恢复，避免无意义的音频占用
        if (typeof document !== 'undefined' && !this._visibilityHandler) {
            this._visibilityHandler = () => {
                if (!this.ctx) return
                if (document.hidden) {
                    this.ctx.suspend().catch(() => {})
                } else if (this.enabled) {
                    this.ctx.resume().catch(() => {})
                }
            }
            document.addEventListener('visibilitychange', this._visibilityHandler)
        }
    }

    setEnabled(value) {
        this.enabled = !!value
        if (this.enabled) this.unlock()
    }

    setVolume(value) {
        this.volume = clamp(Number(value) || 0, 0, 1)
        if (this.master) {
            this.master.gain.value = AUDIO_MIX.master * this.volume
        }
    }

    destroy() {
        if (this._visibilityHandler && typeof document !== 'undefined') {
            document.removeEventListener('visibilitychange', this._visibilityHandler)
            this._visibilityHandler = null
        }
        if (this._ownsContext && this.ctx) {
            this.ctx.close().catch(() => {})
            this.ctx = null
        }
    }

    trim(key) {
        return AUDIO_MIX.events[key]?.trim ?? 1
    }

    throttle(key) {
        return AUDIO_MIX.events[key]?.throttle ?? 20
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

    resolveUrl(path) {
        try {
            return new URL(path, document.baseURI || window.location.href).href
        } catch (e) {
            return path
        }
    }

    normalizeBuffer(buffer) {
        let peak = 0
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            const data = buffer.getChannelData(channel)
            for (let i = 0; i < data.length; i++) {
                const value = Math.abs(data[i])
                if (value > peak) peak = value
            }
        }
        if (!peak || peak <= 0.9) return buffer

        const scale = 0.9 / peak
        const normalized = this.ctx.createBuffer(
            buffer.numberOfChannels,
            buffer.length,
            buffer.sampleRate
        )
        for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
            const source = buffer.getChannelData(channel)
            const target = normalized.getChannelData(channel)
            for (let i = 0; i < source.length; i++) {
                target[i] = source[i] * scale
            }
        }
        return normalized
    }

    /**
     * 可选的本地采样包。只读取用户自己放在 public/sounds/local/ 的文件，
     * 仓库不会提交这些音频；缺失时全部回退到合成音。
     */
    loadLocalSamples() {
        if (this.sampleLoadStarted) return
        this.sampleLoadStarted = true
        if (typeof fetch !== 'function' || typeof document === 'undefined') return

        fetch(this.resolveUrl('sounds/local/manifest.json'), { cache: 'no-store' })
            .then((response) => (response.ok ? response.json() : null))
            .then(async (manifest) => {
                if (!manifest || typeof manifest !== 'object') return

                const entries = Object.entries(manifest)
                await Promise.all(
                    entries.map(async ([key, value]) => {
                        const file = typeof value === 'string' ? value : value?.file
                        if (!file) return
                        const gain = typeof value === 'object' ? Number(value.gain) : 1
                        try {
                            const response = await fetch(this.resolveUrl(file))
                            if (!response.ok) return
                            const data = await response.arrayBuffer()
                            const buffer = await this.ctx.decodeAudioData(data)
                            this.samples[key] = this.normalizeBuffer(buffer)
                            this.sampleGains[key] = Number.isFinite(gain) ? gain : 1
                        } catch (e) {
                            // 单个文件损坏/缺失不影响其他音效
                        }
                    })
                )

                this.samplesLoaded = Object.keys(this.samples).length > 0
                this.onSamplesLoaded?.(Object.keys(this.samples))
            })
            .catch(() => {})
    }

    getSample(keys) {
        const list = Array.isArray(keys) ? keys : [keys]
        for (const key of list) {
            if (this.samples[key]) return { key, buffer: this.samples[key] }
        }
        return null
    }

    playSample(keys, volume, options = {}) {
        if (!this.ctx || volume <= 0) return false
        const found = this.getSample(keys)
        if (!found) return false

        const source = this.ctx.createBufferSource()
        source.buffer = found.buffer
        if (options.rate) {
            source.playbackRate.value = clamp(options.rate, 0.75, 1.35)
        }

        const gain = this.ctx.createGain()
        gain.gain.value = volume * (this.sampleGains[found.key] ?? 1)
        source.connect(gain)
        this.connectVoice(gain, options.pan || 0, options.reverb || 0)
        source.start()
        return true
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
        // 后台时不再排新声音，避免恢复瞬间集中爆发
        if (typeof document !== 'undefined' && document.hidden) return false
        this.init()
        if (!this.ctx) return false
        return this.canPlay(key, minInterval === undefined ? this.throttle(key) : minInterval)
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
        if (!this.ready('move')) return
        const v = SOUND_VOLUMES.MOVE * this.trim('move')
        const pan = clamp(direction * 0.16, -0.3, 0.3) + (Math.random() - 0.5) * 0.06
        const pitch = this.jitter(0.03)

        if (this.playSample('move', v * this.sampleVolume, { rate: pitch, pan })) return

        this.tone({
            type: 'triangle',
            freq: 420 * pitch,
            freqEnd: 300,
            duration: 0.022,
            gain: v * 0.65,
            attack: 0.001,
            pan
        })
        this.tone({
            type: 'triangle',
            freq: 1500 * pitch,
            freqEnd: 1100,
            duration: 0.007,
            gain: v * 0.18,
            attack: 0.0005,
            pan
        })
    }

    rotate(direction = 0) {
        if (!this.ready('rotate')) return
        const v = SOUND_VOLUMES.ROTATE * this.trim('rotate')
        const pan = clamp(direction * 0.1, -0.2, 0.2)
        const pitch = this.jitter(0.025)

        if (this.playSample('rotate', v * this.sampleVolume, { rate: pitch, pan })) return

        this.tone({
            type: 'sine',
            freq: 380 * pitch,
            freqEnd: 300,
            duration: 0.04,
            gain: v * 0.7,
            attack: 0.001,
            pan,
            reverb: 0.04
        })
        this.tone({
            type: 'triangle',
            freq: 760 * pitch,
            freqEnd: 620,
            duration: 0.022,
            gain: v * 0.18,
            pan
        })
        this.tone({
            type: 'triangle',
            freq: 1450 * pitch,
            freqEnd: 1000,
            duration: 0.008,
            gain: v * 0.2,
            attack: 0.0005,
            pan
        })
    }

    land() {
        // 触底只留一个很轻的木质轻点，不做低频轰鸣
        if (!this.ready('land')) return
        const v = SOUND_VOLUMES.LAND * this.trim('land')
        if (this.playSample('land', v * this.sampleVolume)) return
        this.tone({
            type: 'sine',
            freq: 170,
            freqEnd: 120,
            duration: 0.028,
            gain: v * 0.28,
            attack: 0.001
        })
        this.tone({
            type: 'triangle',
            freq: 1200,
            freqEnd: 800,
            duration: 0.005,
            gain: v * 0.08,
            attack: 0.0005
        })
    }

    drop(intensity = 0) {
        // 默认锁定：干净的中频 tock，没有 sub 拖尾，也没有明显混响
        if (!this.ready('drop')) return
        const v = SOUND_VOLUMES.DROP * this.trim('drop')
        const pitch = this.jitter(0.01) * (1 - clamp(intensity, 0, 1) * 0.035)
        const punch = 1 + clamp(intensity, 0, 1) * 0.25

        if (this.playSample(['lock', 'drop'], v * this.sampleVolume * punch, { rate: 1 / pitch })) return

        this.tone({
            type: 'triangle',
            freq: 210 * pitch,
            freqEnd: 140,
            duration: 0.045,
            gain: v * 0.38 * punch,
            attack: 0.001
        })
        this.tone({
            type: 'sine',
            freq: 900 * pitch,
            freqEnd: 700,
            duration: 0.012,
            gain: v * 0.08,
            attack: 0.001
        })
        this.tone({
            type: 'triangle',
            freq: 1800 * pitch,
            freqEnd: 1200,
            duration: 0.006,
            gain: v * 0.16 * punch,
            attack: 0.0005
        })
    }

    dropTight() {
        // 备选锁定：更短更亮的中频 click，无 sub、无长混响
        if (!this.ready('dropTight')) return
        const v = SOUND_VOLUMES.DROP * this.trim('dropTight')
        const pitch = this.jitter(0.012)

        if (this.playSample(['lock', 'drop'], v * this.sampleVolume)) return

        this.tone({
            type: 'triangle',
            freq: 280 * pitch,
            freqEnd: 180,
            duration: 0.028,
            gain: v * 0.28,
            attack: 0.001
        })
        this.tone({
            type: 'triangle',
            freq: 2200 * pitch,
            freqEnd: 1500,
            duration: 0.005,
            gain: v * 0.14,
            attack: 0.0005
        })
    }

    hardDrop(distance = 4) {
        // 硬降 whoosh；真正的落点由随后的 drop() 锁定音完成
        if (!this.ready('hardDrop')) return
        const v = SOUND_VOLUMES.DROP * this.trim('hardDrop')
        const strength = clamp(distance / 12, 0.4, 1)

        if (this.playSample(['hardDrop', 'harddrop'], v * this.sampleVolume * strength)) return

        this.noise({
            duration: 0.06,
            gain: v * 0.1 * strength,
            filterType: 'lowpass',
            freq: 700,
            freqEnd: 180,
            q: 0.7
        })
        this.tone({
            type: 'triangle',
            freq: 1400,
            freqEnd: 700,
            duration: 0.009,
            gain: v * 0.12 * strength,
            attack: 0.0005
        })
        this.thump(100, 55, 0.09, v * 0.16 * strength)
    }

    hold() {
        if (!this.ready('hold')) return
        const v = SOUND_VOLUMES.ROTATE * this.trim('hold')
        if (this.playSample('hold', v * this.sampleVolume)) return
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
        this.tone({
            type: 'triangle',
            freq: 1600,
            freqEnd: 1100,
            duration: 0.007,
            gain: v * 0.16,
            attack: 0.0005
        })
    }

    clear(lines, combo = 0, spinType = null, flags = {}) {
        if (!this.ready('clear')) return
        const count = clamp(lines, 1, 4)
        const v = SOUND_VOLUMES.CLEAR * this.trim('clear')
        // 连击越高，和弦整体上扬；第一次消行保持基准音高
        const lift = Math.pow(2, Math.min(Math.max(combo - 1, 0), 6) / 12)

        const chords = {
            1: [659.25, 987.77],
            2: [587.33, 880.0, 1174.66],
            3: [523.25, 783.99, 1046.5, 1318.51],
            4: [523.25, 659.25, 783.99, 1046.5, 1318.51]
        }
        const notes = chords[count] || chords[1]

        if (this.playSample([`clear${count}`, 'clear'], v * this.sampleVolume, { rate: lift })) return

        notes.forEach((freq, index) => {
            this.tone({
                type: index % 2 === 0 ? 'sine' : 'triangle',
                freq: freq * lift,
                duration: count === 4 ? 0.6 : 0.42,
                gain: v * (count === 4 ? 0.32 : 0.3),
                attack: 0.0015,
                start: index * 0.045,
                pan: (index / Math.max(1, notes.length - 1) - 0.5) * 0.35,
                reverb: 0.28
            })
        })

        if (count === 4) {
            this.thump(130.81, 130.81, 0.5, v * 0.35, 0, 0.2)
            this.noise({
                duration: 0.22,
                gain: v * 0.035,
                filterType: 'lowpass',
                freq: 3200,
                freqEnd: 1600,
                q: 0.6,
                reverb: 0.12
            })
        } else if (count >= 2) {
            this.noise({
                duration: 0.12,
                gain: v * 0.03,
                filterType: 'lowpass',
                freq: 2800,
                freqEnd: 1600,
                q: 0.6,
                start: 0.03,
                reverb: 0.1
            })
        }

        // 干净的高频起音：给普通消行一点“脆”的attack，不用噪声
        this.tone({
            type: 'triangle',
            freq: count === 4 ? 2637 : 1975.5,
            freqEnd: count === 4 ? 1975.5 : 1480,
            duration: 0.008,
            gain: v * (count === 4 ? 0.09 : 0.055),
            attack: 0.0005,
            pan: 0.1
        })

        // T-Spin / All-Spin 额外加一层高音闪光，不和普通消行混淆
        if (spinType) {
            this.tone({
                type: 'sine',
                freq: 1568 * lift,
                duration: 0.22,
                gain: v * 0.055,
                start: 0.04,
                reverb: 0.35,
                pan: 0.15
            })
        }

        // B2B：加一层五度，让连续高难度消行更“厚”
        if (flags.b2b) {
            this.tone({
                type: 'triangle',
                freq: (notes[0] * 1.5) * lift,
                duration: 0.5,
                gain: v * 0.1,
                start: 0.02,
                reverb: 0.3
            })
        }

        // Perfect Clear：高音闪光 + 更长的尾音
        if (flags.perfect) {
            this.tone({
                type: 'sine',
                freq: 2093 * lift,
                duration: 0.36,
                gain: v * 0.09,
                start: 0.08,
                reverb: 0.45,
                pan: -0.1
            })
            this.tone({
                type: 'sine',
                freq: 1046.5 * lift,
                duration: 0.55,
                gain: v * 0.08,
                start: 0.02,
                reverb: 0.4
            })
        }
    }

    countdown(step = 3) {
        if (!this.ready('countdown')) return
        const v = SOUND_VOLUMES.COUNTDOWN * this.trim('countdown')
        const pitches = { 3: 520, 2: 620, 1: 740 }
        const freq = pitches[step] || 520
        this.tone({
            type: 'sine',
            freq,
            freqEnd: freq * 1.06,
            duration: 0.07,
            gain: v,
            attack: 0.002,
            reverb: 0.1
        })
    }

    go() {
        if (!this.ready('go')) return
        const v = SOUND_VOLUMES.GO * this.trim('go')
        this.tone({ type: 'sine', freq: 880, duration: 0.1, gain: v * 0.6, reverb: 0.15 })
        this.tone({ type: 'sine', freq: 1320, duration: 0.14, gain: v * 0.45, start: 0.05, reverb: 0.2 })
    }

    levelUp() {
        if (!this.ready('levelUp')) return
        const v = SOUND_VOLUMES.LEVEL_UP * this.trim('levelUp')
        const notes = [523.25, 659.25, 783.99]
        notes.forEach((freq, index) => {
            this.tone({
                type: 'triangle',
                freq,
                duration: 0.3,
                gain: v * 0.3,
                start: 0.06 + index * 0.06,
                reverb: 0.25
            })
        })
    }

    victory() {
        if (!this.ready('victory')) return
        const v = SOUND_VOLUMES.VICTORY * this.trim('victory')
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]
        notes.forEach((freq, index) => {
            this.tone({
                type: 'triangle',
                freq,
                duration: 0.8,
                gain: v * 0.3,
                start: index * 0.09,
                pan: (index / (notes.length - 1) - 0.5) * 0.45,
                reverb: 0.4
            })
        })
        this.thump(130.81, 130.81, 0.7, v * 0.3, 0, 0.3)
    }

    receive(amount = 1) {
        if (!this.ready('receive')) return
        const receiveTrim = this.trim('receive')
        const impact = clamp(Number(amount) || 1, 1, 8)
        const strength = 1 + ((impact - 1) / 7) * 0.35
        const low = SOUND_VOLUMES.RECEIVE_LOW * receiveTrim * strength
        const high = SOUND_VOLUMES.RECEIVE_HIGH * receiveTrim

        if (this.playSample('receive', low * this.sampleVolume)) return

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
        // 大额攻击追加一次更低的警报脉冲
        if (impact >= 6) {
            this.tone({
                type: 'sawtooth',
                freq: 140,
                freqEnd: 90,
                duration: 0.14,
                gain: low * 0.28,
                start: 0.12,
                filterType: 'lowpass',
                filterFreq: 600
            })
        }
    }

    explode() {
        if (!this.ready('explode')) return
        const v = SOUND_VOLUMES.EXPLODE * this.trim('explode')

        if (this.playSample('explode', v * this.sampleVolume)) return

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
            duration: 0.06,
            gain: v * 0.08,
            filterType: 'lowpass',
            freq: 900,
            freqEnd: 220,
            q: 0.6
        })
    }

    milestone() {
        if (!this.ready('milestone')) return
        const v = SOUND_VOLUMES.MILESTONE * this.trim('milestone')
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51]

        if (this.playSample('milestone', v * this.sampleVolume)) return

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
        if (!this.ready('gameOver')) return
        const v = SOUND_VOLUMES.GAME_OVER * this.trim('gameOver')

        if (this.playSample('gameOver', v * this.sampleVolume)) return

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
        if (!this.ready('pause')) return
        const v = SOUND_VOLUMES.PAUSE * this.trim('pause')
        if (this.playSample('pause', v * this.sampleVolume)) return
        this.tone({ type: 'sine', freq: 440, freqEnd: 660, duration: 0.09, gain: v * 0.7, reverb: 0.15 })
        this.tone({ type: 'sine', freq: 660, freqEnd: 880, duration: 0.08, gain: v * 0.4, start: 0.07, reverb: 0.15 })
    }

    resume() {
        if (!this.ready('resume')) return
        const v = SOUND_VOLUMES.RESUME * this.trim('resume')
        if (this.playSample('resume', v * this.sampleVolume)) return
        this.tone({ type: 'sine', freq: 660, freqEnd: 440, duration: 0.09, gain: v * 0.7, reverb: 0.15 })
        this.tone({ type: 'sine', freq: 440, freqEnd: 660, duration: 0.08, gain: v * 0.4, start: 0.07, reverb: 0.15 })
    }

    /** 兼容旧调用：直接播放一个音 */
    playTone(freq, type, duration, vol = 0.1) {
        if (!this.ready('tone')) return
        this.tone({ type, freq, duration, gain: vol, reverb: 0.05 })
    }
}
