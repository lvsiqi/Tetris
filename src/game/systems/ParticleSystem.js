import { BLOCK_SIZE, COLORS, COLS, ROWS } from '../config/constants'
import { getRenderColor } from '../utils/BlockBehavior'

class ParticlePool {
    constructor(createFn, maxSize = 500) {
        this.pool = []
        this.createFn = createFn
        this.maxSize = maxSize
    }

    get() {
        if (this.pool.length > 0) {
            const obj = this.pool.pop()
            obj.active = true
            return obj
        }
        const obj = this.createFn()
        obj.active = true
        return obj
    }

    release(obj) {
        if (this.pool.length < this.maxSize) {
            obj.active = false
            this.pool.push(obj)
        }
    }
}

export class ParticleSystem {
    constructor() {
        this.particles = []
        this.shockwaves = []
        this.lockEffects = []
        
        this.MAX_ACTIVE_PARTICLES = 600 // 限制最大活跃粒子数

        // 粒子对象池
        // 修复：池大小应与最大活跃粒子数一致，避免频繁创建销毁
        this.particlePool = new ParticlePool(() => ({
            x: 0, y: 0, vx: 0, vy: 0, life: 0, color: '#fff', size: 0, active: false
        }), this.MAX_ACTIVE_PARTICLES)
        
        this.initLockStrategies()
    }
    
    addParticle(p) {
        if (this.particles.length >= this.MAX_ACTIVE_PARTICLES) {
            // 移除最旧的粒子以腾出空间
            const oldP = this.particles.shift()
            if (oldP) {
                this.particlePool.release(oldP)
            }
        }
        this.particles.push(p)
    }

    initLockStrategies() {
        this.lockStrategies = {
            'jelly': this.drawJellyLock.bind(this),
            'neon': this.drawNeonLock.bind(this),
            'origami': this.drawOrigamiLock.bind(this),
            'glitch': this.drawGlitchLock.bind(this),
            'ink': this.drawInkLock.bind(this),
            'crystal': this.drawCrystalLock.bind(this),
            'pixel': this.drawPixelLock.bind(this),
            'blueprint': this.drawBlueprintLock.bind(this),
            'bubble': this.drawBubbleLock.bind(this),
            'steampunk': this.drawSteampunkLock.bind(this),
            'runes': this.drawRunesLock.bind(this),
            'chalk': this.drawChalkLock.bind(this),
            'ascii': this.drawAsciiLock.bind(this),
            'constellation': this.drawConstellationLock.bind(this),
            'universe': this.drawUniverseLock.bind(this),
            'classic': this.drawClassicLock.bind(this)
        }
    }

    clear() {
        this.particles.forEach(p => this.particlePool.release(p))
        this.particles = []
        this.shockwaves = []
        this.lockEffects = []
    }

    createBlockExplosion(x, y, color) {
        // 炸弹爆炸：更剧烈，四散飞溅
        for (let i = 0; i < 30; i++) {
            const p = this.particlePool.get()
            const speed = Math.random() * 15 + 5
            const angle = Math.random() * Math.PI * 2
            
            p.x = x * BLOCK_SIZE + BLOCK_SIZE / 2
            p.y = y * BLOCK_SIZE + BLOCK_SIZE / 2
            p.vx = Math.cos(angle) * speed
            p.vy = Math.sin(angle) * speed
            p.life = 1.0 + Math.random() * 0.5
            p.color = Math.random() > 0.5 ? '#ffaa00' : '#ffffff'
            p.size = Math.random() * 6 + 3
            p.type = 'normal' // 重置类型
            
            this.addParticle(p)
        }
        
        // 冲击波
        this.shockwaves.push({
            x: x * BLOCK_SIZE + BLOCK_SIZE / 2,
            y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
            radius: 10,
            speed: 15,
            life: 1.0
        })
    }

