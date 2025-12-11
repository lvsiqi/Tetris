/**
 * 触觉反馈管理器 - 微信小游戏适配版
 * 使用 wx.vibrateShort/Long 替代 navigator.vibrate
 */

import { vibrate, vibrateShort, vibrateLong } from '../../adapters/device'

export class HapticManager {
    constructor() {
        this.enabled = true
        this.lastVibration = 0
        this.minInterval = 50 // 最小震动间隔 (ms)
    }

    setEnabled(enabled) {
        this.enabled = enabled
    }

    // 防抖检查
    _canVibrate() {
        if (!this.enabled) return false
        const now = Date.now()
        if (now - this.lastVibration < this.minInterval) return false
        this.lastVibration = now
        return true
    }

    // 轻触反馈
    light() {
        if (!this._canVibrate()) return
        vibrate('light')
    }

    // 中等反馈
    medium() {
        if (!this._canVibrate()) return
        vibrate('medium')
    }

    // 重度反馈
    heavy() {
        if (!this._canVibrate()) return
        vibrate('heavy')
    }

    // 成功反馈
    success() {
        if (!this._canVibrate()) return
        vibrateShort()
    }

    // 警告反馈
    warning() {
        if (!this._canVibrate()) return
        vibrate('medium')
    }

    // 错误反馈
    error() {
        if (!this._canVibrate()) return
        vibrateLong()
    }
}
