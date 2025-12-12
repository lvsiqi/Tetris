/**
 * ControlsLayer - 底部控制层 (Layer 5)
 *
 * 视觉风格：科幻机甲风格
 * 新布局：[左弧形HOLD] [中央十字键] [右弧形DROP]
 * 弧形按钮像括号一样包裹十字键
 *
 * 更新频率：低频（仅按钮状态变化时更新）
 *
 * 特性：
 * 1. 机甲金属质感
 * 2. 弧形功能按钮
 * 3. 霓虹发光效果
 * 4. 按下状态视觉反馈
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

        // 颜色配置（科幻机甲风格）
        this.colors = {
            // 机甲金属色
            metalDark: '#1a1f2e',
            metalMid: '#252a3a',
            metalLight: '#353a4a',
            metalHighlight: '#454a5a',

            // 霓虹发光色
            neonCyan: '#00ffff',
            neonBlue: '#00aaff',
            neonGreen: '#00ff88',
            neonOrange: '#ff6600',
            neonPurple: '#aa00ff',

            // 十字键
            dpadBase: '#2a2f40',
            dpadTop: '#3a4055',
            dpadShadow: '#15182a',
            dpadHighlight: '#4a5070',
            dpadPressed: '#202535',

            // 弧形按钮
            arcHold: '#1a3a2a',
            arcHoldLight: '#2a5a3a',
            arcHoldGlow: '#00ff88',
            arcDrop: '#3a1a2a',
            arcDropLight: '#5a2a3a',
            arcDropGlow: '#ff4466',

            // 文字
            textPrimary: '#ffffff',
            textSecondary: '#88aacc',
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
            centerX: layout.dpad.centerX,
            centerY: layout.dpad.centerY - offsetY,
            up: { ...layout.dpad.up, y: layout.dpad.up.y - offsetY },
            down: { ...layout.dpad.down, y: layout.dpad.down.y - offsetY },
            left: { ...layout.dpad.left, y: layout.dpad.left.y - offsetY },
            right: { ...layout.dpad.right, y: layout.dpad.right.y - offsetY },
            center: { ...layout.dpad.center, y: layout.dpad.center.y - offsetY }
        }

        // 弧形功能键
        this.holdBtn = { ...layout.holdButton, y: layout.holdButton.y - offsetY }
        this.dropBtn = { ...layout.dropButton, y: layout.dropButton.y - offsetY }
        this.pauseBtn = { ...layout.pauseButton, y: layout.pauseButton.y - offsetY }
    }

    /**
     * 绘制机甲风格控制区背景
     */
    _drawBackground() {
        const { ctx, width, height, colors } = this

        // 主背景 - 金属渐变
        const bgGradient = ctx.createLinearGradient(0, 0, 0, height)
        bgGradient.addColorStop(0, colors.metalLight)
        bgGradient.addColorStop(0.2, colors.metalMid)
        bgGradient.addColorStop(0.8, colors.metalDark)
        bgGradient.addColorStop(1, '#0a0d15')

        ctx.fillStyle = bgGradient
        ctx.fillRect(0, 0, width, height)

        // 顶部分割线（霓虹发光）
        ctx.shadowColor = colors.neonCyan
        ctx.shadowBlur = 10
        ctx.strokeStyle = colors.neonBlue
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(width, 0)
        ctx.stroke()
        ctx.shadowBlur = 0

        // 机甲装饰角
        this._drawMechaCorner(0, height, 'bottom-left')
        this._drawMechaCorner(width, height, 'bottom-right')

        // 机甲六边形装饰
        this._drawHexDecoration(25, height / 2, 8)
        this._drawHexDecoration(width - 25, height / 2, 8)
    }

    /**
     * 绘制机甲装饰角
     */
    _drawMechaCorner(x, y, position) {
        const { ctx, colors } = this
        const size = 15

        ctx.save()
        ctx.strokeStyle = 'rgba(0, 200, 255, 0.3)'
        ctx.lineWidth = 2

        if (position === 'bottom-left') {
            ctx.beginPath()
            ctx.moveTo(x, y - size)
            ctx.lineTo(x, y)
            ctx.lineTo(x + size, y)
            ctx.stroke()
        } else if (position === 'bottom-right') {
            ctx.beginPath()
            ctx.moveTo(x - size, y)
            ctx.lineTo(x, y)
            ctx.lineTo(x, y - size)
            ctx.stroke()
        }

        ctx.restore()
    }

    /**
     * 绘制六边形装饰
     */
    _drawHexDecoration(cx, cy, size) {
        const { ctx, colors } = this

        ctx.save()
        ctx.strokeStyle = 'rgba(0, 200, 255, 0.15)'
        ctx.lineWidth = 1

        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 2
            const x = cx + size * Math.cos(angle)
            const y = cy + size * Math.sin(angle)
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
        }
        ctx.closePath()
        ctx.stroke()

        ctx.restore()
    }

    /**
     * 绘制中央十字键（机甲风格）
     */
    _drawDpad(pressedButtons) {
        const { ctx, dpad, colors } = this
        const centerX = dpad.centerX
        const centerY = dpad.centerY
        const keySize = dpad.up.width

        // ===== 十字键底座 =====
        ctx.save()

        // 底座阴影
        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
        ctx.shadowBlur = 15
        ctx.shadowOffsetY = 4

        // 八边形底座
        const baseRadius = dpad.size * 0.48
        this._drawOctagon(centerX, centerY, baseRadius, colors.dpadShadow)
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
        this._drawOctagon(centerX, centerY, baseRadius * 0.92)
        ctx.fill()

        // 底座边缘发光
        ctx.strokeStyle = 'rgba(0, 170, 255, 0.2)'
        ctx.lineWidth = 1
        this._drawOctagon(centerX, centerY, baseRadius * 0.92)
        ctx.stroke()

        ctx.restore()

        // ===== 十字键按钮 =====
        const directions = [
            { key: 'up', label: '↻', action: 'rotate' },
            { key: 'down', label: '▼', action: 'softDrop' },
            { key: 'left', label: '◀', action: 'moveLeft' },
            { key: 'right', label: '▶', action: 'moveRight' }
        ]

        directions.forEach(dir => {
            const btn = dpad[dir.key]
            const isPressed = pressedButtons.has(dir.action)
            this._drawDpadButton(btn.x, btn.y, btn.width, btn.height, dir.label, isPressed)
        })

        // 中心装饰（六边形）
        ctx.fillStyle = colors.dpadBase
        this._drawHexagon(centerX, centerY, keySize * 0.25)
        ctx.fill()

        ctx.fillStyle = colors.dpadShadow
        this._drawHexagon(centerX, centerY, keySize * 0.12)
        ctx.fill()

        // 中心发光点
        ctx.fillStyle = colors.neonBlue
        ctx.shadowColor = colors.neonBlue
        ctx.shadowBlur = 5
        ctx.beginPath()
        ctx.arc(centerX, centerY, 2, 0, Math.PI * 2)
        ctx.fill()
        ctx.shadowBlur = 0
    }

    /**
     * 绘制八边形
     */
    _drawOctagon(cx, cy, radius, fillColor) {
        const { ctx } = this

        ctx.beginPath()
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI / 4) * i - Math.PI / 8
            const x = cx + radius * Math.cos(angle)
            const y = cy + radius * Math.sin(angle)
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
        }
        ctx.closePath()

        if (fillColor) {
            ctx.fillStyle = fillColor
            ctx.fill()
        }
    }

    /**
     * 绘制六边形
     */
    _drawHexagon(cx, cy, radius) {
        const { ctx } = this

        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 2
            const x = cx + radius * Math.cos(angle)
            const y = cy + radius * Math.sin(angle)
            if (i === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
        }
        ctx.closePath()
    }

    /**
     * 绘制单个十字键按钮
     */
    _drawDpadButton(x, y, w, h, label, isPressed) {
        const { ctx, colors } = this
        const radius = 5

        ctx.save()

        // 按下状态偏移
        if (isPressed) {
            ctx.translate(0, 2)
        }

        // 按钮阴影
        if (!isPressed) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
            ctx.shadowBlur = 4
            ctx.shadowOffsetY = 2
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
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
            this._roundRect(x + 2, y + 2, w - 4, h * 0.25, radius - 2)
            ctx.fill()
        }

        // 边框
        ctx.strokeStyle = isPressed ? colors.neonBlue : 'rgba(100, 150, 200, 0.2)'
        ctx.lineWidth = 1
        this._roundRect(x, y, w, h, radius)
        ctx.stroke()

        // 按下时发光
        if (isPressed) {
            ctx.shadowColor = colors.neonBlue
            ctx.shadowBlur = 8
            ctx.strokeStyle = colors.neonBlue
            ctx.lineWidth = 1
            this._roundRect(x, y, w, h, radius)
            ctx.stroke()
            ctx.shadowBlur = 0
        }

        // 标签
        ctx.fillStyle = isPressed ? colors.neonCyan : colors.textPrimary
        ctx.font = `bold ${w * 0.45}px Arial, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, x + w / 2, y + h / 2)

        ctx.restore()
    }

    /**
     * 绘制弧形功能按钮（括号形状）
     */
    _drawArcButton(btn, label, sublabel, baseColor, lightColor, glowColor, isPressed, direction) {
        const { ctx, colors } = this
        const { x, y, width: w, height: h } = btn

        ctx.save()

        // 按下状态偏移
        if (isPressed) {
            ctx.translate(direction === 'left' ? 2 : -2, 0)
        }

        // 弧形路径参数
        const arcRadius = h * 0.8
        const arcCenterX = direction === 'left' ? x + w + arcRadius * 0.3 : x - arcRadius * 0.3
        const arcCenterY = y + h / 2
        const startAngle = direction === 'left' ? Math.PI * 0.65 : Math.PI * 0.35
        const endAngle = direction === 'left' ? Math.PI * 1.35 : -Math.PI * 0.35

        // 按钮阴影
        if (!isPressed) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
            ctx.shadowBlur = 8
            ctx.shadowOffsetX = direction === 'left' ? -3 : 3
        }

        // 绘制弧形按钮背景
        ctx.beginPath()
        ctx.arc(arcCenterX, arcCenterY, arcRadius, startAngle, endAngle, direction === 'right')
        ctx.arc(arcCenterX, arcCenterY, arcRadius * 0.6, endAngle, startAngle, direction === 'left')
        ctx.closePath()

        // 渐变填充
        const gradient = ctx.createLinearGradient(
            direction === 'left' ? x + w : x,
            y,
            direction === 'left' ? x : x + w,
            y
        )
        if (isPressed) {
            gradient.addColorStop(0, baseColor)
            gradient.addColorStop(1, colors.metalDark)
        } else {
            gradient.addColorStop(0, lightColor)
            gradient.addColorStop(0.5, baseColor)
            gradient.addColorStop(1, colors.metalDark)
        }

        ctx.fillStyle = gradient
        ctx.fill()
        ctx.shadowBlur = 0

        // 发光边缘
        ctx.strokeStyle = isPressed ? glowColor : 'rgba(100, 200, 255, 0.2)'
        ctx.lineWidth = isPressed ? 2 : 1
        if (isPressed) {
            ctx.shadowColor = glowColor
            ctx.shadowBlur = 10
        }
        ctx.stroke()
        ctx.shadowBlur = 0

        // 内部装饰线
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(arcCenterX, arcCenterY, arcRadius * 0.75, startAngle, endAngle, direction === 'right')
        ctx.stroke()

        // 标签位置
        const labelX = direction === 'left' ? x + w * 0.4 : x + w * 0.6
        const labelY = y + h / 2

        // 主标签
        ctx.fillStyle = isPressed ? glowColor : colors.textPrimary
        ctx.font = `bold ${h * 0.25}px "Courier New", monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        if (isPressed) {
            ctx.shadowColor = glowColor
            ctx.shadowBlur = 8
        }
        ctx.fillText(label, labelX, labelY)
        ctx.shadowBlur = 0

        // 副标签
        ctx.fillStyle = colors.textSecondary
        ctx.font = `8px "Courier New", monospace`
        ctx.fillText(sublabel, labelX, labelY + h * 0.22)

        ctx.restore()
    }

    /**
     * 绘制暂停按钮（小型机甲风格）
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
        gradient.addColorStop(0, isPressed ? colors.metalDark : colors.metalLight)
        gradient.addColorStop(1, colors.metalDark)

        ctx.fillStyle = gradient
        this._roundRect(x, y, w, h, 4)
        ctx.fill()

        // 边框
        ctx.strokeStyle = isPressed ? colors.neonBlue : 'rgba(100, 200, 255, 0.2)'
        ctx.lineWidth = 1
        this._roundRect(x, y, w, h, 4)
        ctx.stroke()

        // 暂停图标
        ctx.fillStyle = isPressed ? colors.neonCyan : colors.textSecondary
        const barWidth = 2.5
        const barHeight = h * 0.45
        const gap = 3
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

        // 2. 绘制左侧弧形 HOLD 按钮
        this._drawArcButton(
            this.holdBtn,
            'H',
            'HOLD',
            colors.arcHold,
            colors.arcHoldLight,
            colors.arcHoldGlow,
            pressedButtons.has('hold'),
            'left'
        )

        // 3. 绘制中央十字键
        this._drawDpad(pressedButtons)

        // 4. 绘制右侧弧形 DROP 按钮
        this._drawArcButton(
            this.dropBtn,
            '⚡',
            'DROP',
            colors.arcDrop,
            colors.arcDropLight,
            colors.arcDropGlow,
            pressedButtons.has('hardDrop'),
            'right'
        )

        // 5. 绘制暂停按钮
        this._drawPauseButton(pressedButtons.has('pause'))
    }
}