    createConfetti() {
        // 简单的庆祝彩带
        const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff', '#ffffff'];
        
        // 增加数量：70 -> 80
        for (let i = 0; i < 80; i++) {
            const p = this.particlePool.get()
            
            // 从屏幕上方随机位置落下
            p.x = Math.random() * (COLS * BLOCK_SIZE)
            // 初始位置调整：在游戏区域顶部的 10% 范围内随机生成
            // 确保完全在屏幕内 (y > 0)，且靠近顶部
            p.y = Math.random() * (ROWS * BLOCK_SIZE * 0.1);
            
            p.vx = (Math.random() - 0.5) * 2; // 增加一点初始水平随机速度
            p.vy = Math.random() * 4 + 6; // 基础下落速度增加，让飘落更快
            
            p.life = 4.0 
            
            p.color = colors[Math.floor(Math.random() * colors.length)];
            p.size = Math.random() * 4 + 6 
            
            // 3D 翻转与摆动属性 - 增加随机性
            p.tilt = Math.floor(Math.random() * 10) - 10;
            p.tiltAngleIncremental = (Math.random() * 0.07) + 0.03; // 摆动速度
            p.tiltAngle = Math.random() * Math.PI; // 随机初始相位，防止同步摆动
            
            // 新增：独立的摆动幅度，有的摆得大，有的摆得小
            p.swayAmplitude = Math.random() * 3 + 1; 
            
            p.type = 'confetti' // 标记类型
            
            this.addParticle(p)
        }
    }

    createHardDropTrail(piece, startY, endY) {
        const matrix = piece.matrix;
        const pieceX = piece.x;
        
        // 遍历方块矩阵
        matrix.forEach((row, py) => {
            row.forEach((value, px) => {
                if (value !== 0) {
                    const color = getRenderColor(value);
                    const worldX = (pieceX + px) * BLOCK_SIZE;
                    
                    // 在路径上生成粒子
                    const step = BLOCK_SIZE / 1.5; // 步长
                    const startWorldY = (startY + py) * BLOCK_SIZE;
                    const endWorldY = (endY + py) * BLOCK_SIZE;
                    
                    for (let y = startWorldY; y < endWorldY; y += step) {
                        // 随机生成一些粒子
                        if (Math.random() > 0.4) continue; 

                        const p = this.particlePool.get();
                        p.x = worldX + Math.random() * BLOCK_SIZE;
                        p.y = y + Math.random() * BLOCK_SIZE;
                        p.vx = (Math.random() - 0.5) * 1; // 轻微左右飘动
                        p.vy = -Math.random() * 3 - 1; // 向上飘，模拟尾焰
                        p.life = 0.4 + Math.random() * 0.3; // 短寿命
                        
                        // 彩虹色：随机选择一种鲜艳的颜色
                        const rainbowColors = ['#ff0000', '#ff7f00', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#8b00ff'];
                        p.color = rainbowColors[Math.floor(Math.random() * rainbowColors.length)];
                        
                        p.size = Math.random() * 4 + 2;
                        p.type = 'trail'; 
                        
                        this.addParticle(p);
                    }
                }
            });
        });
    }

    createRowExplosion(y, rowData) {
        // 消除行的特效：横向爆发
        // rowData is array of color indices
        for (let x = 0; x < rowData.length; x++) {
            const colorIndex = rowData[x]
            const color = COLORS[colorIndex] || '#ffffff'
            
            // 增加粒子数量
            for (let i = 0; i < 12; i++) {
                const p = this.particlePool.get()
                p.x = x * BLOCK_SIZE + BLOCK_SIZE / 2
                p.y = y * BLOCK_SIZE + BLOCK_SIZE / 2
                p.vx = (Math.random() - 0.5) * 15
                p.vy = (Math.random() - 1.2) * 10
                p.life = 1.0 + Math.random() * 0.5
                p.color = color
                p.size = Math.random() * 5 + 2
                p.type = 'normal' // 重置类型
                
                this.addParticle(p)
            }
        }
        
        // 添加一道横向闪光
        this.shockwaves.push({
            x: (rowData.length * BLOCK_SIZE) / 2,
            y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
            radius: 10,
            speed: 20, // 快速扩散
            life: 1.0
        })
    }

    addLockEffect(x, y, style = 'classic', color = '#fff') {
        this.lockEffects.push({
            x: x,
            y: y,
            life: 1.0,
            style: style,
            color: color
        })
    }

    update() {
        // Update Particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i]
            
            if (p.type === 'confetti') {
                // 彩带：模拟空气动力学
                p.tiltAngle += p.tiltAngleIncremental;
                
                // 物理运动：
                // 1. 垂直下落：速度随摆动角度变化，模拟纸片切风时的阻力变化
                // 当纸片水平时(cos接近0)，阻力大下落慢；垂直时(cos接近1)，阻力小下落快
                const airResistance = Math.abs(Math.cos(p.tiltAngle));
                p.y += (1 + airResistance + p.vy) * 0.7; 
                
                // 2. 水平摆动：使用独立的摆动幅度
                // 叠加一个缓慢的随机漂移
                p.x += Math.sin(p.tiltAngle) * (p.swayAmplitude || 2) + p.vx;

                // 3. 阻力衰减初始水平速度
                p.vx *= 0.98;

                // 简单的边界检查，防止飘出太远
                if (p.x > COLS * BLOCK_SIZE + 20) p.x = -20;
                if (p.x < -20) p.x = COLS * BLOCK_SIZE + 20;

                p.life -= 0.01 
            } else if (p.type === 'trail') {
                // 尾迹粒子：向上飘，无重力
                p.x += p.vx
                p.y += p.vy
                p.life -= 0.03 // 消失得快一点
            } else {
                // 普通粒子：正常物理
                p.x += p.vx
                p.y += p.vy
                p.vy += 0.8 // 增加重力 (0.5 -> 0.8) 让下落更快
                p.life -= 0.02
                
                // 简单的地面碰撞
                if (p.y > ROWS * BLOCK_SIZE) { // 使用实际高度
                    p.y = ROWS * BLOCK_SIZE
                    p.vy *= -0.5
                }
            }
            
            if (p.life <= 0) {
                this.particlePool.release(p)
                this.particles.splice(i, 1)
            }
        }

        // Update Shockwaves
        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            const wave = this.shockwaves[i]
            wave.radius += wave.speed
            wave.life -= 0.05
            if (wave.life <= 0) {
                this.shockwaves.splice(i, 1)
            }
        }

