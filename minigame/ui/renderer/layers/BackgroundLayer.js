/**
 * BackgroundLayer - 动态星空背景层 (Layer 1)
 *
 * 视觉风格：深邃的宇宙星空
 * 更新频率：低频（星星闪烁动画）
 *
 * 特性：
 * 1. 深色渐变背景（从深蓝到深紫）
 * 2. 随机生成的星星（大小、亮度不同）
 * 3. 星星缓慢闪烁动画
 * 4. 偶尔的流星效果
 */

export class BackgroundLayer {
    constructor(canvas, layout, dpr) {
        this.canvas = canvas
        this.ctx = canvas.getContext('2d')
        this.layout = layout
        this.dpr = dpr

        // 缩放 context
        this.ctx.scale(dpr, dpr)

        // 逻辑尺寸
        this.width = layout.screenWidth
        this.height = layout.screenHeight

        // 星星数据
        this.stars = []
        this.shootingStars = []

        // 初始化星星
        this._generateStars()

        // 背景已绘制标记
        this.backgroundDrawn = false

        // 动画时间累计
        this.time = 0
    }

    /**
     * 生成星星数据
     */
    _generateStars() {
        const starCount = Math.floor(this.width * this.height / 3000)  // 根据屏幕大小调整数量

        for (let i = 0; i < starCount; i++) {
            this.stars.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                size: Math.random() * 2 + 0.5,      // 0.5 - 2.5
                brightness: Math.random(),           // 0 - 1
                twinkleSpeed: Math.random() * 0.02 + 0.005, // 闪烁速度
                twinklePhase: Math.random() * Math.PI * 2,  // 初始相位
                color: this._getStarColor()
            })
        }
    }

    /**
     * 获取星星颜色（白色为主，偶尔带淡蓝或淡黄）
     */
    _getStarColor() {
        const rand = Math.random()
        if (rand < 0.7) {
            return '#ffffff'  // 白色
        } else if (rand < 0.85) {
            return '#aaccff'  // 淡蓝
        } else if (rand < 0.95) {
            return '#ffffaa'  // 淡黄
        } else {
            return '#ffaaaa'  // 淡红（稀有）
        }
    }

    /**
     * 绘制渐变背景（只绘制一次）
     */
    _drawGradientBackground() {
        const { ctx, width, height } = this

        // 创建径向渐变（从中心向外扩散）
        const gradient = ctx.createRadialGradient(
            width / 2, height / 3, 0,           // 内圆心（偏上）
            width / 2, height / 2, height * 0.8 // 外圆
        )

        // 深邃的宇宙色调
        gradient.addColorStop(0, '#0a0a1a')     // 中心：深蓝黑
        gradient.addColorStop(0.3, '#0d0d20')   // 深紫蓝
        gradient.addColorStop(0.6, '#0a0815')   // 深紫
        gradient.addColorStop(1, '#050508')     // 边缘：纯黑

        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, width, height)

        // 添加一些星云效果（半透明的色块）
        this._drawNebula()
    }

    /**
     * 绘制星云效果
     */
    _drawNebula() {
        const { ctx, width, height } = this

        // 随机生成几个星云区域
        const nebulaCount = 3
        for (let i = 0; i < nebulaCount; i++) {
            const x = Math.random() * width
            const y = Math.random() * height
            const radius = Math.random() * 150 + 100

            const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)

            // 随机选择星云颜色
            const colors = [
                ['rgba(100, 50, 150, 0.03)', 'rgba(100, 50, 150, 0)'],   // 紫色
                ['rgba(50, 100, 150, 0.03)', 'rgba(50, 100, 150, 0)'],   // 蓝色
                ['rgba(150, 50, 100, 0.02)', 'rgba(150, 50, 100, 0)'],   // 粉色
            ]
            const colorPair = colors[Math.floor(Math.random() * colors.length)]

            gradient.addColorStop(0, colorPair[0])
            gradient.addColorStop(1, colorPair[1])

            ctx.fillStyle = gradient
            ctx.fillRect(0, 0, width, height)
        }
    }

    /**
     * 绘制星星
     */
    _drawStars() {
        const { ctx, stars, time } = this

        stars.forEach(star => {
            // 计算当前亮度（闪烁效果）
            const twinkle = Math.sin(time * star.twinkleSpeed + star.twinklePhase)
            const currentBrightness = 0.3 + (twinkle + 1) / 2 * 0.7 * star.brightness

            ctx.save()
            ctx.globalAlpha = currentBrightness

            // 较大的星星绘制光晕
            if (star.size > 1.5) {
                const glowGradient = ctx.createRadialGradient(
                    star.x, star.y, 0,
                    star.x, star.y, star.size * 3
                )
                glowGradient.addColorStop(0, star.color)
                glowGradient.addColorStop(0.5, star.color.replace('ff', '44'))
                glowGradient.addColorStop(1, 'transparent')

                ctx.fillStyle = glowGradient
                ctx.beginPath()
                ctx.arc(star.x, star.y, star.size * 3, 0, Math.PI * 2)
                ctx.fill()
            }

            // 绘制星星核心
            ctx.fillStyle = star.color
            ctx.beginPath()
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2)
            ctx.fill()

            ctx.restore()
        })
    }

    /**
     * 创建流星
     */
    _createShootingStar() {
        // 10% 概率在每次更新时创建流星
        if (Math.random() > 0.002) return
        if (this.shootingStars.length >= 2) return  // 最多同时2个流星

        this.shootingStars.push({
            x: Math.random() * this.width * 0.8,
            y: Math.random() * this.height * 0.3,
            length: Math.random() * 80 + 40,
            speed: Math.random() * 15 + 10,
            angle: Math.PI / 4 + Math.random() * 0.3,  // 向右下方
            life: 1.0
        })
    }

    /**
     * 更新并绘制流星
     */
    _updateShootingStars(deltaTime) {
        const { ctx, shootingStars } = this

        for (let i = shootingStars.length - 1; i >= 0; i--) {
            const star = shootingStars[i]

            // 更新位置
            star.x += Math.cos(star.angle) * star.speed
            star.y += Math.sin(star.angle) * star.speed
            star.life -= 0.02

            if (star.life <= 0 || star.x > this.width || star.y > this.height) {
                shootingStars.splice(i, 1)
                continue
            }

            // 绘制流星
            ctx.save()
            ctx.globalAlpha = star.life

            const gradient = ctx.createLinearGradient(
                star.x, star.y,
                star.x - Math.cos(star.angle) * star.length,
                star.y - Math.sin(star.angle) * star.length
            )
            gradient.addColorStop(0, '#ffffff')
            gradient.addColorStop(0.3, '#aaddff')
            gradient.addColorStop(1, 'transparent')

            ctx.strokeStyle = gradient
            ctx.lineWidth = 2
            ctx.lineCap = 'round'

            ctx.beginPath()
            ctx.moveTo(star.x, star.y)
            ctx.lineTo(
                star.x - Math.cos(star.angle) * star.length,
                star.y - Math.sin(star.angle) * star.length
            )
            ctx.stroke()

            ctx.restore()
        }
    }

    /**
     * 渲染背景
     */
    render() {
        const { ctx, width, height } = this

        // 绘制静态背景（渐变 + 星云）
        this._drawGradientBackground()
        this.backgroundDrawn = true

        // 绘制星星
        this._drawStars()
    }

    /**
     * 更新动画（闪烁、流星）
     * @param {number} deltaTime - 距离上次更新的时间（ms）
     */
    update(deltaTime) {
        this.time += deltaTime

        // 每隔一段时间重绘（降低频率以节省性能）
        // 星星闪烁通过 time 变量控制，不需要每帧重绘
        // 只有在有流星时才需要重绘

        this._createShootingStar()

        if (this.shootingStars.length > 0) {
            // 有流星时重绘
            this.render()
            this._updateShootingStars(deltaTime)
        } else if (this.time % 500 < deltaTime) {
            // 每 500ms 更新一次星星闪烁
            const { ctx, width, height } = this
            ctx.clearRect(0, 0, width, height)
            this._drawGradientBackground()
            this._drawStars()
        }
    }
}
