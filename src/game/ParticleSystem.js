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
        for (let i = 0; i < 50; i++) {
            const p = this.particlePool.get()
            p.x = Math.random() * (COLS * BLOCK_SIZE)
            p.y = 0
            p.vx = (Math.random() - 0.5) * 5
            p.vy = Math.random() * 5 + 2
            p.life = 2.0
            p.color = `hsl(${Math.random() * 360}, 100%, 50%)`
            p.size = Math.random() * 4 + 2
            p.type = 'confetti' // 标记类型
            
            this.particles.push(p)
        }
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

    addLockEffect(x, y) {
        this.lockEffects.push({
            x: x,
            y: y,
            life: 1.0
        })
    }

    update() {
        // Update Particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i]
            
            if (p.type === 'confetti') {
                // 彩带：低重力，飘落效果
                p.x += p.vx + Math.sin(p.y * 0.05) * 2
                p.y += p.vy
                p.vy += 0.05 // 极低重力
                p.life -= 0.01 // 寿命更长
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
        ctx.globalCompositeOperation = 'lighter'
        
        this.lockEffects.forEach(effect => {
            const alpha = Math.max(0, effect.life)
            const x = effect.x * BLOCK_SIZE
            const y = effect.y * BLOCK_SIZE
            
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.25})`
            ctx.fillRect(x, y, BLOCK_SIZE, BLOCK_SIZE)
            
            const scale = 1 + (1 - alpha) * 0.4
            const offset = (scale - 1) * BLOCK_SIZE / 2
            
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`
            ctx.lineWidth = 2
            ctx.strokeRect(x - offset, y - offset, BLOCK_SIZE * scale, BLOCK_SIZE * scale)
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
            
            // 保存当前状态以便进行变换
            ctx.save()
            ctx.translate(p.x, p.y)
            
            if (p.type === 'confetti') {
                // 彩带：旋转的长条形
                ctx.rotate(p.y * 0.1) 
                ctx.fillRect(-size/2, -size/4, size, size/2)
            } else {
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
