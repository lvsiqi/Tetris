import { ACTIONS } from '../config/constants'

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
    'KeyT': ACTIONS.THEME_SWITCH,
    'KeyP': ACTIONS.PAUSE,
    'Enter': ACTIONS.PAUSE,
    'Escape': ACTIONS.PAUSE,
    'KeyU': ACTIONS.TOGGLE_AI,
    'KeyG': ACTIONS.DEBUG_GARBAGE,
    'KeyH': ACTIONS.DEBUG_ATTACK
}

export class KeyboardInput {
    constructor(inputManager) {
        this.inputManager = inputManager
        this.keyState = {}
        
        // 初始化按键状态
        Object.keys(KEY_BINDINGS).forEach(code => {
            this.keyState[code] = { pressed: false, timer: 0, lastActive: 0 }
        })

        this.boundHandleKeyDown = this.handleKeyDown.bind(this)
        this.boundHandleKeyUp = this.handleKeyUp.bind(this)
    }

    attach() {
        window.addEventListener('keydown', this.boundHandleKeyDown)
        window.addEventListener('keyup', this.boundHandleKeyUp)
    }

    detach() {
        window.removeEventListener('keydown', this.boundHandleKeyDown)
        window.removeEventListener('keyup', this.boundHandleKeyUp)
    }

    handleKeyDown(e) {
        // 如果焦点在输入框中，不处理游戏按键，确保能正常输入
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return
        }

        this.inputManager.reportInputType('keyboard')
        const action = KEY_BINDINGS[e.code]
        
        // 阻止游戏按键的默认行为（滚动等）
        if (action && action !== ACTIONS.PAUSE && action !== ACTIONS.THEME_LOCK && action !== ACTIONS.THEME_SWITCH) {
            if (e.cancelable) e.preventDefault()
        }
        
        // 全局快捷键（无需游戏运行即可触发）
        if (action === ACTIONS.PAUSE) {
            this.inputManager.callbacks.onPause?.()
            return
        }
        if (action === ACTIONS.THEME_LOCK || action === ACTIONS.THEME_SWITCH || action === ACTIONS.TOGGLE_AI) {
            this.inputManager.executeAction(action)
            return
        }

        if (!this.inputManager.canInput()) return
        
        // 忽略按住不放产生的重复事件（我们自己处理 DAS）
        if (this.keyState[e.code]?.pressed) return

        // 记录状态
        if (this.keyState[e.code]) {
            this.setKeyPressed(e.code, true)
        }

        // 立即触发一次动作
        if (action) {
            this.inputManager.executeAction(action)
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

    getState(code) {
        return this.keyState[code]
    }
}
