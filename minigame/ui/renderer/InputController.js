/**
 * InputController - 触摸输入控制器
 *
 * 职责：
 * 1. 统一处理所有触摸事件
 * 2. 通过坐标判定点击的按钮
 * 3. 支持长按连续触发
 * 4. 提供视觉反馈回调
 *
 * 使用方式：
 * const input = new InputController(layoutManager, callbacks)
 * input.init()
 */

export class InputController {
    constructor(layout, callbacks = {}) {
        this.layout = layout

        // 回调函数
        this.callbacks = {
            onAction: callbacks.onAction || ((action) => console.log(`Action: ${action}`)),
            onButtonDown: callbacks.onButtonDown || (() => {}),
            onButtonUp: callbacks.onButtonUp || (() => {})
        }

        // 长按配置
        this.config = {
            longPressDelay: 180,    // 长按触发延迟 (ms)
            repeatInterval: 50,     // 长按重复间隔 (ms)
            repeatableActions: ['moveLeft', 'moveRight', 'softDrop']  // 支持长按的动作
        }

        // 触摸状态追踪
        this.activeTouches = new Map()  // touchId -> { action, timer, repeating }

        // 是否已初始化
        this.initialized = false

        // 输入是否启用
        this.enabled = true
    }

    /**
     * 初始化触摸事件监听
     */
    init() {
        if (this.initialized) return

        wx.onTouchStart(this._onTouchStart.bind(this))
        wx.onTouchMove(this._onTouchMove.bind(this))
        wx.onTouchEnd(this._onTouchEnd.bind(this))
        wx.onTouchCancel(this._onTouchEnd.bind(this))

        this.initialized = true
        console.log('[InputController] Initialized')
    }

    /**
     * 启用/禁用输入
     */
    setEnabled(enabled) {
        this.enabled = enabled

        // 禁用时清除所有活动触摸
        if (!enabled) {
            this._clearAllTouches()
        }
    }

    /**
     * 触摸开始事件处理
     */
    _onTouchStart(e) {
        if (!this.enabled) return

        e.touches.forEach(touch => {
            // 如果这个触摸点已经在追踪中，跳过
            if (this.activeTouches.has(touch.identifier)) return

            const { clientX, clientY } = touch
            const action = this.layout.hitTest(clientX, clientY)

            if (action) {
                console.log(`[InputController] Touch Start: ${action}`)

                // 记录触摸状态
                const touchData = {
                    action: action,
                    timer: null,
                    repeating: false,
                    startX: clientX,
                    startY: clientY
                }
                this.activeTouches.set(touch.identifier, touchData)

                // 触发按钮按下回调（视觉反馈）
                this.callbacks.onButtonDown(action)

                // 立即触发一次动作
                this._triggerAction(action)

                // 如果是可重复的动作，设置长按定时器
                if (this.config.repeatableActions.includes(action)) {
                    touchData.timer = setTimeout(() => {
                        this._startRepeat(touch.identifier)
                    }, this.config.longPressDelay)
                }
            }
        })
    }

    /**
     * 触摸移动事件处理
     */
    _onTouchMove(e) {
        if (!this.enabled) return

        e.changedTouches.forEach(touch => {
            const touchData = this.activeTouches.get(touch.identifier)
            if (!touchData) return

            const { clientX, clientY } = touch
            const newAction = this.layout.hitTest(clientX, clientY)

            // 如果移出了原按钮区域
            if (newAction !== touchData.action) {
                // 停止原按钮的操作
                this._stopRepeat(touch.identifier)
                this.callbacks.onButtonUp(touchData.action)

                if (newAction) {
                    // 滑动到了新按钮
                    touchData.action = newAction
                    this.callbacks.onButtonDown(newAction)
                    this._triggerAction(newAction)

                    // 如果新按钮支持长按
                    if (this.config.repeatableActions.includes(newAction)) {
                        touchData.timer = setTimeout(() => {
                            this._startRepeat(touch.identifier)
                        }, this.config.longPressDelay)
                    }
                } else {
                    // 滑出到空白区域
                    this.activeTouches.delete(touch.identifier)
                }
            }
        })
    }

    /**
     * 触摸结束/取消事件处理
     */
    _onTouchEnd(e) {
        e.changedTouches.forEach(touch => {
            const touchData = this.activeTouches.get(touch.identifier)
            if (!touchData) return

            // 停止长按重复
            this._stopRepeat(touch.identifier)

            // 触发按钮释放回调
            this.callbacks.onButtonUp(touchData.action)

            // 移除触摸追踪
            this.activeTouches.delete(touch.identifier)

            console.log(`[InputController] Touch End: ${touchData.action}`)
        })
    }

    /**
     * 开始长按重复
     */
    _startRepeat(touchId) {
        const touchData = this.activeTouches.get(touchId)
        if (!touchData || touchData.repeating) return

        touchData.repeating = true

        const repeat = () => {
            const data = this.activeTouches.get(touchId)
            if (!data || !data.repeating) return

            this._triggerAction(data.action)
            data.timer = setTimeout(repeat, this.config.repeatInterval)
        }

        repeat()
    }

    /**
     * 停止长按重复
     */
    _stopRepeat(touchId) {
        const touchData = this.activeTouches.get(touchId)
        if (!touchData) return

        if (touchData.timer) {
            clearTimeout(touchData.timer)
            touchData.timer = null
        }
        touchData.repeating = false
    }

    /**
     * 清除所有活动触摸
     */
    _clearAllTouches() {
        this.activeTouches.forEach((touchData, touchId) => {
            this._stopRepeat(touchId)
            this.callbacks.onButtonUp(touchData.action)
        })
        this.activeTouches.clear()
    }

    /**
     * 触发动作
     */
    _triggerAction(action) {
        this.callbacks.onAction(action)
    }

    /**
     * 销毁控制器
     */
    destroy() {
        this._clearAllTouches()
        // 注意：微信小游戏没有 offTouchStart 等方法
        // 所以我们只能通过 enabled 标志来禁用
        this.enabled = false
        this.initialized = false
    }
}
