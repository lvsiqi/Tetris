/**
 * 触摸控制器
 * 处理虚拟按键的触摸事件
 * 布局方案：左侧十字方向键，右侧功能键
 */

import { getDevicePixelRatio } from '../adapters/device'

// 按钮布局配置 (使用相对坐标 0.0-1.0)
export const BUTTON_LAYOUT = {
    // === 左侧十字键区域 ===
    // 进一步缩小尺寸至 0.085，位置下移压缩高度
    // 十字中心 y=0.85
    up: { 
        x: 0.20, y: 0.77, width: 0.085, height: 0.085, 
        label: '↻', type: 'rect' 
    },
    down: { 
        x: 0.20, y: 0.93, width: 0.085, height: 0.085, 
        label: '↓', type: 'rect' 
    },
    left: { 
        x: 0.115, y: 0.85, width: 0.085, height: 0.085, 
        label: '←', type: 'rect' 
    },
    right: { 
        x: 0.285, y: 0.85, width: 0.085, height: 0.085, 
        label: '→', type: 'rect' 
    },
    // 十字中心装饰
    center: {
        x: 0.20, y: 0.85, width: 0.085, height: 0.085,
        label: '', type: 'rect', style: 'decoration'
    },

    // === 右侧功能键区域 (纵向排列) ===
    // 尺寸缩小至 0.12
    // Hold (暂存) - 上方
    hold: { 
        x: 0.75, y: 0.76, width: 0.12, height: 0.12, 
        label: 'H', type: 'circle' 
    },

    // 硬降 (Hard Drop) - 下方
    hardDrop: { 
        x: 0.75, y: 0.90, width: 0.12, height: 0.12, 
        label: '⚡', type: 'circle', style: 'primary' 
    },

    // 暂停 (右上角)
    pause: { 
        x: 0.88, y: 0.02, width: 0.08, height: 0.05, 
        label: 'II', type: 'rect' 
    }
}

// 长按配置
const LONG_PRESS_DELAY = 180  // 长按触发延迟 (ms)
const REPEAT_INTERVAL = 50    // 长按重复间隔 (ms)

export class TouchControls {
    constructor(engine, screenWidth, screenHeight) {
        this.engine = engine
        this.screenWidth = screenWidth
        this.screenHeight = screenHeight

        // 计算按钮实际像素位置
        this.buttons = {}
        this.updateLayout(screenWidth, screenHeight)

        // 触摸状态
        this.activeTouches = new Map()  // touchId -> { button, timer }
        this.repeatTimers = new Map()   // button -> intervalId
    }

    updateLayout(width, height) {
        this.screenWidth = width
        this.screenHeight = height
        
        Object.keys(BUTTON_LAYOUT).forEach(key => {
            const cfg = BUTTON_LAYOUT[key]
            this.buttons[key] = {
                x: cfg.x * width,
                y: cfg.y * height,
                width: cfg.width * width,
                height: cfg.height * height,
                type: cfg.type,
                label: cfg.label
            }
        })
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
        // 扩大一点点击判定区域，提升手感
        const HIT_PADDING = 10 

        for (const [name, btn] of Object.entries(this.buttons)) {
            if (x >= btn.x - HIT_PADDING && x <= btn.x + btn.width + HIT_PADDING &&
                y >= btn.y - HIT_PADDING && y <= btn.y + btn.height + HIT_PADDING) {
                return name
            }
        }
        return null
    }

    onTouchStart(e) {
        e.touches.forEach(touch => {
            // 如果该触摸点已经在处理中，跳过
            if (this.activeTouches.has(touch.identifier)) return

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
                // 停止旧按钮的操作
                this.stopRepeat(touchData.button)
                if (touchData.timer) {
                    clearTimeout(touchData.timer)
                }

                // 如果滑到了新按钮，触发新按钮
                if (newButton) {
                    touchData.button = newButton
                    this.handleButtonPress(newButton)

                    if (['left', 'right', 'down'].includes(newButton)) {
                        touchData.timer = setTimeout(() => {
                            this.startRepeat(newButton)
                        }, LONG_PRESS_DELAY)
                    }
                } else {
                    // 滑到了空白区域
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
        if (this.engine.isGameOver) {
            // 游戏结束点击任意位置重新开始（这里简化处理，实际可能需要专门的重开按钮）
            this.engine.start()
            return
        }

        if (this.engine.isPaused && button !== 'pause') {
            this.engine.pause() // 解除暂停
            return
        }

        switch (button) {
            case 'left':
                this.engine.move(-1)
                break
            case 'right':
                this.engine.move(1)
                break
            case 'down':
                this.engine.drop(true) // 软降
                break
            case 'up':
                this.engine.rotate(1) // 上键默认顺时针旋转
                break
            case 'hardDrop':
                this.engine.hardDrop()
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
            // 长按时持续触发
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
            }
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
}
