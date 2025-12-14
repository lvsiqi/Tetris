/**
 * EffectsLayer - 游戏特效层 (Layer 3)
 *
 * 视觉风格：卡通漫画风格
 *
 * 职责：
 * 1. 渲染粒子特效（消除、锁定、硬降尾迹）
 * 2. 渲染得分飘字（卡通气泡风格）
 * 3. 渲染连击提示（爆炸漫画风格）
 * 4. 渲染 Spin 提示（旋转动画）
 * 5. 渲染消除行闪光
 * 6. 渲染里程碑庆祝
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

        // 得分飘字队列（卡通气泡风格）
        this.floatingTexts = []

        // 消除闪光效果
        this.clearFlashes = []

        // 连击数据
        this.comboCount = 0
        this.comboTimer = 0
        this.comboScale = 1

        // 事件提示（spin/tetris/perfect等）
        this.eventBanner = null

        // 里程碑提示
        this.milestone = null

        // 卡通颜色配置
        this.colors = {
            // 消除行数颜色
            single: '#44cc44',      // 绿色
            double: '#44aaff',      // 蓝色
            triple: '#ff44ff',      // 紫色
            tetris: '#ffcc00',      // 金色

            // 特殊事件
            spin: '#ff6600',        // 橙色
            perfect: '#ff00ff',     // 品红
            b2b: '#ff4444',         // 红色

            // 通用
            combo: '#ffcc00',
            score: '#00ffcc',
            milestone: '#ff44aa'
        }
    }

    /**
     * 添加得分飘字（卡通气泡风格）
     */
    addFloatingText(score, col, row, label = null) {
        const x = this.width / 2  // 居中显示
        const y = row * this.cellSize

        // 根据 label 决定颜色和大小
        let color = this.colors.score
        let size = 'medium'

        if (label) {
            if (label.includes('t-spin') || label.includes('spin')) {
                color = this.colors.spin
                size = 'large'
            } else if (label.includes('tetris')) {
                color = this.colors.tetris
                size = 'large'
            } else if (label.includes('perfect')) {
                color = this.colors.perfect
                size = 'huge'
            } else if (label.includes('b2b')) {
                color = this.colors.b2b
                size = 'large'
            } else if (label.includes('triple')) {
                color = this.colors.triple
                size = 'medium'
            } else if (label.includes('double')) {
                color = this.colors.double
                size = 'medium'
            }
        }

        this.floatingTexts.push({
            text: `+${score}`,
            label: label ? this._formatLabel(label) : null,
            x: x,
            y: y,
            vy: -3,          // 向上飘动
            vx: (Math.random() - 0.5) * 2,  // 轻微左右摇摆
            life: 1.5,
            maxLife: 1.5,
            color: color,
            size: size,
            rotation: (Math.random() - 0.5) * 0.3,  // 轻微倾斜
            scale: 0         // 从0弹出
        })

        // 同时添加事件横幅
        if (label && (label.includes('spin') || label.includes('tetris') || label.includes('perfect'))) {
            this._showEventBanner(label, color)
        }
    }

    /**
     * 格式化标签文字
     */
    _formatLabel(label) {
        const labelMap = {
            't-spin': 'T-SPIN!',
            't-spin-mini': 'T-SPIN MINI',
            'tetris': 'TETRIS!',
            'triple': 'TRIPLE',
            'double': 'DOUBLE',
            'perfect': 'PERFECT CLEAR!',
            'b2b t-spin': 'B2B T-SPIN!',
            'b2b tetris': 'B2B TETRIS!'
        }

        // 检查匹配
        for (const key in labelMap) {
            if (label.toLowerCase().includes(key)) {
                return labelMap[key]
            }
        }

        // 处理 all-spin 类型
        if (label.includes('-spin')) {
            const type = label.replace('-spin', '').toUpperCase()
            return `${type}-SPIN!`
        }

        return label.toUpperCase()
    }

    /**
     * 显示事件横幅（大型卡通风格）
     */
    _showEventBanner(label, color) {
        this.eventBanner = {
            text: this._formatLabel(label),
            color: color,
            life: 1.2,
            maxLife: 1.2,
            scale: 0,
            rotation: 0
        }
    }

    /**
     * 添加行消除闪光效果
     */
    addClearFlash(row) {
        this.clearFlashes.push({
            row: row,
            life: 1.0,
            width: 0
        })
    }

    /**
     * 设置连击数（卡通爆炸风格）
     */
    setCombo(count) {
        if (count > 1) {
            this.comboCount = count
            this.comboTimer = 2.5
            this.comboScale = 0  // 从0弹出动画
        }
    }

    /**
     * 显示里程碑
     */
    showMilestone(text) {
        this.milestone = {
            text: text,
            life: 3.0,
            maxLife: 3.0,
            y: this.height * 0.3
        }
    }

    /**
     * 更新特效状态
     */
    update(deltaTime) {
        const dt = deltaTime / 1000

        // 更新飘字（卡通弹跳效果）
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i]

            // 弹出动画
            if (ft.scale < 1) {
                ft.scale = Math.min(ft.scale + dt * 8, 1.2)
                if (ft.scale > 1) ft.scale = 1 + (1.2 - ft.scale) * 0.3  // 回弹
            } else if (ft.scale > 1) {
                ft.scale = Math.max(ft.scale - dt * 3, 1)
            }

            ft.y += ft.vy
            ft.x += ft.vx
            ft.vy *= 0.98  // 阻尼
            ft.vx *= 0.95
            ft.life -= dt

            if (ft.life <= 0) {
                this.floatingTexts.splice(i, 1)
            }
        }

        // 更新消除闪光
        for (let i = this.clearFlashes.length - 1; i >= 0; i--) {
            const flash = this.clearFlashes[i]
            flash.width += this.width * dt * 4
            flash.life -= dt * 2.5

            if (flash.life <= 0) {
                this.clearFlashes.splice(i, 1)
            }
        }

        // 更新连击动画
        if (this.comboTimer > 0) {
            this.comboTimer -= dt

            // 弹出动画
            if (this.comboScale < 1) {
                this.comboScale = Math.min(this.comboScale + dt * 6, 1.3)
            } else if (this.comboScale > 1) {
                this.comboScale = Math.max(this.comboScale - dt * 2, 1)
            }
        }

        // 更新事件横幅
        if (this.eventBanner) {
            this.eventBanner.life -= dt

            // 弹出动画
            if (this.eventBanner.scale < 1) {
                this.eventBanner.scale = Math.min(this.eventBanner.scale + dt * 10, 1.2)
            } else if (this.eventBanner.scale > 1) {
                this.eventBanner.scale = Math.max(this.eventBanner.scale - dt * 3, 1)
            }

            // 轻微摇摆
            this.eventBanner.rotation = Math.sin(Date.now() / 80) * 0.05

            if (this.eventBanner.life <= 0) {
                this.eventBanner = null
            }
        }

        // 更新里程碑
        if (this.milestone) {
            this.milestone.life -= dt
            this.milestone.y -= dt * 15  // 缓慢上升

            if (this.milestone.life <= 0) {
                this.milestone = null
            }
        }
    }

    /**
     * 渲染粒子系统
     */
    _renderParticles(particleSystem) {
        if (!particleSystem) return

        const { ctx, cellSize } = this

        // 粒子系统使用固定的 BLOCK_SIZE (30px)
        // 需要缩放到实际的 cellSize
        const BLOCK_SIZE = 30  // 与 constants.js 中的值保持一致
        const scale = cellSize / BLOCK_SIZE

        ctx.save()
        ctx.scale(scale, scale)
        particleSystem.draw(ctx)
        ctx.restore()
    }

    /**
     * 渲染卡通风格得分飘字
     */
    _renderFloatingTexts() {
        const { ctx, floatingTexts } = this

        floatingTexts.forEach(ft => {
            const progress = ft.life / ft.maxLife
            const alpha = Math.min(progress * 2, 1.0)

            ctx.save()
            ctx.globalAlpha = alpha
            ctx.translate(ft.x, ft.y)
            ctx.rotate(ft.rotation)
            ctx.scale(ft.scale, ft.scale)

            // 字体大小
            let fontSize = 24
            if (ft.size === 'large') fontSize = 32
            if (ft.size === 'huge') fontSize = 40

            // 绘制标签（如果有）
            if (ft.label) {
                // 卡通描边文字
                ctx.font = `bold ${fontSize}px "Comic Sans MS", "Arial Rounded MT Bold", sans-serif`
                ctx.textAlign = 'center'
                ctx.textBaseline = 'middle'

                // 黑色描边
                ctx.strokeStyle = '#000000'
                ctx.lineWidth = 4
                ctx.lineJoin = 'round'
                ctx.strokeText(ft.label, 0, -fontSize * 0.8)

                // 填充
                ctx.fillStyle = ft.color
                ctx.fillText(ft.label, 0, -fontSize * 0.8)

                // 白色高光
                ctx.fillStyle = 'rgba(255, 255, 255, 0.4)'
                ctx.fillText(ft.label, 0, -fontSize * 0.8 - 2)
            }

            // 绘制分数
            const scoreFontSize = ft.label ? fontSize * 0.7 : fontSize
            ctx.font = `bold ${scoreFontSize}px "Comic Sans MS", "Arial Rounded MT Bold", sans-serif`

            // 描边
            ctx.strokeStyle = '#000000'
            ctx.lineWidth = 3
            ctx.strokeText(ft.text, 0, ft.label ? fontSize * 0.3 : 0)

            // 填充
            ctx.fillStyle = '#ffffff'
            ctx.fillText(ft.text, 0, ft.label ? fontSize * 0.3 : 0)

            ctx.restore()
        })
    }

    /**
     * 渲染卡通消除闪光
     */
    _renderClearFlashes() {
        const { ctx, clearFlashes, width, cellSize } = this

        clearFlashes.forEach(flash => {
            ctx.save()
            ctx.globalAlpha = flash.life

            const y = flash.row * cellSize + cellSize / 2
            const halfWidth = Math.min(flash.width, width) / 2
            const centerX = width / 2

            // 彩虹渐变
            const gradient = ctx.createLinearGradient(
                centerX - halfWidth, y,
                centerX + halfWidth, y
            )
            gradient.addColorStop(0, 'transparent')
            gradient.addColorStop(0.2, 'rgba(255, 100, 100, 0.8)')
            gradient.addColorStop(0.35, 'rgba(255, 255, 100, 0.9)')
            gradient.addColorStop(0.5, 'rgba(255, 255, 255, 1)')
            gradient.addColorStop(0.65, 'rgba(100, 255, 255, 0.9)')
            gradient.addColorStop(0.8, 'rgba(100, 100, 255, 0.8)')
            gradient.addColorStop(1, 'transparent')

            ctx.strokeStyle = gradient
            ctx.lineWidth = cellSize
            ctx.lineCap = 'round'

            ctx.beginPath()
            ctx.moveTo(centerX - halfWidth, y)
            ctx.lineTo(centerX + halfWidth, y)
            ctx.stroke()

            // 星星粒子效果
            const starCount = 5
            for (let i = 0; i < starCount; i++) {
                const starX = centerX - halfWidth + (halfWidth * 2 * i / starCount)
                const starY = y + (Math.random() - 0.5) * cellSize
                const starSize = 3 + Math.random() * 4

                ctx.fillStyle = '#ffffff'
                this._drawStar(ctx, starX, starY, starSize, 4)
            }

            ctx.restore()
        })
    }

    /**
     * 绘制星星
     */
    _drawStar(ctx, cx, cy, size, points) {
        ctx.beginPath()
        for (let i = 0; i < points * 2; i++) {
            const radius = i % 2 === 0 ? size : size * 0.4
            const angle = (Math.PI / points) * i - Math.PI / 2
            const x = cx + radius * Math.cos(angle)
            const y = cy + radius * Math.sin(angle)
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.fill()
    }

    /**
     * 渲染卡通连击提示
     */
    _renderCombo() {
        if (this.comboTimer <= 0 || this.comboCount <= 1) return

        const { ctx, width, height, colors } = this

        ctx.save()

        const alpha = Math.min(this.comboTimer / 0.5, 1.0)
        ctx.globalAlpha = alpha

        const centerX = width / 2
        const centerY = height * 0.35

        // 脉动效果
        const pulse = 1 + Math.sin(Date.now() / 80) * 0.08
        const scale = this.comboScale * pulse

        ctx.translate(centerX, centerY)
        ctx.scale(scale, scale)

        // 爆炸背景
        const bgGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 80)
        bgGradient.addColorStop(0, 'rgba(255, 200, 0, 0.4)')
        bgGradient.addColorStop(0.5, 'rgba(255, 100, 0, 0.2)')
        bgGradient.addColorStop(1, 'transparent')
        ctx.fillStyle = bgGradient
        ctx.beginPath()
        ctx.arc(0, 0, 80, 0, Math.PI * 2)
        ctx.fill()

        // 漫画爆炸尖角
        ctx.fillStyle = colors.combo
        this._drawExplosionShape(ctx, 0, 0, 70, 12)

        // 连击数字
        ctx.font = `bold 56px "Comic Sans MS", "Arial Rounded MT Bold", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        // 黑色描边
        ctx.strokeStyle = '#000000'
        ctx.lineWidth = 6
        ctx.lineJoin = 'round'
        ctx.strokeText(`${this.comboCount}`, 0, -5)

        // 白色填充
        ctx.fillStyle = '#ffffff'
        ctx.fillText(`${this.comboCount}`, 0, -5)

        // COMBO 文字
        ctx.font = `bold 20px "Comic Sans MS", "Arial Rounded MT Bold", sans-serif`
        ctx.strokeStyle = '#000000'
        ctx.lineWidth = 4
        ctx.strokeText('COMBO!', 0, 35)
        ctx.fillStyle = colors.combo
        ctx.fillText('COMBO!', 0, 35)

        ctx.restore()
    }

    /**
     * 绘制漫画爆炸形状
     */
    _drawExplosionShape(ctx, cx, cy, radius, points) {
        ctx.beginPath()
        for (let i = 0; i < points * 2; i++) {
            const r = i % 2 === 0 ? radius : radius * 0.5
            const angle = (Math.PI / points) * i - Math.PI / 2
            const x = cx + r * Math.cos(angle)
            const y = cy + r * Math.sin(angle)
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.fill()
    }

    /**
     * 渲染事件横幅
     */
    _renderEventBanner() {
        if (!this.eventBanner) return

        const { ctx, width, height, eventBanner } = this

        ctx.save()

        const alpha = Math.min(eventBanner.life / 0.3, 1.0)
        ctx.globalAlpha = alpha

        const centerX = width / 2
        const centerY = height * 0.5

        ctx.translate(centerX, centerY)
        ctx.rotate(eventBanner.rotation)
        ctx.scale(eventBanner.scale, eventBanner.scale)

        // 漫画对话气泡背景
        ctx.fillStyle = eventBanner.color

        // 爆炸形状
        this._drawExplosionShape(ctx, 0, 0, 90, 16)

        // 文字
        ctx.font = `bold 28px "Comic Sans MS", "Arial Rounded MT Bold", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        // 描边
        ctx.strokeStyle = '#000000'
        ctx.lineWidth = 5
        ctx.lineJoin = 'round'
        ctx.strokeText(eventBanner.text, 0, 0)

        // 填充白色
        ctx.fillStyle = '#ffffff'
        ctx.fillText(eventBanner.text, 0, 0)

        ctx.restore()
    }

    /**
     * 渲染里程碑
     */
    _renderMilestone() {
        if (!this.milestone) return

        const { ctx, width, milestone } = this

        ctx.save()

        const progress = milestone.life / milestone.maxLife
        const alpha = progress < 0.3 ? progress / 0.3 : (progress > 0.7 ? (1 - progress) / 0.3 : 1)
        ctx.globalAlpha = alpha

        const centerX = width / 2

        // 背景光晕
        const bgGradient = ctx.createRadialGradient(centerX, milestone.y, 0, centerX, milestone.y, 100)
        bgGradient.addColorStop(0, 'rgba(255, 68, 170, 0.3)')
        bgGradient.addColorStop(1, 'transparent')
        ctx.fillStyle = bgGradient
        ctx.fillRect(0, milestone.y - 50, width, 100)

        // 里程碑文字
        ctx.font = `bold 26px "Comic Sans MS", "Arial Rounded MT Bold", sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'

        // 描边
        ctx.strokeStyle = '#000000'
        ctx.lineWidth = 4
        ctx.strokeText(milestone.text, centerX, milestone.y)

        // 彩虹渐变填充
        const textGradient = ctx.createLinearGradient(centerX - 80, 0, centerX + 80, 0)
        textGradient.addColorStop(0, '#ff6688')
        textGradient.addColorStop(0.5, '#ffcc00')
        textGradient.addColorStop(1, '#66ffcc')
        ctx.fillStyle = textGradient
        ctx.fillText(milestone.text, centerX, milestone.y)

        // 星星装饰
        ctx.fillStyle = '#ffcc00'
        this._drawStar(ctx, centerX - 100, milestone.y, 8, 5)
        this._drawStar(ctx, centerX + 100, milestone.y, 8, 5)
        this._drawStar(ctx, centerX - 70, milestone.y - 20, 5, 4)
        this._drawStar(ctx, centerX + 70, milestone.y - 20, 5, 4)

        ctx.restore()
    }

    /**
     * 主渲染方法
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

        // 3. 渲染里程碑
        this._renderMilestone()

        // 4. 渲染事件横幅
        this._renderEventBanner()

        // 5. 渲染得分飘字
        this._renderFloatingTexts()

        // 6. 渲染连击提示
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
        this.comboScale = 1
        this.eventBanner = null
        this.milestone = null
    }
}
