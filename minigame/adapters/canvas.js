/**
 * Canvas API 适配层
 * 适配离屏 Canvas 创建等
 */

import { getDevicePixelRatio } from './device'

/**
 * 获取主 Canvas
 * 微信小游戏中，主 Canvas 通过 wx.createCanvas() 创建
 * 首次调用会创建一个上屏 Canvas（全屏）
 */
let _mainCanvas = null

export function getMainCanvas() {
    if (!_mainCanvas) {
        _mainCanvas = wx.createCanvas()
    }
    return _mainCanvas
}

/**
 * 创建离屏 Canvas
 * @param {number} width - 宽度
 * @param {number} height - 高度
 * @returns {Canvas} 离屏 Canvas 对象
 */
export function createOffscreenCanvas(width, height) {
    let canvas

    // 方法1: 新版 API (基础库 2.16.0+)
    if (typeof wx.createOffscreenCanvas === 'function') {
        try {
            // 新版 API 需要传入对象参数
            canvas = wx.createOffscreenCanvas({ type: '2d', width, height })
        } catch (e) {
            // 某些版本可能需要不同的参数格式
            try {
                canvas = wx.createOffscreenCanvas(width, height)
            } catch (e2) {
                console.warn('createOffscreenCanvas failed, fallback to createCanvas')
            }
        }
    }

    // 方法2: 使用 wx.createCanvas() 创建非主屏 Canvas
    // 第一次调用 createCanvas 返回上屏 canvas，之后返回离屏 canvas
    if (!canvas) {
        // 确保主 Canvas 已创建
        getMainCanvas()
        // 后续调用返回离屏 Canvas
        canvas = wx.createCanvas()
        canvas.width = width
        canvas.height = height
    }

    return canvas
}

/**
 * 创建用于预览的小 Canvas（Next、Hold）
 * 这些是离屏 Canvas，不直接显示
 */
export function createPreviewCanvas(size) {
    const dpr = getDevicePixelRatio()
    return createOffscreenCanvas(size * dpr, size * dpr)
}

/**
 * 适配 Canvas 尺寸到设备像素比
 * @param {Canvas} canvas - Canvas 对象
 * @param {number} logicalWidth - 逻辑宽度
 * @param {number} logicalHeight - 逻辑高度
 */
export function adaptCanvasSize(canvas, logicalWidth, logicalHeight) {
    const dpr = getDevicePixelRatio()
    canvas.width = logicalWidth * dpr
    canvas.height = logicalHeight * dpr

    const ctx = canvas.getContext('2d')
    ctx.scale(dpr, dpr)

    return { ctx, dpr }
}
