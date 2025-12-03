import { DAS, ARR } from './constants'

export class InputManager {
    constructor(engine, callbacks = {}) {
        this.engine = engine
        this.callbacks = callbacks
        
        this.keyState = {
            37: { pressed: false, timer: 0, lastActive: 0 }, // Left
            39: { pressed: false, timer: 0, lastActive: 0 }, // Right
            40: { pressed: false, timer: 0, lastActive: 0 }, // Down
            38: { pressed: false, timer: 0, lastActive: 0 }, // Up (Rotate CW)
            88: { pressed: false, timer: 0, lastActive: 0 }, // X (Rotate CW)
            90: { pressed: false, timer: 0, lastActive: 0 }, // Z (Rotate CCW)
            65: { pressed: false, timer: 0, lastActive: 0 }  // A (Rotate 180)
        }
        
        this.inputAnimationFrameId = null
        
        // Mobile touch state
        this.touchInterval = null
        this.touchTimeout = null
        this.mobileRafId = null

        this.boundHandleKeyDown = this.handleKeyDown.bind(this)
        this.boundHandleKeyUp = this.handleKeyUp.bind(this)
        this.boundInputLoop = this.inputLoop.bind(this)
    }

    attach() {
        window.addEventListener('keydown', this.boundHandleKeyDown)
        window.addEventListener('keyup', this.boundHandleKeyUp)
        this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
    }

    detach() {
        window.removeEventListener('keydown', this.boundHandleKeyDown)
        window.removeEventListener('keyup', this.boundHandleKeyUp)
        if (this.inputAnimationFrameId) cancelAnimationFrame(this.inputAnimationFrameId)
        this.stopMobileAction()
    }

    handleKeyDown(e) {
        // Prevent default scrolling/browser actions for game keys
        if ([32, 37, 38, 39, 40, 88, 90, 65].includes(e.keyCode)) {
            e.preventDefault()
        }
        
        if (e.keyCode === 80) { // P
            if (this.callbacks.onPause) {
                this.callbacks.onPause()
            }
            return
        }

        if (!this.engine || this.engine.isPaused || this.engine.isGameOver) return
        
        const code = e.keyCode
        
        // 优化：不依赖 e.repeat，而是检查内部状态
        // 如果按键已经在按下状态，则视为重复按键，直接忽略，防止重置 timer
        if (this.keyState[code] && this.keyState[code].pressed) return

        // 瞬时动作 (硬降、暂存)
        if (code === 32) this.engine.hardDrop()
        else if (code === 67 || code === 16) this.engine.hold() // C or Shift
        
        // 持续动作 (移动、旋转、软降) - 记录状态并立即触发一次
        if (this.keyState[code]) {
            this.keyState[code].pressed = true
            this.keyState[code].timer = performance.now()
            this.keyState[code].lastActive = performance.now()
            
            if (code === 37) this.engine.move(-1)
            else if (code === 39) this.engine.move(1)
            else if (code === 40) this.engine.drop(true)
            else if (code === 38 || code === 88) this.engine.rotate(1)
            else if (code === 90) this.engine.rotate(-1)
            else if (code === 65) this.engine.rotate(2)
        }
    }

    handleKeyUp(e) {
        if (this.keyState[e.keyCode]) {
            this.keyState[e.keyCode].pressed = false
        }
    }

    inputLoop(time) {
        if (!this.engine || this.engine.isPaused || this.engine.isGameOver) {
            this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
            return
        }

        const processKey = (code, action) => {
            const key = this.keyState[code]
            if (key.pressed) {
                const now = performance.now()
                if (now - key.timer > DAS) {
                    if (now - key.lastActive > ARR) {
                        action()
                        key.lastActive = now
                    }
                }
            }
        }

        // 处理左右移动
        if (this.keyState[37].pressed && this.keyState[39].pressed) {
            // 如果同时按下，优先处理最后按下的（简单的 Last Input Priority 近似）
            if (this.keyState[37].timer > this.keyState[39].timer) processKey(37, () => this.engine.move(-1))
            else processKey(39, () => this.engine.move(1))
        } else {
            processKey(37, () => this.engine.move(-1))
            processKey(39, () => this.engine.move(1))
        }

        // 处理软降
        // 优化：保留 DAS (130ms) 以便支持点按微调，但触发长按后忽略 ARR，每帧执行实现高速软降 (约 60Hz)
        if (this.keyState[40].pressed) {
            if (performance.now() - this.keyState[40].timer > DAS) {
                this.engine.drop(true)
            }
        }

        this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
    }

    startMobileAction(action) {
        if (!this.engine || this.engine.isGameOver) return
        this.performAction(action)
        
        // 瞬时动作或旋转动作，不启用自动重复 (DAS/ARR)
        if (action === 'hardDrop' || action === 'hold' || action.includes('rotate')) return
        
        this.stopMobileAction()
        
        // 使用与键盘一致的 DAS/ARR 参数
        this.touchTimeout = setTimeout(() => {
            if (action === 'drop') {
                // 软降：使用 requestAnimationFrame 实现每帧执行 (最快速度，与键盘逻辑一致)
                const loop = () => {
                    this.performAction(action)
                    this.mobileRafId = requestAnimationFrame(loop)
                }
                loop()
            } else {
                // 其他操作 (移动)：保持 ARR 节奏
                this.touchInterval = setInterval(() => {
                    this.performAction(action)
                }, ARR)
            }
        }, DAS) // 130ms
    }

    stopMobileAction() {
        if (this.touchTimeout) {
            clearTimeout(this.touchTimeout)
            this.touchTimeout = null
        }
        if (this.touchInterval) {
            clearInterval(this.touchInterval)
            this.touchInterval = null
        }
        if (this.mobileRafId) {
            cancelAnimationFrame(this.mobileRafId)
            this.mobileRafId = null
        }
    }

    performAction(action) {
        // 增加检查：如果引擎不存在、游戏结束、暂停中、或者当前没有方块（游戏未开始），则不执行操作
        if (!this.engine || this.engine.isGameOver || this.engine.isPaused || !this.engine.currentPiece) return
        
        if (navigator.vibrate) navigator.vibrate(10)
        switch(action) {
            case 'left': this.engine.move(-1); break;
            case 'right': this.engine.move(1); break;
            case 'rotate': this.engine.rotate(1); break;
            case 'rotateCW': this.engine.rotate(1); break;
            case 'rotateCCW': this.engine.rotate(-1); break;
            case 'rotate180': this.engine.rotate(2); break;
            case 'drop': this.engine.drop(true); break;
            case 'hardDrop': this.engine.hardDrop(); break;
            case 'hold': this.engine.hold(); break;
        }
    }
}