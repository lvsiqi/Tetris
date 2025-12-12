/**
 * LayoutManager - 响应式布局管理器
 *
 * 职责：
 * 1. 计算所有 UI 区域的位置和尺寸
 * 2. 适配不同手机屏幕（DPR、安全区域）
 * 3. 将布局计算与绘图逻辑完全分离
 *
 * 布局结构（从上到下）- 科幻机甲风格：
 * ┌─────────────────────────┐
 * │  [NEXT] [INFO] [HOLD]   │  ← HUD (12%) 紧凑科幻仪表
 * ├─────────────────────────┤
 * │                         │
 * │  Game Board (宽:高=1:2) │  ← 游戏区域扩大
 * │   10列x20行，水平居中    │
 * │                         │
 * ├─────────────────────────┤
 * │   (  [十字键]  )        │  ← Controls (22%) 弧形按钮包裹
 * └─────────────────────────┘
 */

import { getDevicePixelRatio, getWindowWidth, getWindowHeight, getSystemInfo } from '../../adapters/device'

export class LayoutManager {
    constructor() {
        this.dpr = getDevicePixelRatio()
        this.screenWidth = getWindowWidth()
        this.screenHeight = getWindowHeight()

        // 获取安全区域信息
        const sysInfo = getSystemInfo()
        this.safeArea = sysInfo.safeArea || {
            top: 0,
            bottom: this.screenHeight,
            left: 0,
            right: this.screenWidth
        }

        // 布局常量（紧凑化设计）
        this.config = {
            hudHeightRatio: 0.12,         // 顶部面板占比
            controlsHeightRatio: 0.25,    // 底部控制区占比 (缩小以给游戏区腾出空间)
            gameBoardPadding: 6,          // 游戏区域内边距
            hudPadding: 6,                // HUD 内边距
            controlsPadding: 8,           // 控制区内边距
        }

        // 计算所有布局
        this.calculate()
    }

    /**
     * 重新计算布局（屏幕旋转或尺寸变化时调用）
     */
    calculate() {
        const { screenWidth, screenHeight, config, safeArea } = this

        // ========== 基础区域划分 ==========

        // 顶部安全边距（刘海屏）
        const topInset = safeArea.top || 0
        // 底部安全边距（底部横条）
        const bottomInset = screenHeight - (safeArea.bottom || screenHeight)

        // HUD 区域
        const hudHeight = Math.floor(screenHeight * config.hudHeightRatio)
        this.hud = {
            x: 0,
            y: topInset,
            width: screenWidth,
            height: hudHeight,
            padding: config.hudPadding
        }

        // 控制区域
        const controlsHeight = Math.floor(screenHeight * config.controlsHeightRatio)
        this.controls = {
            x: 0,
            y: screenHeight - controlsHeight - bottomInset,
            width: screenWidth,
            height: controlsHeight,
            padding: config.controlsPadding
        }

        // ========== 游戏区域计算（宽:高 = 1:2，即 10列x20行） ==========

        const gameAreaTop = this.hud.y + this.hud.height + config.gameBoardPadding
        const gameAreaBottom = this.controls.y - config.gameBoardPadding
        const availableHeight = gameAreaBottom - gameAreaTop
        const availableWidth = screenWidth - config.gameBoardPadding * 2

        // 游戏区域保持 宽:高 = 1:2 比例（10列x20行）
        let boardWidth, boardHeight

        // 先尝试按高度计算（高度 = 宽度 * 2）
        boardHeight = availableHeight
        boardWidth = boardHeight / 2  // 宽度是高度的一半

        // 如果宽度超出，则按宽度计算
        if (boardWidth > availableWidth) {
            boardWidth = availableWidth
            boardHeight = boardWidth * 2
        }

        // 水平居中
        const boardX = (screenWidth - boardWidth) / 2
        // 垂直居中于可用空间
        const boardY = gameAreaTop + (availableHeight - boardHeight) / 2

        this.gameBoard = {
            x: boardX,
            y: boardY,
            width: boardWidth,
            height: boardHeight,
            // 单个方块大小（10列 x 20行）
            cellSize: boardWidth / 10,
            cols: 10,
            rows: 20
        }

        // ========== HUD 子区域布局 ==========
        this._calculateHudLayout()

        // ========== 控制区子区域布局 ==========
        this._calculateControlsLayout()
    }

