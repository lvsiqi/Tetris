import { DAS, ARR } from './constants'

export class InputManager {
    constructor(engine, callbacks = {}) {
        this.engine = engine
        this.callbacks = callbacks
        
        // 使用 e.code 作为键
        this.keyState = {
            'ArrowLeft': { pressed: false, timer: 0, lastActive: 0 },
            'ArrowRight': { pressed: false, timer: 0, lastActive: 0 },
            'ArrowDown': { pressed: false, timer: 0, lastActive: 0 },
            'ArrowUp': { pressed: false, timer: 0, lastActive: 0 }, // Rotate CW
            'KeyX': { pressed: false, timer: 0, lastActive: 0 },    // Rotate CW
            'KeyZ': { pressed: false, timer: 0, lastActive: 0 },    // Rotate CCW
            'KeyA': { pressed: false, timer: 0, lastActive: 0 }     // Rotate 180
        }
        
        // 记录当前移动端模拟的按键，用于 stopMobileAction
        this.activeMobileKey = null

        this.inputAnimationFrameId = null
        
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
        const code = e.code
        
        // Prevent default scrolling/browser actions for game keys
        if (['Space', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'KeyX', 'KeyZ', 'KeyA'].includes(code)) {
            e.preventDefault()
        }
        
        if (code === 'KeyP') {
            if (this.callbacks.onPause) {
                this.callbacks.onPause()
            }
            return
        }

        if (!this.engine || this.engine.isPaused || this.engine.isGameOver) return
        
        // 优化：不依赖 e.repeat，而是检查内部状态
        if (this.keyState[code] && this.keyState[code].pressed) return

        // 瞬时动作 (硬降、暂存、特效锁定)
        if (code === 'Space') this.engine.hardDrop()
        else if (code === 'KeyC' || code === 'ShiftLeft' || code === 'ShiftRight') this.engine.hold()
        else if (code === 'KeyL') this.engine.toggleThemeLock()
        
        // 持续动作 (移动、旋转、软降) - 记录状态并立即触发一次
        if (this.keyState[code]) {
            this.setKeyPressed(code, true)
            
            if (code === 'ArrowLeft') this.engine.move(-1)
            else if (code === 'ArrowRight') this.engine.move(1)
            else if (code === 'ArrowDown') this.engine.drop(true)
            else if (code === 'ArrowUp' || code === 'KeyX') this.engine.rotate(1)
            else if (code === 'KeyZ') this.engine.rotate(-1)
            else if (code === 'KeyA') this.engine.rotate(2)
        }
    }

    handleKeyUp(e) {
        if (this.keyState[e.code]) {
            this.setKeyPressed(e.code, false)
        }
    }
    
    setKeyPressed(code, pressed) {
        if (this.keyState[code]) {
            this.keyState[code].pressed = pressed
            if (pressed) {
                this.keyState[code].timer = performance.now()
                this.keyState[code].lastActive = performance.now()
            }
        }
    }

    processKey(code, action) {
        const key = this.keyState[code]
        if (key && key.pressed) {
            const now = performance.now()
            if (now - key.timer > DAS) {
                if (now - key.lastActive > ARR) {
                    action()
                    key.lastActive = now
                }
            }
        }
    }

    inputLoop(time) {
        if (!this.engine || this.engine.isPaused || this.engine.isGameOver) {
            this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
            return
        }

        // 处理左右移动
        if (this.keyState['ArrowLeft'].pressed && this.keyState['ArrowRight'].pressed) {
            // 如果同时按下，优先处理最后按下的
            if (this.keyState['ArrowLeft'].timer > this.keyState['ArrowRight'].timer) 
                this.processKey('ArrowLeft', () => this.engine.move(-1))
            else 
                this.processKey('ArrowRight', () => this.engine.move(1))
        } else {
            this.processKey('ArrowLeft', () => this.engine.move(-1))
            this.processKey('ArrowRight', () => this.engine.move(1))
        }

        // 处理软降
        if (this.keyState['ArrowDown'].pressed) {
            if (performance.now() - this.keyState['ArrowDown'].timer > DAS) {
                this.engine.drop(true)
            }
        }

        this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
    }

    startMobileAction(action) {
        if (!this.engine || this.engine.isGameOver || this.engine.isPaused || !this.engine.currentPiece) return
        
        if (navigator.vibrate) navigator.vibrate(10)
        
        // 映射 action 到 key code
        let code = null
        switch(action) {
            case 'left': code = 'ArrowLeft'; break;
            case 'right': code = 'ArrowRight'; break;
            case 'rotate': 
            case 'rotateCW': code = 'ArrowUp'; break;
            case 'rotateCCW': code = 'KeyZ'; break;
            case 'rotate180': code = 'KeyA'; break;
            case 'drop': code = 'ArrowDown'; break;
            case 'hardDrop': this.engine.hardDrop(); return; // 瞬时动作直接执行
            case 'hold': this.engine.hold(); return; // 瞬时动作直接执行
        }

        if (code) {
            // 停止之前的动作（如果有）
            this.stopMobileAction()
            
            this.activeMobileKey = code
            
            // 模拟按下：立即执行一次 + 设置状态供 inputLoop 处理 DAS/ARR
            this.setKeyPressed(code, true)
            
            // 立即执行一次逻辑
            if (code === 'ArrowLeft') this.engine.move(-1)
            else if (code === 'ArrowRight') this.engine.move(1)
            else if (code === 'ArrowDown') this.engine.drop(true)
            else if (code === 'ArrowUp') this.engine.rotate(1)
            else if (code === 'KeyZ') this.engine.rotate(-1)
            else if (code === 'KeyA') this.engine.rotate(2)
        }
    }

    stopMobileAction() {
        if (this.activeMobileKey) {
            this.setKeyPressed(this.activeMobileKey, false)
            this.activeMobileKey = null
        }
    }
}