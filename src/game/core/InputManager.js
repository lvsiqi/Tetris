import { DAS, ARR } from '../config/config'
import { ACTIONS } from '../config/constants'
import { KeyboardInput } from '../input/KeyboardInput'
import { TouchInput } from '../input/TouchInput'
import { GamepadInput } from '../input/GamepadInput'

export class InputManager {
    constructor(engine, callbacks = {}) {
        this.engine = engine
        this.callbacks = callbacks
        this.lastInputType = 'keyboard'
        
        this.keyboard = new KeyboardInput(this)
        this.touch = new TouchInput(this)
        this.gamepad = new GamepadInput(this)

        this.inputAnimationFrameId = null
        this.boundInputLoop = this.inputLoop.bind(this)
    }

    reportInputType(type) {
        if (this.lastInputType !== type) {
            this.lastInputType = type
            this.callbacks.onInputTypeChange?.(type)
        }
    }

    attach() {
        this.keyboard.attach()
        this.touch.attach()
        this.gamepad.attach()
        this.startLoop()
    }

    detach() {
        this.keyboard.detach()
        this.touch.detach()
        this.gamepad.detach()
        this.stopLoop()
    }

    startLoop() {
        if (!this.inputAnimationFrameId) {
            this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
        }
    }

    stopLoop() {
        if (this.inputAnimationFrameId) {
            cancelAnimationFrame(this.inputAnimationFrameId)
            this.inputAnimationFrameId = null
        }
    }

    // 供子模块调用
    canInput() {
        return this.engine && !this.engine.isPaused && !this.engine.isGameOver
    }

    // 统一执行动作逻辑
    executeAction(action) {
        switch(action) {
            case ACTIONS.LEFT: this.engine.move(-1); break;
            case ACTIONS.RIGHT: this.engine.move(1); break;
            case ACTIONS.SOFT_DROP: this.engine.drop(true); break;
            case ACTIONS.ROTATE_CW: this.engine.rotate(1); break;
            case ACTIONS.ROTATE_CCW: this.engine.rotate(-1); break;
            case ACTIONS.ROTATE_180: this.engine.rotate(2); break;
            case ACTIONS.HARD_DROP: this.engine.hardDrop(); break;
            case ACTIONS.HOLD: this.engine.hold(); break;
            case ACTIONS.PAUSE: this.callbacks.onPause?.(); break;
            case ACTIONS.THEME_LOCK: this.callbacks.onThemeLock?.(); break;
            case ACTIONS.THEME_SWITCH: this.callbacks.onThemeSwitch?.(); break;
            case ACTIONS.TOGGLE_AI: this.callbacks.onToggleAI?.(); break;
            case ACTIONS.DEBUG_GARBAGE: this.callbacks.onDebugGarbage?.(); break;
            case ACTIONS.DEBUG_ATTACK: this.callbacks.onDebugAttack?.(); break;
        }
    }

    // 处理 DAS (Delayed Auto Shift) 和 ARR (Auto Repeat Rate)
    processAutoRepeat(state, action) {
        if (!state.pressed) return

        const now = performance.now()
        if (now - state.timer > DAS) {
            if (now - state.lastActive > ARR) {
                this.executeAction(action)
                state.lastActive = now
            }
        }
    }

    inputLoop(time) {
        // Update Gamepad State first
        this.gamepad.update()

        if (!this.canInput()) {
            this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
            return
        }

        // 1. 处理键盘输入
        const leftKey = this.keyboard.getState('ArrowLeft')
        const rightKey = this.keyboard.getState('ArrowRight')
        const downKey = this.keyboard.getState('ArrowDown')

        // 2. 处理移动端输入
        const mobileLeft = this.touch.getState(ACTIONS.LEFT)
        const mobileRight = this.touch.getState(ACTIONS.RIGHT)
        const mobileDown = this.touch.getState(ACTIONS.SOFT_DROP)

        // 3. 处理手柄输入
        const gamepadLeft = this.gamepad.getState(ACTIONS.LEFT)
        const gamepadRight = this.gamepad.getState(ACTIONS.RIGHT)
        const gamepadDown = this.gamepad.getState(ACTIONS.SOFT_DROP)

        // 合并左右移动状态 (键盘 + 触摸 + 手柄)
        const leftState = this.mergeInputStates(leftKey, mobileLeft, gamepadLeft)
        const rightState = this.mergeInputStates(rightKey, mobileRight, gamepadRight)
        
        // 处理左右移动 (SOCD)
        if (leftState.pressed && rightState.pressed) {
            // 后按下的优先
            if (leftState.timer > rightState.timer) {
                this.processAutoRepeat(leftState, ACTIONS.LEFT)
            } else {
                this.processAutoRepeat(rightState, ACTIONS.RIGHT)
            }
        } else {
            this.processAutoRepeat(leftState, ACTIONS.LEFT)
            this.processAutoRepeat(rightState, ACTIONS.RIGHT)
        }

        // 处理软降
        const downState = this.mergeInputStates(downKey, mobileDown, gamepadDown)
        if (downState.pressed) {
            // 设置引擎软降状态（用于现代重力系统）
            if (!this.engine.isSoftDropping) {
                this.engine.isSoftDropping = true
            }
            // 传统兼容：DAS 后仍然触发 drop
            if (performance.now() - downState.timer > DAS) {
                this.engine.drop(true)
            }
        } else {
            // 松开软降键时重置状态
            if (this.engine.isSoftDropping) {
                this.engine.isSoftDropping = false
            }
        }

        this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
    }

    mergeInputStates(...states) {
        // Filter out unpressed states
        const pressedStates = states.filter(s => s && s.pressed)
        
        if (pressedStates.length === 0) return { pressed: false }
        
        // Return the one with the largest timer (latest press)
        return pressedStates.reduce((latest, current) => {
            return current.timer > latest.timer ? current : latest
        })
    }

    // 代理移动端方法
    startMobileAction(actionName) {
        this.touch.startMobileAction(actionName)
    }

    stopMobileAction(actionName) {
        this.touch.stopMobileAction(actionName)
    }
}