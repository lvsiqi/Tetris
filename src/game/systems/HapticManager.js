import { DEFAULT_HAPTICS_ENABLED } from '../config/config'

export class HapticManager {
    constructor() {
        this.enabled = DEFAULT_HAPTICS_ENABLED
        // 检测是否支持震动 API
        this.isSupported = typeof window !== 'undefined' && !!window.navigator.vibrate
        
        if (!this.isSupported) {
            console.log('Haptic feedback is NOT supported on this device/browser.')
        } else {
            console.log('Haptic feedback is supported.')
        }
    }

    vibrate(pattern) {
        if (this.enabled && this.isSupported) {
            try {
                window.navigator.vibrate(pattern)
            } catch (e) {
                // 忽略某些浏览器可能的错误
                console.warn('Haptic feedback failed:', e)
            }
        }
    }

    // 轻微震动：用于移动、旋转、UI按钮点击
    light() {
        this.vibrate(10)
    }

    // 中等震动：用于软降触底、锁定
    medium() {
        this.vibrate(30)
    }

    // 强震动：用于硬降、消除
    heavy() {
        this.vibrate(50)
    }

    // 连击/特殊事件震动
    combo() {
        this.vibrate([30, 30, 30])
    }

    // 游戏结束震动
    gameOver() {
        this.vibrate([100, 50, 100, 50, 200])
    }

    toggle(enabled) {
        this.enabled = enabled
    }
}
