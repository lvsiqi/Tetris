/**
 * 设备 API 适配层
 * 适配 requestAnimationFrame、震动、屏幕信息等
 */

// 缓存系统信息，避免重复调用
let _systemInfo = null

/**
 * 获取系统信息（带缓存）
 */
export function getSystemInfo() {
    if (!_systemInfo) {
        _systemInfo = wx.getSystemInfoSync()
    }
    return _systemInfo
}

/**
 * 获取设备像素比
 */
export function getDevicePixelRatio() {
    return getSystemInfo().pixelRatio || 1
}

/**
 * 获取屏幕宽度
 */
export function getScreenWidth() {
    return getSystemInfo().screenWidth
}

/**
 * 获取屏幕高度
 */
export function getScreenHeight() {
    return getSystemInfo().screenHeight
}

/**
 * 获取窗口宽度
 */
export function getWindowWidth() {
    return getSystemInfo().windowWidth
}

/**
 * 获取窗口高度
 */
export function getWindowHeight() {
    return getSystemInfo().windowHeight
}

/**
 * requestAnimationFrame 适配
 * 微信小游戏中 requestAnimationFrame 是全局函数
 */
export function requestAnimationFrame(callback) {
    // 优先使用全局的 requestAnimationFrame
    if (typeof globalThis.requestAnimationFrame === 'function') {
        return globalThis.requestAnimationFrame(callback)
    }
    // 回退到 setTimeout
    return setTimeout(callback, 16)
}

/**
 * cancelAnimationFrame 适配
 */
export function cancelAnimationFrame(id) {
    if (typeof globalThis.cancelAnimationFrame === 'function') {
        return globalThis.cancelAnimationFrame(id)
    }
    return clearTimeout(id)
}

/**
 * requestIdleCallback 适配（微信小游戏不支持，使用 setTimeout 模拟）
 */
export function requestIdleCallback(callback, options = {}) {
    const timeout = options.timeout || 1
    return setTimeout(callback, timeout)
}

/**
 * 震动反馈 - 短震动
 */
export function vibrateShort() {
    try {
        wx.vibrateShort({ type: 'medium' })
    } catch (e) {
        // 忽略不支持震动的设备
    }
}

/**
 * 震动反馈 - 长震动
 */
export function vibrateLong() {
    try {
        wx.vibrateLong()
    } catch (e) {
        // 忽略不支持震动的设备
    }
}

/**
 * 震动反馈 - 自定义模式
 * @param {string} type - 'light' | 'medium' | 'heavy'
 */
export function vibrate(type = 'medium') {
    try {
        wx.vibrateShort({ type })
    } catch (e) {
        // 忽略不支持震动的设备
    }
}

/**
 * 获取性能时间戳（高精度）
 */
export function now() {
    // 微信小游戏支持 Date.now()，但不支持 performance.now()
    // 使用 wx.getPerformance() 获取高精度时间
    if (typeof wx !== 'undefined' && wx.getPerformance) {
        return wx.getPerformance().now()
    }
    return Date.now()
}
