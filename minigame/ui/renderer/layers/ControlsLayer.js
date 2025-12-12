/**
 * ControlsLayer - 底部控制层 (Layer 5)
 *
 * 视觉风格：复古掌机（GameBoy/Switch 结合体）
 * 布局：左侧十字键 + 右侧功能键
 *
 * 更新频率：低频（仅按钮状态变化时更新）
 *
 * 特性：
 * 1. 立体感的按钮设计
 * 2. 按下状态的视觉反馈
 * 3. 背景纹理和装饰
 */

export class ControlsLayer {
    constructor(canvas, layout, dpr) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.layout = layout
        this.dpr = dpr

        // 缩放 context
        this.ctx.scale(dpr, dpr)

        // 控制区的逻辑尺寸
        this.width = layout.controls.width
        this.height = layout.controls.height

        // 将布局坐标转换为相对于控制层的坐标
        this._convertLayoutToLocal()

        // 颜色配置（复古掌机风格）
        this.colors = {
            // 背景
            panelBg: '#1a1a2e',
            panelBgLight: '#252542',

            // 十字键
            dpadBase: '#2a2a45',
            dpadTop: '#3a3a5a',
            dpadShadow: '#15152a',
            dpadHighlight: '#4a4a70',
            dpadPressed: '#252540',

            // 功能键
            btnHold: '#3a5a4a',        // 绿色系
            btnHoldLight: '#4a7a5a',
            btnDrop: '#5a3a4a',        // 红色系
            btnDropLight: '#8a4a5a',
            btnPause: '#4a4a5a',

            // 文字
            textPrimary: '#ffffff',
            textSecondary: '#aaaacc',
            textAccent: '#00ffcc'
        }
    }

    /**
     * 将布局坐标转换为相对于控制层的本地坐标
     */
    _convertLayoutToLocal() {
        const { layout } = this
        const offsetY = layout.controls.y

        // 十字键（转换 Y 坐标）
        this.dpad = {
            x: layout.dpad.x,
            y: layout.dpad.y - offsetY,
            size: layout.dpad.size,
            up: { ...layout.dpad.up, y: layout.dpad.up.y - offsetY },
            down: { ...layout.dpad.down, y: layout.dpad.down.y - offsetY },
            left: { ...layout.dpad.left, y: layout.dpad.left.y - offsetY },
            right: { ...layout.dpad.right, y: layout.dpad.right.y - offsetY },
            center: { ...layout.dpad.center, y: layout.dpad.center.y - offsetY }
        }

        // 功能键
        this.holdBtn = { ...layout.holdButton, y: layout.holdButton.y - offsetY }
        this.dropBtn = { ...layout.dropButton, y: layout.dropButton.y - offsetY }
        this.pauseBtn = { ...layout.pauseButton, y: layout.pauseButton.y - offsetY }
    }

    /**
     * 绘制控制区背景
     */
    _drawBackground() {
        const { ctx, width, height, colors } = this

        // 主背景渐变
        const bgGradient = ctx.createLinearGradient(0, 0, 0, height)
        bgGradient.addColorStop(0, colors.panelBgLight)
        bgGradient.addColorStop(0.3, colors.panelBg)
        bgGradient.addColorStop(1, '#0f0f1a')

        ctx.fillStyle = bgGradient
        ctx.fillRect(0, 0, width, height)

        // 顶部分割线（发光）
        ctx.shadowColor = '#00aaff'
        ctx.shadowBlur = 8
        ctx.strokeStyle = 'rgba(100, 200, 255, 0.3)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(width, 0)
        ctx.stroke()
        ctx.shadowBlur = 0

        // 装饰性螺丝孔
        this._drawScrew(15, 15)
        this._drawScrew(width - 15, 15)
        this._drawScrew(15, height - 15)
        this._drawScrew(width - 15, height - 15)

        // 纹理（细微的条纹）
        this._drawTexture()
    }

    /**
     * 绘制装饰性螺丝
     */
    _drawScrew(x, y) {
        const { ctx } = this
        const radius = 5

        // 外圈
        ctx.fillStyle = '#252535'
        ctx.beginPath()
        ctx.arc(x, y, radius, 0, Math.PI * 2)
        ctx.fill()

        // 内圈
        ctx.fillStyle = '#1a1a25'
        ctx.beginPath()
        ctx.arc(x, y, radius * 0.7, 0, Math.PI * 2)
        ctx.fill()

        // 十字槽
        ctx.strokeStyle = '#151520'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(x - 3, y)
        ctx.lineTo(x + 3, y)
        ctx.moveTo(x, y - 3)
        ctx.lineTo(x, y + 3)
        ctx.stroke()
    }

    /**
     * 绘制背景纹理
     */
    _drawTexture() {
        const { ctx, width, height } = this

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)'
        ctx.lineWidth = 1

        // 水平细线
        for (let y = 0; y < height; y += 4) {
            ctx.beginPath()
            ctx.moveTo(0, y)
            ctx.lineTo(width, y)
            ctx.stroke()
        }
    }

    /**
     * 绘制十字键
     */
    _drawDpad(pressedButtons) {
        const { ctx, dpad, colors } = this
        const centerX = dpad.x + dpad.size / 2
        const centerY = dpad.y + dpad.size / 2
        const keySize = dpad.up.width
        const armLength = keySize * 1.1  // 十字臂长度

        // ===== 十字键底座 =====
        ctx.save()

        // 底座阴影
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
        ctx.shadowBlur = 15
        ctx.shadowOffsetY = 5

        // 圆形底座
        const baseRadius = dpad.size * 0.5
        ctx.fillStyle = colors.dpadShadow
        ctx.beginPath()
        ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0

        // 底座高光边缘
        const baseGradient = ctx.createRadialGradient(
            centerX - baseRadius * 0.3, centerY - baseRadius * 0.3, 0,
            centerX, centerY, baseRadius
        )
        baseGradient.addColorStop(0, colors.dpadHighlight)
        baseGradient.addColorStop(0.5, colors.dpadBase)
        baseGradient.addColorStop(1, colors.dpadShadow)

        ctx.fillStyle = baseGradient
        ctx.beginPath()
        ctx.arc(centerX, centerY, baseRadius * 0.95, 0, Math.PI * 2)
        ctx.fill()

        ctx.restore()

        // ===== 十字键本体 =====
        const directions = [
            { key: 'up', dx: 0, dy: -1, label: '↻', action: 'rotate' },
            { key: 'down', dx: 0, dy: 1, label: '↓', action: 'softDrop' },
            { key: 'left', dx: -1, dy: 0, label: '◀', action: 'moveLeft' },
            { key: 'right', dx: 1, dy: 0, label: '▶', action: 'moveRight' }
        ]

        directions.forEach(dir => {
            const btn = dpad[dir.key]
            const isPressed = pressedButtons.has(dir.action)

            this._drawDpadButton(
                btn.x, btn.y,
                btn.width, btn.height,
                dir.label,
                isPressed
            )
        })

        // 中心装饰
        ctx.fillStyle = colors.dpadBase
        ctx.beginPath()
        ctx.arc(centerX, centerY, keySize * 0.3, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = colors.dpadShadow
        ctx.beginPath()
        ctx.arc(centerX, centerY, keySize * 0.15, 0, Math.PI * 2)
        ctx.fill()
    }

    /**
     * 绘制单个十字键按钮
     */
    _drawDpadButton(x, y, w, h, label, isPressed) {
        const { ctx, colors } = this
        const radius = 6

        ctx.save()

        // 按下状态
        if (isPressed) {
            ctx.translate(0, 2)
        }

        // 按钮阴影
        if (!isPressed) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.4)'
            ctx.shadowBlur = 5
            ctx.shadowOffsetY = 3
        }

        // 按钮本体
        const btnGradient = ctx.createLinearGradient(x, y, x, y + h)
        if (isPressed) {
            btnGradient.addColorStop(0, colors.dpadPressed)
            btnGradient.addColorStop(1, colors.dpadShadow)
        } else {
            btnGradient.addColorStop(0, colors.dpadTop)
            btnGradient.addColorStop(0.5, colors.dpadBase)
            btnGradient.addColorStop(1, colors.dpadShadow)
        }

        ctx.fillStyle = btnGradient
        this._roundRect(x, y, w, h, radius)
        ctx.fill()
        ctx.shadowBlur = 0

        // 顶部高光
        if (!isPressed) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'
            this._roundRect(x + 2, y + 2, w - 4, h * 0.3, radius - 2)
            ctx.fill()
        }

        // 边框
        ctx.strokeStyle = isPressed ? colors.dpadShadow : 'rgba(100, 100, 150, 0.3)'
        ctx.lineWidth = 1
        this._roundRect(x, y, w, h, radius)
        ctx.stroke()

        // 标签
        ctx.fillStyle = isPressed ? colors.textSecondary : colors.textPrimary
        ctx.font = 'bold 16px Arial, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, x + w / 2, y + h / 2)

        ctx.restore()
    }

    /**
     * 绘制功能按钮（Hold/Drop）
     */
    _drawActionButton(btn, label, sublabel, baseColor, lightColor, isPressed) {
        const { ctx, colors } = this
        const { x, y, width: w, height: h } = btn
        const radius = w * 0.2

        ctx.save()

        // 按下状态偏移
        if (isPressed) {
            ctx.translate(0, 3)
        }

        // 按钮阴影
        if (!isPressed) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
            ctx.shadowBlur = 10
            ctx.shadowOffsetY = 5
        }

        // 按钮底座（深色）
        ctx.fillStyle = '#1a1a25'
        ctx.beginPath()
        ctx.arc(x + w / 2, y + h / 2 + 3, w / 2 + 2, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0

        // 按钮本体（圆形渐变）
        const btnGradient = ctx.createRadialGradient(
            x + w * 0.3, y + h * 0.3, 0,
            x + w / 2, y + h / 2, w / 2
        )
        if (isPressed) {
            btnGradient.addColorStop(0, baseColor)
            btnGradient.addColorStop(1, '#1a1a25')
        } else {
            btnGradient.addColorStop(0, lightColor)
            btnGradient.addColorStop(0.7, baseColor)
            btnGradient.addColorStop(1, '#1a1a25')
        }

        ctx.fillStyle = btnGradient
        ctx.beginPath()
        ctx.arc(x + w / 2, y + h / 2, w / 2, 0, Math.PI * 2)
        ctx.fill()

        // 高光
        if (!isPressed) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.15)'
            ctx.beginPath()
            ctx.ellipse(x + w / 2, y + h * 0.35, w * 0.35, h * 0.2, 0, 0, Math.PI * 2)
            ctx.fill()
        }

        // 边缘光环
        ctx.strokeStyle = isPressed ? 'rgba(100, 200, 255, 0.3)' : 'rgba(100, 200, 255, 0.1)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(x + w / 2, y + h / 2, w / 2 - 1, 0, Math.PI * 2)
        ctx.stroke()

        // 主标签
        ctx.fillStyle = colors.textPrimary
        ctx.font = `bold ${w * 0.35}px "Courier New", monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, x + w / 2, y + h / 2 - 2)

        // 副标签（在按钮下方）
        ctx.fillStyle = colors.textSecondary
        ctx.font = `9px "Courier New", monospace`
        ctx.fillText(sublabel, x + w / 2, y + h + 12)

        ctx.restore()
    }

    /**
     * 绘制暂停按钮
     */
    _drawPauseButton(isPressed) {
        const { ctx, colors, pauseBtn } = this
        const { x, y, width: w, height: h } = pauseBtn

        ctx.save()

        if (isPressed) {
            ctx.translate(0, 1)
        }

        // 按钮背景
        const gradient = ctx.createLinearGradient(x, y, x, y + h)
        gradient.addColorStop(0, isPressed ? '#2a2a40' : '#3a3a55')
        gradient.addColorStop(1, '#1a1a30')

        ctx.fillStyle = gradient
        this._roundRect(x, y, w, h, 4)
        ctx.fill()

        // 边框
        ctx.strokeStyle = 'rgba(100, 200, 255, 0.2)'
        ctx.lineWidth = 1
        this._roundRect(x, y, w, h, 4)
        ctx.stroke()

        // 暂停图标（两条竖线）
        ctx.fillStyle = colors.textSecondary
        const barWidth = 3
        const barHeight = h * 0.5
        const gap = 4
        const startX = x + (w - barWidth * 2 - gap) / 2
        const startY = y + (h - barHeight) / 2

        ctx.fillRect(startX, startY, barWidth, barHeight)
        ctx.fillRect(startX + barWidth + gap, startY, barWidth, barHeight)

        ctx.restore()
    }

    /**
     * 圆角矩形路径
     */
    _roundRect(x, y, w, h, r) {
        const { ctx } = this
        ctx.beginPath()
        ctx.moveTo(x + r, y)
        ctx.lineTo(x + w - r, y)
        ctx.arcTo(x + w, y, x + w, y + r, r)
        ctx.lineTo(x + w, y + h - r)
        ctx.arcTo(x + w, y + h, x + w - r, y + h, r)
        ctx.lineTo(x + r, y + h)
        ctx.arcTo(x, y + h, x, y + h - r, r)
        ctx.lineTo(x, y + r)
        ctx.arcTo(x, y, x + r, y, r)
        ctx.closePath()
    }

    /**
     * 主渲染方法
     * @param {Set} pressedButtons - 当前按下的按钮集合
     */
    render(pressedButtons = new Set()) {
        const { ctx, width, height, colors } = this

        // 清空画布
        ctx.clearRect(0, 0, width, height)

        // 1. 绘制背景
        this._drawBackground()

        // 2. 绘制十字键
        this._drawDpad(pressedButtons)

        // 3. 绘制功能按钮
        // Hold 按钮
        this._drawActionButton(
            this.holdBtn,
            'H',
            'HOLD',
            colors.btnHold,
            colors.btnHoldLight,
            pressedButtons.has('hold')
        )

        // Drop 按钮
        this._drawActionButton(
            this.dropBtn,
            '⚡',
            'DROP',
            colors.btnDrop,
            colors.btnDropLight,
            pressedButtons.has('hardDrop')
        )

        // 4. 绘制暂停按钮
        this._drawPauseButton(pressedButtons.has('pause'))

        // 5. 装饰性标签
        this._drawLabels()
    }

    /**
     * 绘制装饰性标签
     */
    _drawLabels() {
        const { ctx, width, height, colors, dpad } = this

        // 左侧 "D-PAD" 标签
        ctx.fillStyle = colors.textSecondary
        ctx.font = '8px "Courier New", monospace'
        ctx.textAlign = 'center'
        ctx.fillText('D-PAD', dpad.x + dpad.size / 2, dpad.y + dpad.size + 15)
    }
}
