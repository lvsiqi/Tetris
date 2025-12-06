import { DAS, ARR } from '../config/config'
import { ACTIONS } from '../config/constants'
import { KeyboardInput } from '../input/KeyboardInput'
import { TouchInput } from '../input/TouchInput'

export class InputManager {
    constructor(engine, callbacks = {}) {
        this.engine = engine
        this.callbacks = callbacks
        
        this.keyboard = new KeyboardInput(this)
        this.touch = new TouchInput(this)

        this.inputAnimationFrameId = null
        this.boundInputLoop = this.inputLoop.bind(this)
    }

    attach() {
        this.keyboard.attach()
        this.touch.attach()
        this.startLoop()
    }

    detach() {
        this.keyboard.detach()
        this.touch.detach()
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
            case ACTIONS.THEME_LOCK: this.callbacks.onThemeLock?.(); break;
            case ACTIONS.THEME_SWITCH: this.callbacks.onThemeSwitch?.(); break;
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

        // 合并左右移动状态 (键盘 + 触摸)
        // 逻辑：只要有一方按下，就视为按下；如果两方都按下，取最新的 timer
        const leftState = this.mergeInputStates(leftKey, mobileLeft)
        const rightState = this.mergeInputStates(rightKey, mobileRight)
        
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
        const downState = this.mergeInputStates(downKey, mobileDown)
        if (downState.pressed) {
            if (performance.now() - downState.timer > DAS) {
                this.engine.drop(true)
            }
        }

        this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
    }

    mergeInputStates(stateA, stateB) {
        if (!stateA.pressed && !stateB.pressed) return { pressed: false }
        if (stateA.pressed && !stateB.pressed) return stateA
        if (!stateA.pressed && stateB.pressed) return stateB
        
        // 两者都按下，返回 timer 较大的那个（较晚按下的），或者合并逻辑
        // 这里我们简单地返回 timer 较大的那个，以便 SOCD 逻辑能正确判断“最后按下”
        return stateA.timer > stateB.timer ? stateA : stateB
    }

    // 代理移动端方法
    startMobileAction(actionName) {
        this.touch.startMobileAction(actionName)
    }

    stopMobileAction(actionName) {
        this.touch.stopMobileAction(actionName)
    }
}