        // Update Lock Effects
        for (let i = this.lockEffects.length - 1; i >= 0; i--) {
            const effect = this.lockEffects[i]
            effect.life -= 0.02
            if (effect.life <= 0) {
                this.lockEffects.splice(i, 1)
            }
        }
    }

    // 渲染方法供 Renderer 调用
    draw(ctx) {
        this.drawLockEffects(ctx)
        this.drawParticles(ctx)
        this.drawShockwaves(ctx)
    }

    drawLockEffects(ctx) {
        if (this.lockEffects.length === 0) return
        
        ctx.save()
        
        this.lockEffects.forEach(effect => {
            const strategy = this.lockStrategies[effect.style] || this.lockStrategies['classic']
            strategy(ctx, effect)
        })
        
        ctx.restore()
    }

    drawJellyLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE
        
        // Jelly Style: 弹性动画 (Squash and Stretch)
        const t = 1 - alpha // 0 -> 1
        
        // 阻尼振动: sin(t * freq) * decay
        // 产生 "压扁 -> 拉伸 -> 恢复" 的 Q 弹感
        // 调整：减小幅度 (0.4 -> 0.15)，增加一点频率 (15 -> 18) 让回弹更干脆
        const elastic = Math.sin(t * 18) * Math.pow(1 - t, 2) * 0.15
        
        // X轴变宽时Y轴变矮 (体积保持)
        const scaleX = 1 + elastic
        const scaleY = 1 - elastic
        
        const cx = x + BLOCK_SIZE / 2
        const cy = y + BLOCK_SIZE / 2
        
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(scaleX, scaleY)
        
        // 绘制覆盖方块
        // 使用 alpha 让其在动画结束时淡出，露出下方静态层
        ctx.fillStyle = this.hexToRgba(effect.color, alpha)
        
        const size = BLOCK_SIZE - 2
        ctx.beginPath()
        if (ctx.roundRect) {
            ctx.roundRect(-size/2, -size/2, size, size, 6)
        } else {
            ctx.rect(-size/2, -size/2, size, size)
        }
        ctx.fill()
        
        // 高光叠加 - 优化层次感
        // 使用渐变代替纯色覆盖，模拟顶部光源
        const grad = ctx.createLinearGradient(0, -size/2, 0, size/2)
        grad.addColorStop(0, `rgba(255,255,255,${alpha * 0.5})`) // 顶部亮
        grad.addColorStop(0.5, `rgba(255,255,255,0)`) // 中间透明
        grad.addColorStop(1, `rgba(255,255,255,${alpha * 0.1})`) // 底部微弱反光
        
        ctx.fillStyle = grad
        ctx.fill()
        
        // 边框 - 稍微调细一点，更精致
        ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.6})`
        ctx.lineWidth = 1.5
        ctx.stroke()
        
        ctx.restore()
    }

    drawNeonLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Neon Style: 爆闪 + 残影
        ctx.save()
        ctx.globalCompositeOperation = 'lighter' // 叠加发光
        
        // 爆闪：亮度随时间快速衰减
        const flashAlpha = alpha * alpha // 指数衰减，开始亮，后面暗得快
        
        ctx.shadowBlur = 20 * flashAlpha
        ctx.shadowColor = effect.color
        ctx.strokeStyle = `rgba(255, 255, 255, ${flashAlpha})` // 核心白光
        ctx.lineWidth = 3
        
        // 稍微放大一点产生冲击感
        const scale = 1 + (1 - alpha) * 0.2
        const offset = (scale - 1) * BLOCK_SIZE / 2
        
        ctx.strokeRect(x - offset, y - offset, BLOCK_SIZE * scale, BLOCK_SIZE * scale)
        
        ctx.restore()
    }

    drawOrigamiLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Origami Style: 盖章式放大 (Stamp)
        const t = 1 - alpha
        // 瞬间放大然后迅速恢复
        const scale = 1 + Math.sin(t * Math.PI) * 0.15
        
        const cx = x + BLOCK_SIZE / 2
        const cy = y + BLOCK_SIZE / 2
        
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(scale, scale)
        
        // 绘制折纸样式覆盖
        ctx.fillStyle = this.hexToRgba(effect.color, alpha)
        
        // 左上
        ctx.beginPath()
        ctx.moveTo(-BLOCK_SIZE/2, -BLOCK_SIZE/2)
        ctx.lineTo(BLOCK_SIZE/2, -BLOCK_SIZE/2)
        ctx.lineTo(-BLOCK_SIZE/2, BLOCK_SIZE/2)
        ctx.fill()
        
        // 右下 (深色)
        ctx.fillStyle = this.hexToRgba(effect.color, alpha * 0.6)
        ctx.beginPath()
        ctx.moveTo(BLOCK_SIZE/2, -BLOCK_SIZE/2)
        ctx.lineTo(BLOCK_SIZE/2, BLOCK_SIZE/2)
        ctx.lineTo(-BLOCK_SIZE/2, BLOCK_SIZE/2)
        ctx.fill()
        
        ctx.restore()
    }

    drawGlitchLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Glitch Style: 剧烈抖动 + 噪点
        const t = 1 - alpha
        // 随机抖动位移
        const offsetX = (Math.random() - 0.5) * 10 * alpha
        const offsetY = (Math.random() - 0.5) * 5 * alpha
        
        ctx.save()
        ctx.translate(x + offsetX, y + offsetY)
        
        // 绘制 RGB 分离残影
        ctx.globalCompositeOperation = 'screen'
        ctx.fillStyle = 'rgba(255, 0, 0, 0.8)'
        ctx.fillRect(-2, 0, BLOCK_SIZE, BLOCK_SIZE)
        ctx.fillStyle = 'rgba(0, 255, 255, 0.8)'
        ctx.fillRect(2, 0, BLOCK_SIZE, BLOCK_SIZE)
        
        ctx.restore()
    }

    drawInkLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Ink Style: 墨汁溅射 (扩散圆)
        const t = 1 - alpha
        const cx = x + BLOCK_SIZE / 2
        const cy = y + BLOCK_SIZE / 2
        
        ctx.save()
        
        // 核心墨点
        const r = (BLOCK_SIZE / 2) * (1 + t * 0.5)
        ctx.fillStyle = this.hexToRgba(effect.color, alpha)
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.fill()
        
        // 周围溅射的小墨点
        if (t < 0.5) { // 仅在前半段显示溅射
            for(let i=0; i<4; i++) {
                const angle = Math.random() * Math.PI * 2
                const dist = (BLOCK_SIZE/1.5) + t * 20
                const sr = Math.random() * 3
                
                ctx.fillStyle = this.hexToRgba(effect.color, alpha * 0.8)
                ctx.beginPath()
                ctx.arc(cx + Math.cos(angle)*dist, cy + Math.sin(angle)*dist, sr, 0, Math.PI*2)
                ctx.fill()
            }
        }
        
        ctx.restore()
    }

    drawCrystalLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Crystal Style: 十字星芒 (Lens Flare)
        const t = 1 - alpha
        const cx = x + BLOCK_SIZE / 2
        const cy = y + BLOCK_SIZE / 2
        
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        ctx.translate(cx, cy)
        
        // 旋转星芒
        ctx.rotate(t * Math.PI)
        
        // 调整：缩短星芒长度 (原来是 1+t，太长了)
        const size = BLOCK_SIZE * (0.6 + t * 0.4)
        // 调整：降低亮度 alpha -> alpha * 0.4
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.4})`
        
        // 绘制十字
        ctx.beginPath()
        ctx.moveTo(-size, 0); ctx.lineTo(size, 0) // 水平
        ctx.moveTo(0, -size); ctx.lineTo(0, size) // 垂直
        ctx.lineWidth = 2
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.4})`
        ctx.stroke()
        
        // 中心亮斑
        ctx.beginPath()
        ctx.arc(0, 0, 4, 0, Math.PI*2)
        ctx.fill()
        
        ctx.restore()
    }

    drawPixelLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Pixel Style: 像素溶解 (方块分解为小点)
        const t = 1 - alpha
        const pixelSize = BLOCK_SIZE / 4
        
        ctx.fillStyle = effect.color
        
        // 模拟像素散开
        for(let i=0; i<4; i++) {
            for(let j=0; j<4; j++) {
                // 随着时间推移，像素点向四周扩散
                const offsetX = (j - 1.5) * t * 10
                const offsetY = (i - 1.5) * t * 10
                
                // 随机消失
                if (Math.random() > t) {
                    ctx.globalAlpha = alpha
                    ctx.fillRect(
                        x + j*pixelSize + offsetX, 
                        y + i*pixelSize + offsetY, 
                        pixelSize, pixelSize
                    )
                }
            }
        }
    }

    drawBlueprintLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Blueprint Style: 扫描线 (水平线扫过)
        const t = 1 - alpha
        
        ctx.save()
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
        ctx.lineWidth = 2
        
        // 扫描线位置
        const scanY = y + t * BLOCK_SIZE
        
        ctx.beginPath()
        ctx.moveTo(x, scanY)
        ctx.lineTo(x + BLOCK_SIZE, scanY)
        ctx.stroke()
        
        // 扫描后的高亮区域
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'
        ctx.fillRect(x, y, BLOCK_SIZE, t * BLOCK_SIZE)
        
        ctx.restore()
    }

    drawBubbleLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Bubble Style: 气泡破裂 (波纹)
        // 调整：降低亮度和线条粗细，更柔和
        const t = 1 - alpha
        const cx = x + BLOCK_SIZE / 2
        const cy = y + BLOCK_SIZE / 2
        
        ctx.save()
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)' // 降低亮度 0.8 -> 0.4
        ctx.lineWidth = 1.5 * alpha // 变细 2 -> 1.5
        
        // 扩散圆环
        // 调整：减小扩散范围 (1 + t) -> (1 + t * 0.5)
        ctx.beginPath()
        ctx.arc(cx, cy, (BLOCK_SIZE/2) * (1 + t * 0.5), 0, Math.PI * 2)
        ctx.stroke()
        
        // 几个小气泡飞出
        if (t < 0.5) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.3)' // 降低亮度 0.6 -> 0.3
            ctx.beginPath()
            // 调整：减小飞出距离
            ctx.arc(cx - 3 - t*5, cy - 3 - t*5, 2, 0, Math.PI*2)
            ctx.arc(cx + 3 + t*5, cy - 5 - t*8, 3, 0, Math.PI*2)
            ctx.fill()
        }
        
        ctx.restore()
    }

    drawSteampunkLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Steampunk Style: 蒸汽喷射 (向上飘的烟雾)
        // 调整：降低不透明度，让蒸汽更淡，不遮挡视线
        const t = 1 - alpha
        
        ctx.save()
        // 降低 alpha 倍率从 0.6 -> 0.3，颜色稍微偏白一点
        ctx.fillStyle = `rgba(240, 240, 240, ${alpha * 0.3})`
        
        // 绘制几个圆形模拟烟雾团
        const puffCount = 3
        for(let i=0; i<puffCount; i++) {
            const px = x + BLOCK_SIZE/2 + (Math.random()-0.5) * 10
            const py = y + BLOCK_SIZE/2 - t * 15 - i*4 // 稍微减慢上升速度
            const r = 4 + t * 8 // 稍微减小半径
            
            ctx.beginPath()
            ctx.arc(px, py, r, 0, Math.PI*2)
            ctx.fill()
        }
        
        ctx.restore()
    }

    drawRunesLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Runes Style: 魔法激活 (符文闪光上升)
        // 调整：降低整体亮度和线条粗细，减少晃眼感
        const t = 1 - alpha
        const cx = x + BLOCK_SIZE / 2
        const cy = y + BLOCK_SIZE / 2
        
        ctx.save()
        ctx.strokeStyle = effect.color
        ctx.lineWidth = 1.5 // 变细 2 -> 1.5
        ctx.globalAlpha = alpha * 0.5 // 大幅降低不透明度 1.0 -> 0.5
        
        // 符文符号上升
        const lift = t * 10 // 减慢上升幅度 15 -> 10
        
        ctx.beginPath()
        // 简单的魔法阵圆圈
        ctx.arc(cx, cy - lift, BLOCK_SIZE/3, 0, Math.PI*2)
        ctx.stroke()
        
        // 内部符号
        ctx.beginPath()
        ctx.moveTo(cx, cy - lift - BLOCK_SIZE/3)
        ctx.lineTo(cx, cy - lift + BLOCK_SIZE/3)
        ctx.moveTo(cx - BLOCK_SIZE/3, cy - lift)
        ctx.lineTo(cx + BLOCK_SIZE/3, cy - lift)
        ctx.stroke()
        
        ctx.restore()
    }

    drawChalkLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Chalk Style: 粉笔灰 (白色粉尘)
        const t = 1 - alpha
        
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
        
        // 随机散落的粉尘点
        for(let i=0; i<5; i++) {
            const px = x + BLOCK_SIZE/2 + (Math.random()-0.5) * BLOCK_SIZE * 1.5 * t
            const py = y + BLOCK_SIZE/2 + (Math.random()-0.5) * BLOCK_SIZE * 1.5 * t
            const size = Math.random() * 2
            
            ctx.fillRect(px, py, size, size)
        }
    }

    drawAsciiLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // ASCII Style: 字符闪动 (0/1 向上飘)
        const t = 1 - alpha
        
        ctx.fillStyle = '#0f0'
        ctx.font = '12px monospace'
        ctx.globalAlpha = alpha
        
        const char = Math.random() > 0.5 ? '1' : '0'
        ctx.fillText(char, x + BLOCK_SIZE/2, y + BLOCK_SIZE/2 - t * 20)
    }

    drawConstellationLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Constellation Style: 星光连线 (闪烁)
        const t = 1 - alpha
        const cx = x + BLOCK_SIZE / 2
        const cy = y + BLOCK_SIZE / 2
        
        ctx.save()
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`
        ctx.lineWidth = 1
        
        // 十字星光闪烁
        // 调整：大幅缩短星光长度 0.8 -> 0.4
        const len = BLOCK_SIZE * 0.4 * (1 - t) 
        ctx.beginPath()
        ctx.moveTo(cx - len, cy); ctx.lineTo(cx + len, cy)
        ctx.moveTo(cx, cy - len); ctx.lineTo(cx, cy + len)
        ctx.stroke()
        
        ctx.restore()
    }

    drawUniverseLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Universe Style: 奇点爆发 (Singularity)
        // 调整：极度柔和，半透明暗紫色收缩，无描边，无纯黑
        const t = 1 - alpha
        const cx = x + BLOCK_SIZE / 2
        const cy = y + BLOCK_SIZE / 2
        
        ctx.save()
        
        // 核心坍缩
        if (t < 0.8) {
            // 使用半透明的深紫色，而不是纯黑，避免视觉突兀
            ctx.fillStyle = `rgba(30, 0, 50, ${alpha * 0.5})`
            ctx.beginPath()
            // 尺寸从 0.6 倍方块大小缩小到 0
            ctx.arc(cx, cy, (BLOCK_SIZE * 0.6) * (1 - t/0.8), 0, Math.PI*2)
            ctx.fill()
            
            // 移除所有描边
        }
        
        ctx.restore()
    }

    drawParticles(ctx) {
        if (this.particles.length === 0) return

        ctx.save()
        // 混合模式，让粒子发光
        ctx.globalCompositeOperation = 'lighter' 
        
        this.particles.forEach(p => {
            ctx.globalAlpha = Math.min(p.life, 1.0)
            ctx.fillStyle = p.color
            
            const size = p.size || 4
            
            // Optimization: Use setTransform instead of save/restore for better performance
            // Note: This assumes the parent context has identity transform, which is true for this game engine
            
            if (p.type === 'confetti') {
                // 彩带：模拟 3D 翻转
                const length = p.size;
                const width = (p.size * 0.3) * Math.abs(Math.cos(p.tiltAngle)); 
                
                ctx.translate(p.x, p.y);
                ctx.rotate(p.tiltAngle); 
                
                ctx.fillRect(-width / 2, -length / 2, width, length);
                
                // Reset transform
                ctx.setTransform(1, 0, 0, 1, 0, 0);
            } else if (p.type === 'trail') {
                // 尾迹粒子：简单的圆形或矩形，不旋转
                // No rotation needed, just draw at position
                ctx.fillRect(p.x - size/2, p.y - size/2, size, size)
            } else {
                // 普通粒子：旋转的方块
                ctx.translate(p.x, p.y)
                ctx.rotate(p.life * 10) 
                ctx.fillRect(-size/2, -size/2, size, size)
                
                // Reset transform
                ctx.setTransform(1, 0, 0, 1, 0, 0);
            }
        })
        ctx.restore()
    }

    drawClassicLock(ctx, effect) {
        const alpha = Math.max(0, effect.life)
        const x = effect.x * BLOCK_SIZE
        const y = effect.y * BLOCK_SIZE

        // Classic Style
        ctx.globalCompositeOperation = 'lighter'
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.25})`
        ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE)
        
        const scale = 1 + (1 - alpha) * 0.4
        const offset = (scale - 1) * BLOCK_SIZE / 2
        
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`
        ctx.lineWidth = 2
        ctx.strokeRect(x - offset, y - offset, BLOCK_SIZE * scale, BLOCK_SIZE * scale)
        ctx.globalCompositeOperation = 'source-over'
    }

    hexToRgba(hex, alpha) {
        let r = 255, g = 255, b = 255
        if (hex && hex.startsWith('#')) {
            const h = hex.slice(1)
            if (h.length === 3) {
                r = parseInt(h[0] + h[0], 16)
                g = parseInt(h[1] + h[1], 16)
                b = parseInt(h[2] + h[2], 16)
            } else if (h.length === 6) {
                r = parseInt(h.slice(0, 2), 16)
                g = parseInt(h.slice(2, 4), 16)
                b = parseInt(h.slice(4, 6), 16)
            }
        }
        return `rgba(${r}, ${g}, ${b}, ${alpha})`
    }

    drawParticles(ctx) {
        if (this.particles.length === 0) return

        ctx.save()
        // 混合模式，让粒子发光
        ctx.globalCompositeOperation = 'lighter' 
        
        this.particles.forEach(p => {
            ctx.globalAlpha = Math.min(p.life, 1.0)
            ctx.fillStyle = p.color
            
            const size = p.size || 4
            
            // 保存当前状态以便进行变换
            ctx.save()
            
            if (p.type === 'confetti') {
                // 彩带：模拟 3D 翻转
                // 长条形：长度固定，宽度随旋转变化 (绕长轴旋转)
                const length = p.size;
                const width = (p.size * 0.3) * Math.abs(Math.cos(p.tiltAngle)); 
                
                ctx.translate(p.x, p.y);
                ctx.rotate(p.tiltAngle); // 整体旋转
                
                ctx.fillRect(-width / 2, -length / 2, width, length);
            } else if (p.type === 'trail') {
                ctx.translate(p.x, p.y)
                // 尾迹粒子：简单的圆形或矩形，不旋转
                ctx.fillRect(-size/2, -size/2, size, size)
            } else {
                ctx.translate(p.x, p.y)
                // 普通粒子：旋转的方块
                ctx.rotate(p.life * 10) 
                ctx.fillRect(-size/2, -size/2, size, size)
            }
            
            ctx.restore()
        })
        ctx.restore()
    }

    drawShockwaves(ctx) {
        if (this.shockwaves.length === 0) return

        ctx.save()
        ctx.lineWidth = 3
        this.shockwaves.forEach(wave => {
            ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0, wave.life)})`
            ctx.beginPath()
            ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2)
            ctx.stroke()
        })
        ctx.restore()
    }
}
