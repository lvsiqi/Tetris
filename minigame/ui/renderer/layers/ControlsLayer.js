import { getControllerConfig } from '../../../game/config/uiConfig'

/**
 * ControlsLayer - 底部控制层 (Layer 5)
 * 
 * 双模式控制器：
 * 1. Apple Mode: 极简拟态风格 (默认)
 * 2. Mecha Mode: 科幻机械风格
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

        // 状态
        this.styleMode = 'apple' // 'apple' | 'mecha'
        this.activeKey = null    // 当前按下的动作

        // 计算 UI 配置
        this._updateUIConfig()
    }

    _updateUIConfig() {
        if (this.layout.controlsCenter) {
            const { x, y, availableWidth } = this.layout.controlsCenter
            // 转换为本地坐标 (相对于 ControlsLayer Canvas 左上角)
            const localY = y - this.layout.controls.y
            
            // 计算缩放 (保持与 InputController 一致)
            const baseSize = 280
            let scale = 1.0
            
            if (availableWidth) {
                scale = (availableWidth * 0.9) / baseSize
            } else {
                scale = Math.min(this.layout.screenWidth / 375, 1.0) * 0.6
            }
            
            scale = Math.max(0.5, Math.min(scale, 1.0))
            
            this.uiConfig = getControllerConfig(x, localY, scale)
        }
    }

    /**
     * 切换样式模式
     */
    setStyleMode(mode) {
        if (this.styleMode !== mode) {
            this.styleMode = mode
            this.render()
        }
    }

    /**
     * 设置按钮按下状态
     */
    setButtonPressed(action, isPressed) {
        if (isPressed) {
            this.activeKey = action
        } else if (this.activeKey === action) {
            this.activeKey = null
        }
        this.render()
    }

    /**
     * 渲染入口
     * @param {Set} pressedButtons - 当前按下的按钮集合
     */
    render(pressedButtons = new Set()) {
        const { ctx, width, height } = this
        ctx.clearRect(0, 0, width, height)

        // 1. 绘制外部按钮 (Hold, HardDrop)
        this.renderExternalButtons(pressedButtons)

        if (!this.uiConfig) return

        // 2. 绘制中间控制器
        if (this.styleMode === 'mecha') {
            this.renderMechaMode(pressedButtons)
        } else {
            this.renderAppleMode(pressedButtons)
        }

        this.renderCenterBtn(pressedButtons)
    }

    /**
     * 绘制外部按钮 (Hold, HardDrop)
     */
    renderExternalButtons(pressedButtons) {
        const { holdButton, dropButton } = this.layout
        
        if (holdButton) {
            // 转换 Y 坐标到 Layer 本地坐标
            const localY = holdButton.y - this.layout.controls.y
            // 左侧 Hold 按钮：绘制左括号样式
            this._drawBracketButton(holdButton.x, localY, holdButton.radius, 'hold', 'H', 'left', pressedButtons)
        }

        if (dropButton) {
            const localY = dropButton.y - this.layout.controls.y
            // 右侧 Drop 按钮：绘制右括号样式
            this._drawBracketButton(dropButton.x, localY, dropButton.radius, 'hardDrop', '⇩', 'right', pressedButtons)
        }
    }

    /**
     * 绘制括号样式按钮
     * @param {string} type - 'left' | 'right'
     */
    _drawBracketButton(x, y, r, action, label, type, pressedButtons) {
        const { ctx } = this
        const isPressed = pressedButtons.has(action)
        
        ctx.save()
        
        // 绘制括号背景
        ctx.beginPath()
        
        // 括号的角度范围
        // 左括号 ( : 135度 到 225度 (0.75PI - 1.25PI)
        // 右括号 ) : -45度 到 45度 (-0.25PI - 0.25PI)
        const startAngle = type === 'left' ? Math.PI * 0.7 : -Math.PI * 0.3
        const endAngle = type === 'left' ? Math.PI * 1.3 : Math.PI * 0.3
        
        // 稍微偏移圆心，让括号看起来更像是在包围中间
        // 左括号向右偏，右括号向左偏
        const offset = type === 'left' ? r * 0.8 : -r * 0.8
        const drawX = x + offset
        
        // 绘制弧形
        ctx.arc(drawX, y, r * 1.8, startAngle, endAngle)
        
        ctx.lineCap = 'round'
        ctx.lineWidth = isPressed ? 10 : 8
        
        if (this.styleMode === 'apple') {
            ctx.strokeStyle = isPressed ? '#0a84ff' : '#3a3a3c'
            // 增加阴影增加立体感
            if (!isPressed) {
                ctx.shadowColor = '#1c1c1e'
                ctx.shadowBlur = 8
                ctx.shadowOffsetY = 4
                ctx.shadowOffsetX = 2
            }
        } else {
            ctx.strokeStyle = isPressed ? '#ff9500' : '#3f4148'
            // 机甲风格增加发光
            if (isPressed) {
                ctx.shadowColor = '#ff9500'
                ctx.shadowBlur = 10
            }
        }
        
        ctx.stroke()
        
        // 绘制文字/图标
        // 文字位置放在括号内侧
        const textX = type === 'left' ? drawX - r * 1.0 : drawX + r * 1.0
        
        ctx.fillStyle = (this.styleMode === 'apple') ? '#8e8e93' : 'rgba(255, 255, 255, 0.7)'
        if (isPressed) {
             ctx.fillStyle = (this.styleMode === 'apple') ? '#0a84ff' : '#ff9500'
        }
        
        ctx.font = `bold ${r * 0.9}px sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, textX, y)
        
        ctx.restore()
    }

    // ==========================================
    // 🍏 模式 A: Apple Neumorphism (极简立体)
    // ==========================================
    renderAppleMode(pressedButtons) {
        const { ctx, uiConfig } = this
        const { cx, cy, apple } = uiConfig

        // 1. 绘制底座凹槽
        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, apple.outerR + 10 * uiConfig.scale, 0, Math.PI*2)
        ctx.fillStyle = apple.bg
        ctx.fill()
        ctx.restore()

        // 2. 绘制四个扇形按钮
        this.drawSoftSector('rotate', -Math.PI*0.75, -Math.PI*0.25, '▲', pressedButtons)
        this.drawSoftSector('moveRight', -Math.PI*0.25, Math.PI*0.25, '▶', pressedButtons)
        this.drawSoftSector('softDrop', Math.PI*0.25, Math.PI*0.75, '▼', pressedButtons)
        this.drawSoftSector('moveLeft', Math.PI*0.75, Math.PI*1.25, '◀', pressedButtons)
    }

    drawSoftSector(action, start, end, icon, pressedButtons) {
        const { ctx, uiConfig } = this
        const { cx, cy, apple } = uiConfig
        const isActive = pressedButtons.has(action)

        const R = apple.outerR
        const r = apple.innerR + apple.gap

        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, R, start, end)
        ctx.arc(cx, cy, r, end, start, true)
        ctx.closePath()
        
        ctx.fillStyle = apple.bg

        if (!isActive) {
            // == 凸起效果 ==
            // Pass 1: 左上高光
            ctx.shadowColor = apple.shadowLight
            ctx.shadowBlur = 10 * uiConfig.scale
            ctx.shadowOffsetX = -3 * uiConfig.scale
            ctx.shadowOffsetY = -3 * uiConfig.scale
            ctx.fill()

            // Pass 2: 右下阴影
            ctx.shadowColor = apple.shadowDark
            ctx.shadowBlur = 10 * uiConfig.scale
            ctx.shadowOffsetX = 3 * uiConfig.scale
            ctx.shadowOffsetY = 3 * uiConfig.scale
            ctx.fill()
        } else {
            // == 凹陷效果 (Dark Mode) ==
            ctx.fillStyle = '#242426'
            ctx.strokeStyle = 'rgba(0,0,0,0.3)'
            ctx.lineWidth = 2
            ctx.stroke()
            ctx.shadowColor = 'transparent'
            ctx.fill()
        }

        // 绘制图标
        const mid = (start + end) / 2
        const dist = (R + r) / 2
        const tx = cx + Math.cos(mid) * dist
        const ty = cy + Math.sin(mid) * dist

        ctx.fillStyle = isActive ? apple.accent : apple.text
        ctx.font = `${20 * uiConfig.scale}px sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(icon, tx, ty)
        
        ctx.restore()
    }

    // ==========================================
    // 🤖 模式 B: Mecha Industrial (科幻切角)
    // ==========================================
    renderMechaMode(pressedButtons) {
        const { ctx } = this
        
        ctx.save()
        
        // 绘制十字键
        this.drawChamferBtn('rotate', 0, -1, pressedButtons)    // UP
        this.drawChamferBtn('softDrop', 0, 1, pressedButtons)   // DOWN
        this.drawChamferBtn('moveLeft', -1, 0, pressedButtons)  // LEFT
        this.drawChamferBtn('moveRight', 1, 0, pressedButtons)  // RIGHT

        // 绘制四角功能键
        this.drawCornerPanel('rotateLeft', -1, -1, '↺', pressedButtons)
        this.drawCornerPanel('rotate', 1, -1, '↻', pressedButtons) // 右上角也是旋转(顺时针)
        // 下方两个按钮改为切换主题
        this.drawCornerPanel('prevTheme', -1, 1, '←', pressedButtons)
        this.drawCornerPanel('nextTheme', 1, 1, '→', pressedButtons)

        ctx.restore()
    }

    drawChamferBtn(action, dx, dy, pressedButtons) {
        const { ctx, uiConfig } = this
        const { cx, cy, mecha, scale } = uiConfig
        const isActive = pressedButtons.has(action)

        const w = 70 * scale
        const h = 90 * scale
        const gap = 60 * scale
        
        let x = cx + dx * (gap + h/2 - 10 * scale)
        let y = cy + dy * (gap + h/2 - 10 * scale)

        // 如果是左右，交换宽高
        let rw = (dx !== 0) ? h : w
        let rh = (dx !== 0) ? w : h

        ctx.save()
        this.pathChamferRect(x - rw/2, y - rh/2, rw, rh, 10 * scale)

        if (isActive) {
            ctx.fillStyle = mecha.accent
            ctx.shadowColor = mecha.accent
            ctx.shadowBlur = 20 * scale
        } else {
            ctx.fillStyle = mecha.panel
            ctx.strokeStyle = mecha.stroke
            ctx.lineWidth = 2
            ctx.stroke()
        }
        ctx.fill()

        // 装饰线
        ctx.beginPath()
        ctx.moveTo(x - rw/2 + 10 * scale, y)
        ctx.lineTo(x + rw/2 - 10 * scale, y)
        ctx.strokeStyle = isActive ? '#fff' : 'rgba(255,255,255,0.1)'
        ctx.lineWidth = 2
        ctx.stroke()

        // 图标
        let icon = ''
        if(action === 'rotate') icon='▲'
        if(action === 'softDrop') icon='▼'
        if(action === 'moveLeft') icon='◀'
        if(action === 'moveRight') icon='▶'
        
        ctx.fillStyle = isActive ? '#000' : mecha.text
        ctx.font = `${16 * scale}px monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(icon, x, y + (action==='rotate'?-5: action==='softDrop'?5:0))

        ctx.restore()
    }

    drawCornerPanel(action, dx, dy, label, pressedButtons) {
        const { ctx, uiConfig } = this
        const { cx, cy, mecha, scale } = uiConfig
        const isActive = pressedButtons.has(action)

        const size = 60 * scale
        const offset = 90 * scale
        
        const x = cx + dx * offset
        const y = cy + dy * offset

        ctx.save()
        this.pathChamferRect(x - size/2, y - size/2, size, size, 15 * scale)

        ctx.fillStyle = isActive ? 'rgba(255, 149, 0, 0.2)' : '#202124'
        ctx.fill()
        
        ctx.strokeStyle = isActive ? mecha.accent : mecha.stroke
        ctx.lineWidth = isActive ? 2 : 1
        ctx.stroke()

        // 螺丝钉装饰
        ctx.fillStyle = '#111'
        const d = size/2 - 6 * scale
        ;[[-1,-1], [1,-1], [-1,1], [1,1]].forEach(p => {
            if (Math.abs(p[0]*d) + Math.abs(p[1]*d) < size) {
                ctx.beginPath()
                ctx.arc(x + p[0]*d, y + p[1]*d, 2 * scale, 0, Math.PI*2)
                ctx.fill()
            }
        })

        // 文字
        ctx.fillStyle = isActive ? mecha.accent : '#555'
        ctx.font = `bold ${18 * scale}px monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(label, x, y)

        if (isActive) {
            ctx.shadowColor = mecha.accent
            ctx.shadowBlur = 10 * scale
            ctx.stroke()
        }

        ctx.restore()
    }

    pathChamferRect(x, y, w, h, r) {
        const ctx = this.ctx
        ctx.beginPath()
        ctx.moveTo(x + r, y)
        ctx.lineTo(x + w - r, y)
        ctx.lineTo(x + w, y + r)
        ctx.lineTo(x + w, y + h - r)
        ctx.lineTo(x + w - r, y + h)
        ctx.lineTo(x + r, y + h)
        ctx.lineTo(x, y + h - r)
        ctx.lineTo(x, y + r)
        ctx.closePath()
    }

    // ==========================================
    // 🔘 中心切换按钮
    // ==========================================
    renderCenterBtn(pressedButtons) {
        const { ctx, uiConfig, styleMode } = this
        const { cx, cy, apple, mecha, scale } = uiConfig
        const clicked = pressedButtons.has('CENTER_SWITCH')
        const r = 45 * scale

        ctx.save()
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI*2)

        if (styleMode === 'apple') {
            // Apple Style
            ctx.fillStyle = apple.bg
            if (!clicked) {
                ctx.shadowColor = apple.shadowLight
                ctx.shadowBlur = 12 * scale; ctx.shadowOffsetX = -4 * scale; ctx.shadowOffsetY = -4 * scale
                ctx.fill()
                ctx.shadowColor = apple.shadowDark
                ctx.shadowBlur = 12 * scale; ctx.shadowOffsetX = 4 * scale; ctx.shadowOffsetY = 4 * scale
                ctx.fill()
            } else {
                ctx.fillStyle = '#d1d6df'
                ctx.fill()
            }
            ctx.fillStyle = '#888'
            ctx.font = `${12 * scale}px sans-serif`
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText("MODE", cx, cy)

        } else {
            // Mecha Style
            ctx.fillStyle = '#1a1a1a'
            ctx.fill()
            ctx.strokeStyle = mecha.stroke
            ctx.lineWidth = 3
            ctx.stroke()

            ctx.beginPath()
            ctx.arc(cx, cy, r - 10 * scale, 0, Math.PI*2)
            ctx.strokeStyle = clicked ? '#fff' : mecha.accent
            ctx.lineWidth = 2
            ctx.shadowColor = mecha.accent
            ctx.shadowBlur = 20 * scale
            ctx.stroke()

            ctx.fillStyle = clicked ? '#fff' : mecha.accent
            ctx.shadowBlur = 0
            ctx.font = `bold ${12 * scale}px monospace`
            ctx.textAlign = 'center'
            ctx.textBaseline = 'middle'
            ctx.fillText("SYSTEM", cx, cy)
        }
        ctx.restore()
    }
}