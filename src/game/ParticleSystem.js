import { BLOCK_SIZE, COLORS, COLS, ROWS } from './constants'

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
        
        // 粒子对象池
        this.particlePool = new ParticlePool(() => ({
            x: 0, y: 0, vx: 0, vy: 0, life: 0, color: '#fff', size: 0, active: false
        }))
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
            
            this.particles.push(p)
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
            
            this.particles.push(p)
        }
    }

    createHardDropTrail(piece, startY, endY) {
        const matrix = piece.matrix;
        const pieceX = piece.x;
        
        // 遍历方块矩阵
        matrix.forEach((row, py) => {
            row.forEach((value, px) => {
                if (value !== 0) {
                    const color = COLORS[value];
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
                        
                        this.particles.push(p);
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
                
                this.particles.push(p)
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
            const alpha = Math.max(0, effect.life)
            const x = effect.x * BLOCK_SIZE
            const y = effect.y * BLOCK_SIZE
            
            if (effect.style === 'jelly') {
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
                
            } else if (effect.style === 'neon') {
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

            } else if (effect.style === 'origami') {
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

            } else {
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
        })
        
        ctx.restore()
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
