/**
 * UI 配置与设计系统
 * 移植自 button.html
 */

export const UI_CONFIG = {
    // 🍏 Apple Style (Neumorphism) - Dark Mode
    apple: {
        bg: '#2c2c2e',          // 深空灰背景
        shadowLight: '#3a3a3c', // 亮部高光
        shadowDark: '#1c1c1e',  // 暗部阴影
        text: '#8e8e93',        // 灰色文字
        accent: '#0a84ff',      // 苹果蓝
        outerR: 110,            // 稍微减小尺寸以适应中间区域
        innerR: 45,
        gap: 8
    },

    // 🤖 Mecha Style (Sci-Fi)
    mecha: {
        bg: '#25262b',
        panel: '#2c2e33',
        stroke: '#3f4148',
        accent: '#ff9500', // 工业橙
        text: 'rgba(255, 255, 255, 0.7)',
        glow: 'rgba(255, 149, 0, 0.4)',
        cut: 15, // 切角大小
        outerSize: 280 // 十字总长
    }
}

/**
 * 获取控制器配置
 * @param {number} cx - 中心 X
 * @param {number} cy - 中心 Y
 * @param {number} scale - 缩放比例 (1.0 = 原始 280px 尺寸)
 */
export const getControllerConfig = (cx, cy, scale = 1.0) => {
    const c = UI_CONFIG
    
    return {
        cx, cy,
        scale,
        apple: {
            ...c.apple,
            outerR: c.apple.outerR * scale,
            innerR: c.apple.innerR * scale,
            gap: c.apple.gap * scale
        },
        mecha: {
            ...c.mecha,
            cut: c.mecha.cut * scale,
            outerSize: c.mecha.outerSize * scale
        }
    }
}
