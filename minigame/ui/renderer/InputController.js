import { getControllerConfig } from '../../game/config/uiConfig'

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
            onButtonUp: callbacks.onButtonUp || (() => {}),
            onStyleChange: callbacks.onStyleChange || (() => {}) // 新增样式切换回调
        }

        // 样式状态
        this.styleMode = 'apple' // 'apple' | 'mecha'
        this.uiConfig = null
        this._updateUIConfig()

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
     * 更新 UI 配置
     */
    _updateUIConfig() {
        if (this.layout.controlsCenter) {
            const { x, y, availableWidth } = this.layout.controlsCenter
            
            // 动态计算缩放比例
            // 目标是让控制器适应 availableWidth，同时不超过最大限制
            // 假设标准控制器宽度为 280 (UI_CONFIG.mecha.outerSize)
            // 我们留出一点余量 (0.9)
            const baseSize = 280
            let scale = 1.0
            
            if (availableWidth) {
                scale = (availableWidth * 0.9) / baseSize
            } else {
                // 降级方案
                scale = Math.min(this.layout.screenWidth / 375, 1.0) * 0.6
            }
            
            // 限制最大最小缩放
            scale = Math.max(0.5, Math.min(scale, 1.0))

            this.uiConfig = getControllerConfig(x, y, scale)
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
            
            // 1. 优先检测 Layout 管理的外部按钮 (Hold, HardDrop)
            let action = this.layout.hitTest(clientX, clientY)
            
            // 2. 如果没命中外部按钮，检测内部控制器
            if (!action) {
                action = this._hitTest(clientX, clientY)
            }

            if (action) {
                // 特殊处理：样式切换 (支持长按锁定)
                if (action === 'CENTER_SWITCH') {
                    // 记录开始时间，用于判断长按
                    const touchData = {
                        action: action,
                        timer: null,
                        repeating: false,
                        startX: clientX,
                        startY: clientY,
                        startTime: Date.now(),
                        longPressTimer: setTimeout(() => {
                            this._triggerAction('lockTheme')
                            // 震动反馈
                            if (typeof wx !== 'undefined' && wx.vibrateShort) {
                                wx.vibrateShort({ type: 'heavy' })
                            }
                        }, 800) // 800ms 长按触发锁定
                    }
                    this.activeTouches.set(touch.identifier, touchData)
                    return
                }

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
            
            // 如果是中心按钮，检测是否移出范围，移出则取消长按
            if (touchData.action === 'CENTER_SWITCH') {
                const { cx, cy, scale } = this.uiConfig
                const dx = clientX - cx
                const dy = clientY - cy
                const dist = Math.sqrt(dx*dx + dy*dy)
                if (dist > 45 * scale) {
                    // 移出了，取消长按定时器
                    if (touchData.longPressTimer) {
                        clearTimeout(touchData.longPressTimer)
                        touchData.longPressTimer = null
                    }
                    this.activeTouches.delete(touch.identifier)
                }
                return
            }

            // 1. 优先检测 Layout 管理的外部按钮
            let newAction = this.layout.hitTest(clientX, clientY)
            
            // 2. 如果没命中，检测内部控制器
            if (!newAction) {
                newAction = this._hitTest(clientX, clientY)
            }

            // 如果动作改变了（滑到了另一个按钮）
            if (newAction !== touchData.action) {
                // 停止原按钮的操作
                this._stopRepeat(touch.identifier)
                this.callbacks.onButtonUp(touchData.action)

                if (newAction && newAction !== 'CENTER_SWITCH') { // 不允许滑入中心按钮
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
                    touchData.action = null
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

            // 处理中心按钮点击 (短按切换样式)
            if (touchData.action === 'CENTER_SWITCH') {
                if (touchData.longPressTimer) {
                    clearTimeout(touchData.longPressTimer)
                    // 如果时间短，视为点击
                    if (Date.now() - touchData.startTime < 800) {
                        this._toggleStyle()
                    }
                }
                this.activeTouches.delete(touch.identifier)
                return
            }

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
     * 切换样式模式
     */
    _toggleStyle() {
        this.styleMode = this.styleMode === 'apple' ? 'mecha' : 'apple'
        this.callbacks.onStyleChange(this.styleMode)
        // 触发震动反馈
        if (typeof wx !== 'undefined' && wx.vibrateShort) {
            wx.vibrateShort({ type: 'medium' })
        }
    }

    /**
     * 命中测试
     */
    _hitTest(x, y) {
        // 1. 优先检测 Layout 管理的通用区域 (如游戏区)
        const layoutAction = this.layout.hitTest(x, y)
        if (layoutAction) return layoutAction

        // 2. 检测控制器区域
        if (!this.uiConfig) this._updateUIConfig()
        
        const { cx, cy, scale, apple, mecha } = this.uiConfig
        const dx = x - cx
        const dy = y - cy
        const dist = Math.sqrt(dx*dx + dy*dy)
        const angle = Math.atan2(dy, dx)

        // 中心按钮 (切换模式)
        if (dist < 45 * scale) return 'CENTER_SWITCH'

        if (this.styleMode === 'apple') {
            // == Apple Mode (Ring) ==
            if (dist < apple.innerR || dist > apple.outerR) return null
            
            if (angle > -Math.PI*0.75 && angle <= -Math.PI*0.25) return 'rotate'    // UP
            if (angle > -Math.PI*0.25 && angle <= Math.PI*0.25) return 'moveRight' // RIGHT
            if (angle > Math.PI*0.25 && angle <= Math.PI*0.75) return 'softDrop'   // DOWN
            return 'moveLeft'                                                      // LEFT
        } else {
            // == Mecha Mode (Grid) ==
            const limit = 150 * scale
            if (Math.abs(dx) > limit || Math.abs(dy) > limit) return null

            // 缩放后的阈值
            const crossThresh = 35 * scale
            const armLength = 50 * scale

            // 十字轴
            if (Math.abs(dx) < crossThresh && dy < -armLength) return 'rotate'    // UP
            if (Math.abs(dx) < crossThresh && dy > armLength) return 'softDrop'   // DOWN
            if (Math.abs(dy) < crossThresh && dx < -armLength) return 'moveLeft'  // LEFT
            if (Math.abs(dy) < crossThresh && dx > armLength) return 'moveRight' // RIGHT

            // 角落功能键
            if (dx < -armLength && dy < -armLength) return 'rotateLeft' // Top-Left
            if (dx > armLength && dy < -armLength) return 'rotate'      // Top-Right (顺时针旋转)
            if (dx < -armLength && dy > armLength) return 'prevTheme'   // Bottom-Left (上一个主题)
            if (dx > armLength && dy > armLength) return 'nextTheme'    // Bottom-Right (下一个主题)
        }
        return null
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
