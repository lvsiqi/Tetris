import { ACTIONS } from '../config/constants'

export class TouchInput {
    constructor(inputManager) {
        this.inputManager = inputManager
        this.mobileKeyState = {}
        
        // 初始化支持长按的动作状态
        ;[ACTIONS.LEFT, ACTIONS.RIGHT, ACTIONS.SOFT_DROP].forEach(action => {
            this.mobileKeyState[action] = { pressed: false, timer: 0, lastActive: 0 }
        })
    }

    attach() {
        // 移动端事件由 Vue 组件直接调用 startMobileAction/stopMobileAction
        // 这里不需要监听 window 事件
    }

    detach() {
        // 重置所有移动端状态
        Object.keys(this.mobileKeyState).forEach(key => {
            this.mobileKeyState[key].pressed = false
        })
    }

    startMobileAction(actionName) {
        // 只要有交互就尝试震动，提供即时反馈（即使游戏暂停或未开始）
        if (this.inputManager.engine && this.inputManager.engine.haptics) {
            this.inputManager.engine.haptics.light()
        }

        if (!this.inputManager.canInput()) return
        
        // 映射 Vue 传来的 action 名称到内部 ACTIONS
        let action = null
        if (actionName === 'rotate') action = ACTIONS.ROTATE_CW
        else if (Object.values(ACTIONS).includes(actionName)) action = actionName
        else return // 无效动作

        // 立即执行一次
        this.inputManager.executeAction(action)

        // 如果是支持长按的动作，记录状态
        if (this.mobileKeyState[action]) {
            const state = this.mobileKeyState[action]
            state.pressed = true
            const now = performance.now()
            state.timer = now
            state.lastActive = now
        }
    }

    stopMobileAction(actionName) {
        // 映射 Vue 传来的 action 名称到内部 ACTIONS
        let action = null
        if (actionName === 'rotate') action = ACTIONS.ROTATE_CW
        else if (Object.values(ACTIONS).includes(actionName)) action = actionName
        
        if (action && this.mobileKeyState[action]) {
            this.mobileKeyState[action].pressed = false
        } else if (!actionName) {
            // 如果没有传参数（兼容旧代码），重置所有
            Object.keys(this.mobileKeyState).forEach(key => {
                this.mobileKeyState[key].pressed = false
            })
        }
    }

    getState(action) {
        return this.mobileKeyState[action]
    }
}