    /**
     * 计算 HUD 内部布局
     * 新布局：[NEXT预览] [信息区:分数/行数/等级] [HOLD预览]
     * 科幻机甲仪表风格
     */
    _calculateHudLayout() {
        const { hud } = this
        const padding = hud.padding
        const innerWidth = hud.width - padding * 2
        const innerHeight = hud.height - padding * 2

        // 三列布局：左右预览区等大，中间信息区
        const previewWidth = innerWidth * 0.25   // 预览区宽度
        const centerWidth = innerWidth * 0.50    // 中间信息区宽度

        // 预览方块大小（正方形，等大）
        const previewSize = Math.min(previewWidth * 0.85, innerHeight * 0.85)

        // 左侧：NEXT 预览
        this.hudLeft = {
            x: hud.x + padding,
            y: hud.y + padding,
            width: previewWidth,
            height: innerHeight
        }

        this.nextPreview = {
            x: this.hudLeft.x + (previewWidth - previewSize) / 2,
            y: this.hudLeft.y + (innerHeight - previewSize) / 2,
            size: previewSize
        }

        // 中间：信息区（分数、行数、等级）
        this.hudCenter = {
            x: hud.x + padding + previewWidth,
            y: hud.y + padding,
            width: centerWidth,
            height: innerHeight
        }

        // 右侧：HOLD 预览（与 NEXT 等大）
        this.hudRight = {
            x: hud.x + padding + previewWidth + centerWidth,
            y: hud.y + padding,
            width: previewWidth,
            height: innerHeight
        }

        this.holdPreview = {
            x: this.hudRight.x + (previewWidth - previewSize) / 2,
            y: this.hudRight.y + (innerHeight - previewSize) / 2,
            size: previewSize
        }
    }

    /**
     * 计算控制区内部布局
     * 恢复 Hold 和 Drop 按钮布局，中间留给 Dpad
     */
    _calculateControlsLayout() {
        const { controls } = this
        
        // 使用逻辑像素，不要乘以 DPR
        const padding = 10 
        const buttonRadius = 30 // 逻辑像素半径，约等于手指触摸区域

        // 计算中心点
        const centerX = controls.width / 2
        const centerY = controls.y + controls.height / 2

        // 3. Dpad Area (Center)
        // 预留中间区域给控制器 (假设控制器半径约 110-140)
        // 我们让左右按钮紧贴着控制器，形成括号包围之势
        // 减小间隙，让按钮更靠近中间
        const centerGap = 110 // 控制器半宽 + 间隙 (原 130)

        // 1. Hold Button (Left) - 放在控制器左侧
        this.holdButton = {
            x: centerX - centerGap - buttonRadius,
            y: centerY,
            radius: buttonRadius
        }

        // 2. Hard Drop Button (Right) - 放在控制器右侧
        this.dropButton = {
            x: centerX + centerGap + buttonRadius,
            y: centerY,
            radius: buttonRadius
        }
        
        this.controlsCenter = {
            x: centerX,
            y: centerY,
            // 记录可用宽度，供 InputController 计算缩放
            availableWidth: (centerGap * 2)
        }
    }

    /**
     * 获取物理像素尺寸（用于 Canvas 设置）
     */
    getPhysicalSize() {
        return {
            width: this.screenWidth * this.dpr,
            height: this.screenHeight * this.dpr
        }
    }

    /**
     * 检测触摸点击中了哪个按钮
     * @param {number} x - 触摸 X 坐标
     * @param {number} y - 触摸 Y 坐标
     * @returns {string|null} 按钮动作名称
     */
    hitTest(x, y) {
        // 检测游戏区域点击（用于开始/重开）
        if (x >= this.gameBoard.x && x <= this.gameBoard.x + this.gameBoard.width &&
            y >= this.gameBoard.y && y <= this.gameBoard.y + this.gameBoard.height) {
            return 'gameArea'
        }

        // 检测 Hold 按钮
        if (this.holdButton) {
            const dx = x - this.holdButton.x
            const dy = y - this.holdButton.y
            if (dx * dx + dy * dy <= this.holdButton.radius * this.holdButton.radius) {
                return 'hold'
            }
        }

        // 检测 Hard Drop 按钮
        if (this.dropButton) {
            const dx = x - this.dropButton.x
            const dy = y - this.dropButton.y
            if (dx * dx + dy * dy <= this.dropButton.radius * this.dropButton.radius) {
                return 'hardDrop'
            }
        }

        return null
    }

    /**
     * 获取按钮的视觉中心点（用于按下效果）
     * 已废弃，由 ControlsLayer 自行处理
     */
    getButtonCenter(action) {
        return null
    }
}
