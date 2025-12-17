import { BLOCK_SIZE, COLORS, COLS, ROWS } from '../config/constants'
import { MAX_ACTIVE_PARTICLES, EXPLOSION_PARTICLE_COUNT } from '../config/config'
import { getRenderColor } from '../utils/BlockBehavior'
import { drawClassicLock } from '../themes/classic'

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
        // 池大小与最大活跃粒子数一致，避免频繁创建销毁
        this.particlePool = new ParticlePool(() => ({
            x: 0, y: 0, vx: 0, vy: 0, life: 0, color: '#fff', size: 0, active: false
        }), MAX_ACTIVE_PARTICLES)

        this.currentLockStrategy = drawClassicLock
    }
    
    setLockStrategy(strategy) {
        if (typeof strategy === 'function') {
            this.currentLockStrategy = strategy
        }
    }
    
    addParticle(p) {
        if (this.particles.length >= MAX_ACTIVE_PARTICLES) {
            // 移除最旧的粒子以腾出空间
            const oldP = this.particles.shift()
            if (oldP) {
                this.particlePool.release(oldP)
            }
        }
        this.particles.push(p)
    }

    clear() {
        this.particles.forEach(p => this.particlePool.release(p))
        this.particles = []
        this.shockwaves = []
        this.lockEffects = []
    }

    createBlockExplosion(x, y, color) {
        // 炸弹爆炸：更剧烈，四散飞溅
        for (let i = 0; i < EXPLOSION_PARTICLE_COUNT; i++) {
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
        // Update Particles - 使用交换删除法优化性能
        let writeIndex = 0
        for (let i = 0; i < this.particles.length; i++) {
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
            } else {
                // 保留存活的粒子
                this.particles[writeIndex++] = p
            }
        }
        // 截断数组，移除已死亡的粒子
        this.particles.length = writeIndex

        // Update Shockwaves
        writeIndex = 0
        for (let i = 0; i < this.shockwaves.length; i++) {
            const wave = this.shockwaves[i]
            wave.radius += wave.speed
            wave.life -= 0.05
            if (wave.life > 0) {
                this.shockwaves[writeIndex++] = wave
            }
        }
        this.shockwaves.length = writeIndex

        // Update Lock Effects
        writeIndex = 0
        for (let i = 0; i < this.lockEffects.length; i++) {
            const effect = this.lockEffects[i]
            effect.life -= 0.02
            if (effect.life > 0) {
                this.lockEffects[writeIndex++] = effect
            }
        }
        this.lockEffects.length = writeIndex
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
            if (this.currentLockStrategy) {
                this.currentLockStrategy(ctx, effect)
            } else {
                drawClassicLock(ctx, effect)
            }
        })
        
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
            
            // Use save/restore to preserve DPR scaling from parent context
            
            if (p.type === 'confetti') {
                // 彩带：模拟 3D 翻转
                const length = p.size;
                const width = (p.size * 0.3) * Math.abs(Math.cos(p.tiltAngle)); 
                
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.tiltAngle); 
                
                ctx.fillRect(-width / 2, -length / 2, width, length);
                
                ctx.restore();
            } else if (p.type === 'trail') {
                // 尾迹粒子：简单的圆形或矩形，不旋转
                // No rotation needed, just draw at position
                ctx.fillRect(p.x - size/2, p.y - size/2, size, size)
            } else {
                // 普通粒子：旋转的方块
                ctx.save();
                ctx.translate(p.x, p.y)
                ctx.rotate(p.life * 10) 
                ctx.fillRect(-size/2, -size/2, size, size)
                
                ctx.restore();
            }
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
