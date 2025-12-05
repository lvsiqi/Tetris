import { DAS, ARR } from '../config/config'

// 定义动作常量，避免魔法字符串
const ACTIONS = {
    LEFT: 'left',
    RIGHT: 'right',
    SOFT_DROP: 'drop',
    HARD_DROP: 'hardDrop',
    ROTATE_CW: 'rotateCW',
    ROTATE_CCW: 'rotateCCW',
    ROTATE_180: 'rotate180',
    HOLD: 'hold',
    PAUSE: 'pause',
    THEME_LOCK: 'themeLock'
}

// 按键映射配置
const KEY_BINDINGS = {
    'ArrowLeft': ACTIONS.LEFT,
    'ArrowRight': ACTIONS.RIGHT,
    'ArrowDown': ACTIONS.SOFT_DROP,
    'ArrowUp': ACTIONS.ROTATE_CW,
    'KeyX': ACTIONS.ROTATE_CW,
    'KeyZ': ACTIONS.ROTATE_CCW,
    'KeyA': ACTIONS.ROTATE_180,
    'Space': ACTIONS.HARD_DROP,
    'KeyC': ACTIONS.HOLD,
    'ShiftLeft': ACTIONS.HOLD,
    'ShiftRight': ACTIONS.HOLD,
    'KeyL': ACTIONS.THEME_LOCK,
    'KeyP': ACTIONS.PAUSE
}

export class InputManager {
    constructor(engine, callbacks = {}) {
        this.engine = engine
        this.callbacks = callbacks
        
        // 初始化按键状态
        this.keyState = {}
        Object.keys(KEY_BINDINGS).forEach(code => {
            this.keyState[code] = { pressed: false, timer: 0, lastActive: 0 }
        })
        
        // 移动端当前激活的动作（映射后的 ACTION 值）
        this.activeMobileAction = null
        // 移动端动作的计时器状态（模拟 keyState）
        this.mobileActionState = { timer: 0, lastActive: 0 }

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
        const action = KEY_BINDINGS[e.code]
        
        // 阻止游戏按键的默认行为（滚动等）
        if (action && action !== ACTIONS.PAUSE && action !== ACTIONS.THEME_LOCK) {
            if (e.cancelable) e.preventDefault()
        }
        
        if (action === ACTIONS.PAUSE) {
            this.callbacks.onPause?.()
            return
        }

        if (!this.engine || this.engine.isPaused || this.engine.isGameOver) return
        
        // 忽略按住不放产生的重复事件（我们自己处理 DAS）
        if (this.keyState[e.code]?.pressed) return

        // 记录状态
        if (this.keyState[e.code]) {
            this.setKeyPressed(e.code, true)
        }

        // 立即触发一次动作
        if (action) {
            this.executeAction(action)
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
                const now = performance.now()
                this.keyState[code].timer = now
                this.keyState[code].lastActive = now
            }
        }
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
            case ACTIONS.THEME_LOCK: this.engine.toggleThemeLock(); break;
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
        if (!this.engine || this.engine.isPaused || this.engine.isGameOver) {
            this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
            return
        }

        // 1. 处理键盘输入
        // 查找当前按下的方向键
        // 注意：这里为了性能和逻辑简单，优先处理 ArrowLeft/Right/Down
        // 如果需要支持自定义按键的 DAS，需要遍历 KEY_BINDINGS 找到对应动作的按键状态
        
        const leftKey = this.keyState['ArrowLeft']
        const rightKey = this.keyState['ArrowRight']
        const downKey = this.keyState['ArrowDown']

        // 处理左右移动 (SOCD: Simultaneous Opposing Cardinal Directions)
        if (leftKey.pressed && rightKey.pressed) {
            // 后按下的优先
            if (leftKey.timer > rightKey.timer) {
                this.processAutoRepeat(leftKey, ACTIONS.LEFT)
            } else {
                this.processAutoRepeat(rightKey, ACTIONS.RIGHT)
            }
        } else {
            this.processAutoRepeat(leftKey, ACTIONS.LEFT)
            this.processAutoRepeat(rightKey, ACTIONS.RIGHT)
        }

        // 处理软降 (软降通常只有 DAS，或者非常快的 ARR)
        // 原逻辑是 DAS 后每帧执行，这里保持一致
        if (downKey.pressed) {
            if (performance.now() - downKey.timer > DAS) {
                this.engine.drop(true)
            }
        }

        // 2. 处理移动端持续按压 (模拟 DAS)
        if (this.activeMobileAction) {
            // 移动端目前只支持 左右移动 和 软降 的长按重复
            if ([ACTIONS.LEFT, ACTIONS.RIGHT, ACTIONS.SOFT_DROP].includes(this.activeMobileAction)) {
                // 复用 processAutoRepeat 逻辑，构造一个临时 state 对象
                // 注意：这里直接修改 this.mobileActionState
                const now = performance.now()
                if (now - this.mobileActionState.timer > DAS) {
                    // 软降特殊处理：DAS 后每帧执行
                    if (this.activeMobileAction === ACTIONS.SOFT_DROP) {
                        this.executeAction(this.activeMobileAction)
                    } else if (now - this.mobileActionState.lastActive > ARR) {
                        this.executeAction(this.activeMobileAction)
                        this.mobileActionState.lastActive = now
                    }
                }
            }
        }

        this.inputAnimationFrameId = requestAnimationFrame(this.boundInputLoop)
    }

    startMobileAction(actionName) {
        // 只要有交互就尝试震动，提供即时反馈（即使游戏暂停或未开始）
        if (this.engine && this.engine.haptics) this.engine.haptics.light()

        if (!this.engine || this.engine.isGameOver || this.engine.isPaused || !this.engine.currentPiece) return
        
        // 映射 Vue 传来的 action 名称到内部 ACTIONS
        let action = null
        if (actionName === 'rotate') action = ACTIONS.ROTATE_CW
        else if (Object.values(ACTIONS).includes(actionName)) action = actionName
        else return // 无效动作

        // 停止之前的动作
        this.stopMobileAction()
        
        // 立即执行一次
        this.executeAction(action)

        // 如果是支持长按的动作，记录状态
        if ([ACTIONS.LEFT, ACTIONS.RIGHT, ACTIONS.SOFT_DROP].includes(action)) {
            this.activeMobileAction = action
            const now = performance.now()
            this.mobileActionState.timer = now
            this.mobileActionState.lastActive = now
        }
    }

    stopMobileAction() {
        this.activeMobileAction = null
    }
}