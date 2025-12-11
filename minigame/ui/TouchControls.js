/**
 * 触摸控制器
 * 处理虚拟按键的触摸事件
 */

import { getDevicePixelRatio } from '../adapters/device'

// 按键配置
const BUTTON_CONFIG = {
    // 左移按钮
    left: { x: 0.05, y: 0.75, width: 0.12, height: 0.1 },
    // 右移按钮
    right: { x: 0.22, y: 0.75, width: 0.12, height: 0.1 },
    // 软降按钮
    down: { x: 0.135, y: 0.87, width: 0.12, height: 0.1 },
    // 硬降按钮
    hardDrop: { x: 0.78, y: 0.87, width: 0.17, height: 0.1 },
    // 顺时针旋转
    rotateCW: { x: 0.83, y: 0.75, width: 0.12, height: 0.1 },
    // 逆时针旋转
    rotateCCW: { x: 0.66, y: 0.75, width: 0.12, height: 0.1 },
    // Hold 按钮
    hold: { x: 0.745, y: 0.63, width: 0.12, height: 0.1 },
    // 暂停按钮
    pause: { x: 0.05, y: 0.02, width: 0.1, height: 0.05 }
}

// 长按配置
const LONG_PRESS_DELAY = 150  // 长按触发延迟 (ms)
const REPEAT_INTERVAL = 50   // 长按重复间隔 (ms)

export class TouchControls {
    constructor(engine, screenWidth, screenHeight) {
        this.engine = engine
        this.screenWidth = screenWidth
        this.screenHeight = screenHeight

        // 计算按钮实际位置
        this.buttons = {}
        Object.keys(BUTTON_CONFIG).forEach(key => {
            const cfg = BUTTON_CONFIG[key]
            this.buttons[key] = {
                x: cfg.x * screenWidth,
                y: cfg.y * screenHeight,
                width: cfg.width * screenWidth,
                height: cfg.height * screenHeight
            }
        })

        // 触摸状态
        this.activeTouches = new Map()  // touchId -> { button, timer }
        this.repeatTimers = new Map()   // button -> intervalId
    }

    init() {
        // 绑定触摸事件
        wx.onTouchStart(this.onTouchStart.bind(this))
        wx.onTouchMove(this.onTouchMove.bind(this))
        wx.onTouchEnd(this.onTouchEnd.bind(this))
        wx.onTouchCancel(this.onTouchEnd.bind(this))
    }

    // 检测触摸点击中了哪个按钮
    hitTest(x, y) {
        for (const [name, btn] of Object.entries(this.buttons)) {
            if (x >= btn.x && x <= btn.x + btn.width &&
                y >= btn.y && y <= btn.y + btn.height) {
                return name
            }
        }
        return null
    }

    onTouchStart(e) {
        e.touches.forEach(touch => {
            const button = this.hitTest(touch.clientX, touch.clientY)
            if (button) {
                this.activeTouches.set(touch.identifier, { button })
                this.handleButtonPress(button)

                // 设置长按定时器（仅对移动和软降按钮）
                if (['left', 'right', 'down'].includes(button)) {
                    const timer = setTimeout(() => {
                        this.startRepeat(button)
                    }, LONG_PRESS_DELAY)
                    this.activeTouches.get(touch.identifier).timer = timer
                }
            }
        })
    }

    onTouchMove(e) {
        e.changedTouches.forEach(touch => {
            const touchData = this.activeTouches.get(touch.identifier)
            if (!touchData) return

            const newButton = this.hitTest(touch.clientX, touch.clientY)

            // 如果移出了原按钮区域
            if (newButton !== touchData.button) {
                this.stopRepeat(touchData.button)
                if (touchData.timer) {
                    clearTimeout(touchData.timer)
                }

                if (newButton) {
                    touchData.button = newButton
                    this.handleButtonPress(newButton)

                    if (['left', 'right', 'down'].includes(newButton)) {
                        touchData.timer = setTimeout(() => {
                            this.startRepeat(newButton)
                        }, LONG_PRESS_DELAY)
                    }
                } else {
                    this.activeTouches.delete(touch.identifier)
                }
            }
        })
    }

    onTouchEnd(e) {
        e.changedTouches.forEach(touch => {
            const touchData = this.activeTouches.get(touch.identifier)
            if (touchData) {
                this.stopRepeat(touchData.button)
                if (touchData.timer) {
                    clearTimeout(touchData.timer)
                }
                this.activeTouches.delete(touch.identifier)
            }
        })
    }

    // 处理按钮按下
    handleButtonPress(button) {
        switch (button) {
            case 'left':
                this.engine.move(-1)
                break
            case 'right':
                this.engine.move(1)
                break
            case 'down':
                this.engine.drop(true)
                break
            case 'hardDrop':
                this.engine.hardDrop()
                break
            case 'rotateCW':
                this.engine.rotate(1)
                break
            case 'rotateCCW':
                this.engine.rotate(-1)
                break
            case 'hold':
                this.engine.hold()
                break
            case 'pause':
                this.engine.pause()
                break
        }
    }

    // 开始长按重复
    startRepeat(button) {
        if (this.repeatTimers.has(button)) return

        const interval = setInterval(() => {
            this.handleButtonPress(button)
        }, REPEAT_INTERVAL)

        this.repeatTimers.set(button, interval)
    }

    // 停止长按重复
    stopRepeat(button) {
        const interval = this.repeatTimers.get(button)
        if (interval) {
            clearInterval(interval)
            this.repeatTimers.delete(button)
        }
    }

    // 获取按钮位置（供 UI 绘制使用）
    getButtonBounds() {
        return this.buttons
    }
}
