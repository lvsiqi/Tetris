/**
 * EffectsLayer - 游戏特效层 (Layer 3)
 *
 * 职责：
 * 1. 渲染粒子特效（消除、锁定、硬降尾迹）
 * 2. 渲染得分飘字
 * 3. 渲染连击提示
 * 4. 渲染消除闪光
 *
 * 更新频率：高频（每帧更新）
 * 特点：透明背景，完全覆盖在游戏区上方
 */

import { COLS, ROWS, COLORS } from '../../../game/config/constants'

export class EffectsLayer {
    constructor(canvas, layout, dpr) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.layout = layout
        this.dpr = dpr

        // 缩放 context
        this.ctx.scale(dpr, dpr)

        // 逻辑尺寸（与游戏区相同）
        this.width = layout.gameBoard.width
        this.height = layout.gameBoard.height
        this.cellSize = layout.gameBoard.cellSize

        // 得分飘字队列
        this.floatingTexts = []

        // 消除闪光效果
        this.clearFlashes = []

        // 连击计数器（用于显示）
        this.comboCount = 0
        this.comboTimer = 0
    }

    /**
     * 添加得分飘字
     * @param {number} score - 得分
     * @param {number} col - 列位置
     * @param {number} row - 行位置
     * @param {string} label - 额外标签（如 "T-Spin"）
     */
    addFloatingText(score, col, row, label = null) {
        const x = col * this.cellSize + this.cellSize / 2
        const y = row * this.cellSize

        this.floatingTexts.push({
            text: `+${score}`,
            label: label,
            x: x,
            y: y,
            vy: -2,  // 向上飘动
            life: 1.0,
            color: label ? '#ffcc00' : '#00ffcc'  // 特殊事件用金色
        })
    }

    /**
     * 添加行消除闪光效果
     * @param {number} row - 消除的行
     */
    addClearFlash(row) {
        this.clearFlashes.push({
            row: row,
            life: 1.0,
            width: 0  // 从中心向两边扩展
        })
    }

    /**
     * 设置连击数
     */
    setCombo(count) {
        if (count > 1) {
            this.comboCount = count
            this.comboTimer = 2.0  // 显示 2 秒
        }
    }

    /**
     * 更新特效状态
     * @param {number} deltaTime - 时间增量（ms）
     */
    update(deltaTime) {
        const dt = deltaTime / 1000  // 转换为秒

        // 更新飘字
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i]
            ft.y += ft.vy
            ft.vy -= 0.05  // 减速
            ft.life -= dt * 0.8

            if (ft.life <= 0) {
                this.floatingTexts.splice(i, 1)
            }
        }

        // 更新消除闪光
        for (let i = this.clearFlashes.length - 1; i >= 0; i--) {
            const flash = this.clearFlashes[i]
            flash.width += this.width * dt * 3  // 快速扩展
            flash.life -= dt * 2

            if (flash.life <= 0) {
                this.clearFlashes.splice(i, 1)
            }
        }

        // 更新连击计时器
        if (this.comboTimer > 0) {
            this.comboTimer -= dt
        }
    }

    /**
     * 渲染粒子系统
     * @param {Object} particleSystem - 粒子系统实例
     */
    _renderParticles(particleSystem) {
        if (!particleSystem) return

        const { ctx } = this

        // 调用粒子系统的绘制方法
        particleSystem.draw(ctx)
    }

    /**
     * 渲染得分飘字
     */
    _renderFloatingTexts() {
        const { ctx, floatingTexts } = this

        floatingTexts.forEach(ft => {
            ctx.save()
            ctx.globalAlpha = Math.min(ft.life * 1.5, 1.0)

            // 文字阴影/发光
            ctx.shadowColor = ft.color
            ctx.shadowBlur = 10

            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'

            // 标签（如 T-Spin）
            if (ft.label) {
                ctx.font = 'bold 14px "Courier New", monospace'
                ctx.fillStyle = '#ffcc00'
                ctx.fillText(ft.label, ft.x, ft.y - 20)
            }

            // 分数
            ctx.font = 'bold 20px "Courier New", monospace'
            ctx.fillStyle = ft.color
            ctx.fillText(ft.text, ft.x, ft.y)

            ctx.restore()
        })
    }

    /**
     * 渲染消除闪光
     */
    _renderClearFlashes() {
        const { ctx, clearFlashes, width, cellSize } = this

        clearFlashes.forEach(flash => {
            ctx.save()
            ctx.globalAlpha = flash.life * 0.8

            const y = flash.row * cellSize + cellSize / 2
            const halfWidth = Math.min(flash.width, width) / 2
            const centerX = width / 2

            // 水平光线
            const gradient = ctx.createLinearGradient(
                centerX - halfWidth, y,
                centerX + halfWidth, y
            )
            gradient.addColorStop(0, 'transparent')
            gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)')
            gradient.addColorStop(0.5, '#ffffff')
            gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.8)')
            gradient.addColorStop(1, 'transparent')

            ctx.strokeStyle = gradient
            ctx.lineWidth = cellSize * 0.8
            ctx.lineCap = 'round'

            ctx.beginPath()
            ctx.moveTo(centerX - halfWidth, y)
            ctx.lineTo(centerX + halfWidth, y)
            ctx.stroke()

            // 上下扩散光晕
            const glowGradient = ctx.createLinearGradient(
                centerX, y - cellSize,
                centerX, y + cellSize
            )
            glowGradient.addColorStop(0, 'transparent')
            glowGradient.addColorStop(0.5, `rgba(100, 200, 255, ${flash.life * 0.3})`)
            glowGradient.addColorStop(1, 'transparent')

            ctx.fillStyle = glowGradient
            ctx.fillRect(centerX - halfWidth, y - cellSize, halfWidth * 2, cellSize * 2)

            ctx.restore()
        })
    }

    /**
     * 渲染连击提示
     */
    _renderCombo() {
        if (this.comboTimer <= 0 || this.comboCount <= 1) return

        const { ctx, width, height } = this

        ctx.save()

        // 脉动效果
        const pulse = Math.sin(Date.now() / 100) * 0.1 + 1
        const alpha = Math.min(this.comboTimer, 1.0)

        ctx.globalAlpha = alpha
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        // 连击数字
        ctx.font = `bold ${48 * pulse}px "Courier New", monospace`
        ctx.fillStyle = '#ffcc00'
        ctx.shadowColor = '#ff6600'
        ctx.shadowBlur = 20

        const centerY = height * 0.4
        ctx.fillText(`${this.comboCount}`, width / 2, centerY)

        // COMBO 文字
        ctx.font = `bold ${18 * pulse}px "Courier New", monospace`
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = '#ffcc00'
        ctx.shadowBlur = 10
        ctx.fillText('COMBO', width / 2, centerY + 35)

        ctx.restore()
    }

    /**
     * 主渲染方法
     * @param {Object} particleSystem - 粒子系统实例（可选）
     */
    render(particleSystem) {
        const { ctx, width, height } = this

        // 清空画布（保持透明）
        ctx.clearRect(0, 0, width, height)

        // 1. 渲染消除闪光
        this._renderClearFlashes()

        // 2. 渲染粒子
        if (particleSystem) {
            this._renderParticles(particleSystem)
        }

        // 3. 渲染得分飘字
        this._renderFloatingTexts()

        // 4. 渲染连击提示
        this._renderCombo()
    }

    /**
     * 清空所有特效
     */
    clear() {
        this.floatingTexts = []
        this.clearFlashes = []
        this.comboCount = 0
        this.comboTimer = 0
    }
}
