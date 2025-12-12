/**
 * LayoutManager - 响应式布局管理器
 *
 * 职责：
 * 1. 计算所有 UI 区域的位置和尺寸
 * 2. 适配不同手机屏幕（DPR、安全区域）
 * 3. 将布局计算与绘图逻辑完全分离
 *
 * 布局结构（从上到下）：
 * ┌─────────────────────────┐
 * │      HUD Layer (18%)    │
 * ├─────────────────────────┤
 * │                         │
 * │  Game Board (宽:高=1:2) │
 * │   10列x20行，水平居中    │
 * │                         │
 * ├─────────────────────────┤
 * │   Controls Layer (28%)  │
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

        // 布局常量（可调整）
        this.config = {
            hudHeightRatio: 0.18,        // 顶部面板占比
            controlsHeightRatio: 0.28,    // 底部控制区占比
            gameBoardPadding: 10,         // 游戏区域内边距
            hudPadding: 12,               // HUD 内边距
            controlsPadding: 15,          // 控制区内边距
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
     * 布局：[分数/行数] [下一个方块] [暂存/最高分]
     */
    _calculateHudLayout() {
        const { hud } = this
        const padding = hud.padding
        const innerWidth = hud.width - padding * 2
        const innerHeight = hud.height - padding * 2

        // 三列布局，中间预览区稍大
        const sideWidth = innerWidth * 0.30
        const centerWidth = innerWidth * 0.40

        // 左侧：分数和行数
        this.hudLeft = {
            x: hud.x + padding,
            y: hud.y + padding,
            width: sideWidth,
            height: innerHeight
        }

        // 中间：下一个方块预览
        this.hudCenter = {
            x: hud.x + padding + sideWidth,
            y: hud.y + padding,
            width: centerWidth,
            height: innerHeight
        }

        // 右侧：暂存和最高分
        this.hudRight = {
            x: hud.x + padding + sideWidth + centerWidth,
            y: hud.y + padding,
            width: sideWidth,
            height: innerHeight
        }

        // 预览方块区域（正方形，居中）
        const previewSize = Math.min(centerWidth * 0.7, innerHeight * 0.7)
        this.nextPreview = {
            x: this.hudCenter.x + (centerWidth - previewSize) / 2,
            y: this.hudCenter.y + (innerHeight - previewSize) / 2 + 8,
            size: previewSize
        }

        // 暂存方块区域
        const holdSize = Math.min(sideWidth * 0.6, innerHeight * 0.5)
        this.holdPreview = {
            x: this.hudRight.x + (sideWidth - holdSize) / 2,
            y: this.hudRight.y + innerHeight - holdSize - 5,
            size: holdSize
        }
    }

    /**
     * 计算控制区内部布局
     * 布局：[十字方向键] [空白间隔] [功能键]
     */
    _calculateControlsLayout() {
        const { controls } = this
        const padding = controls.padding
        const innerHeight = controls.height - padding * 2

        // ========== 左侧十字键区域 ==========
        const dpadSize = Math.min(innerHeight * 0.95, controls.width * 0.4)
        const dpadX = padding + dpadSize * 0.1
        const dpadY = controls.y + (controls.height - dpadSize) / 2

        // 十字键中心点
        const dpadCenterX = dpadX + dpadSize / 2
        const dpadCenterY = dpadY + dpadSize / 2

        // 单个方向键大小
        const keySize = dpadSize * 0.32
        const keyGap = dpadSize * 0.02  // 键之间的间隙

        this.dpad = {
            // 整体区域
            x: dpadX,
            y: dpadY,
            size: dpadSize,
            // 单个按键
            up: {
                x: dpadCenterX - keySize / 2,
                y: dpadCenterY - keySize - keyGap - keySize / 2,
                width: keySize,
                height: keySize,
                action: 'rotate'
            },
            down: {
                x: dpadCenterX - keySize / 2,
                y: dpadCenterY + keyGap + keySize / 2,
                width: keySize,
                height: keySize,
                action: 'softDrop'
            },
            left: {
                x: dpadCenterX - keySize - keyGap - keySize / 2,
                y: dpadCenterY - keySize / 2,
                width: keySize,
                height: keySize,
                action: 'moveLeft'
            },
            right: {
                x: dpadCenterX + keyGap + keySize / 2,
                y: dpadCenterY - keySize / 2,
                width: keySize,
                height: keySize,
                action: 'moveRight'
            },
            center: {
                x: dpadCenterX - keySize / 2,
                y: dpadCenterY - keySize / 2,
                width: keySize,
                height: keySize
            }
        }

        // ========== 右侧功能键区域 ==========
        const actionBtnSize = Math.min(innerHeight * 0.40, controls.width * 0.18)
        const actionAreaX = controls.width - padding - actionBtnSize - actionBtnSize * 0.3
        const actionBtnGap = actionBtnSize * 0.25

        // 暂存键（上）
        this.holdButton = {
            x: actionAreaX,
            y: controls.y + padding + innerHeight * 0.05,
            width: actionBtnSize,
            height: actionBtnSize,
            action: 'hold'
        }

        // 硬降键（下）
        this.dropButton = {
            x: actionAreaX,
            y: controls.y + controls.height - padding - actionBtnSize - innerHeight * 0.05,
            width: actionBtnSize,
            height: actionBtnSize,
            action: 'hardDrop'
        }

        // 暂停键（右上角小按钮）
        const pauseSize = actionBtnSize * 0.5
        this.pauseButton = {
            x: controls.width - padding - pauseSize,
            y: controls.y + padding,
            width: pauseSize,
            height: pauseSize * 0.6,
            action: 'pause'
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
        // 扩大点击判定区域
        const expandPx = 8

        const isInRect = (rect) => {
            return x >= rect.x - expandPx &&
                   x <= rect.x + rect.width + expandPx &&
                   y >= rect.y - expandPx &&
                   y <= rect.y + rect.height + expandPx
        }

        // 检测十字键
        if (isInRect(this.dpad.up)) return 'rotate'
        if (isInRect(this.dpad.down)) return 'softDrop'
        if (isInRect(this.dpad.left)) return 'moveLeft'
        if (isInRect(this.dpad.right)) return 'moveRight'

        // 检测功能键
        if (isInRect(this.holdButton)) return 'hold'
        if (isInRect(this.dropButton)) return 'hardDrop'
        if (isInRect(this.pauseButton)) return 'pause'

        // 检测游戏区域点击（用于开始/重开）
        if (x >= this.gameBoard.x && x <= this.gameBoard.x + this.gameBoard.width &&
            y >= this.gameBoard.y && y <= this.gameBoard.y + this.gameBoard.height) {
            return 'gameArea'
        }

        return null
    }

    /**
     * 获取按钮的视觉中心点（用于按下效果）
     */
    getButtonCenter(action) {
        const btnMap = {
            'rotate': this.dpad.up,
            'softDrop': this.dpad.down,
            'moveLeft': this.dpad.left,
            'moveRight': this.dpad.right,
            'hold': this.holdButton,
            'hardDrop': this.dropButton,
            'pause': this.pauseButton
        }

        const btn = btnMap[action]
        if (!btn) return null

        return {
            x: btn.x + btn.width / 2,
            y: btn.y + btn.height / 2
        }
    }
}
