import { BLOCK_SIZE, COLS, ROWS } from '../config/constants'
import { EFFECT_TUNING } from '../config/effectsConfig'
import { getRenderColor } from '../utils/BlockBehavior'
import { prefersReducedMotion } from '../utils/motion'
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
        this.beams = []

        // 粒子对象池
        // 池大小与最大活跃粒子数一致，避免频繁创建销毁
        this.particlePool = new ParticlePool(() => ({
            x: 0, y: 0, vx: 0, vy: 0, life: 0, color: '#fff', size: 0, active: false
        }), EFFECT_TUNING.particles.maxActive)

        this.currentLockStrategy = drawClassicLock
    }
    
    setLockStrategy(strategy) {
        if (typeof strategy === 'function') {
            this.currentLockStrategy = strategy
        }
    }
    
    addParticle(p) {
        if (this.particles.length >= EFFECT_TUNING.particles.maxActive) {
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
        this.beams = []
    }

    createBlockExplosion(x, y, color) {
        // 炸弹爆炸：更剧烈，四散飞溅
        const reduced = prefersReducedMotion()
        const count = reduced
            ? EFFECT_TUNING.particles.bombBurstReduced
            : EFFECT_TUNING.particles.bombBurst
        for (let i = 0; i < count; i++) {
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
        if (!reduced) {
            this.shockwaves.push({
                x: x * BLOCK_SIZE + BLOCK_SIZE / 2,
                y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
                radius: 10,
                speed: 15,
                life: 1.0
            })
        }
    }

    createConfetti() {
        // 简单的庆祝彩带
        const colors = ['#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff', '#ffffff'];
        const count = prefersReducedMotion()
            ? EFFECT_TUNING.particles.confettiReduced
            : EFFECT_TUNING.particles.confetti
        if (count <= 0) return

        for (let i = 0; i < count; i++) {
            const p = this.particlePool.get()
            
            // 从屏幕上方随机位置落下
            p.x = Math.random() * (COLS * BLOCK_SIZE)
            // 初始位置调整：在游戏区域顶部的 10% 范围内随机生成
            // 确保完全在屏幕内 (y > 0)，且靠近顶部
            p.y = Math.random() * (ROWS * BLOCK_SIZE * 0.1);
            
            p.vx = (Math.random() - 0.5) * 2; // 增加一点初始水平随机速度
            p.vy = Math.random() * 4 + 6; // 基础下落速度增加，让飘落更快
            
            p.life = EFFECT_TUNING.particles.confettiLife
            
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
        let minPx = 99, maxPx = -1;
        let minPy = 99, maxPy = -1;
        
        // 计算方块矩阵中实际存在的方块边界
        matrix.forEach((row, py) => {
            row.forEach((value, px) => {
                if (value !== 0) {
                    minPx = Math.min(minPx, px);
                    maxPx = Math.max(maxPx, px);
                    minPy = Math.min(minPy, py);
                    maxPy = Math.max(maxPy, py);
                }
            });
        });

        if (maxPx === -1) return;

        const reduced = prefersReducedMotion()

        // 获取主题化方块颜色
        const color = getRenderColor(piece.type) || '#00f2ff';

        // 创建一个整体的拖尾对象，记录总的边界
        if (!reduced) this.beams.push({
            x: (piece.x + minPx) * BLOCK_SIZE,
            width: (maxPx - minPx + 1) * BLOCK_SIZE,
            yStart: (startY + minPy) * BLOCK_SIZE,
            yEnd: (endY + maxPy + 1) * BLOCK_SIZE,
            life: 1.0,
            color: color
        });

        // 在落点产生冲击火花
        const worldXCenter = (piece.x + minPx + (maxPx - minPx + 1) / 2) * BLOCK_SIZE;
        const worldYBase = (endY + maxPy + 1) * BLOCK_SIZE;
        const sparkCount = reduced
            ? EFFECT_TUNING.particles.hardDropSparksReduced
            : EFFECT_TUNING.particles.hardDropSparks
        for (let i = 0; i < sparkCount; i++) {
            const p = this.particlePool.get();
            p.x = worldXCenter + (Math.random() - 0.5) * ((maxPx - minPx + 1) * BLOCK_SIZE);
            p.y = worldYBase;
            p.vx = (Math.random() - 0.5) * 15;
            p.vy = -Math.random() * 10 - 5;
            p.life = 0.5 + Math.random() * 0.5;
            p.color = color;
            p.size = Math.random() * 3 + 1;
            p.type = 'normal';
            this.addParticle(p);
        }
    }

    createRowExplosion(y, rowData) {
        // 消除行的特效：横向爆发
        // rowData is array of color indices
        const reduced = prefersReducedMotion()
        const perBlock = reduced
            ? EFFECT_TUNING.particles.rowBurstReduced
            : EFFECT_TUNING.particles.rowBurstPerBlock

        for (let x = 0; x < rowData.length; x++) {
            const colorIndex = rowData[x]
            const color = getRenderColor(colorIndex)

            for (let i = 0; i < perBlock; i++) {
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
        if (!reduced) {
            this.shockwaves.push({
                x: (rowData.length * BLOCK_SIZE) / 2,
                y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
                radius: 10,
                speed: 20, // 快速扩散
                life: 1.0
            })
        }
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

                p.life -= EFFECT_TUNING.particles.confettiDecay
            } else if (p.type === 'trail') {
                // 尾迹粒子：向上飘，无重力
                p.x += p.vx
                p.y += p.vy
                p.life -= EFFECT_TUNING.particles.trailDecay // 消失得快一点
            } else {
                // 普通粒子：正常物理
                p.x += p.vx
                p.y += p.vy
                p.vy += 0.8 // 增加重力 (0.5 -> 0.8) 让下落更快
                p.life -= EFFECT_TUNING.particles.normalDecay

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
            wave.life -= EFFECT_TUNING.particles.shockwaveDecay
            if (wave.life > 0) {
                this.shockwaves[writeIndex++] = wave
            }
        }
        this.shockwaves.length = writeIndex

        // Update Lock Effects
        writeIndex = 0
        for (let i = 0; i < this.lockEffects.length; i++) {
            const effect = this.lockEffects[i]
            effect.life -= EFFECT_TUNING.particles.lockDecay
            if (effect.life > 0) {
                this.lockEffects[writeIndex++] = effect
            }
        }
        this.lockEffects.length = writeIndex

        // Update Beams
        writeIndex = 0
        for (let i = 0; i < this.beams.length; i++) {
            const beam = this.beams[i]
            beam.life -= EFFECT_TUNING.particles.beamDecay // 消失得很快，增加冲击感
            if (beam.life > 0) {
                this.beams[writeIndex++] = beam
            }
        }
        this.beams.length = writeIndex
    }

    // 渲染方法供 Renderer 调用
    draw(ctx) {
        this.drawBeams(ctx)
        this.drawLockEffects(ctx)
        this.drawParticles(ctx)
        this.drawShockwaves(ctx)
    }

    hexToRgba(hex, alpha) {
        if (!hex) return `rgba(255, 255, 255, ${alpha})`;
        if (hex.startsWith('#')) {
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return hex;
    }

    drawBeams(ctx) {
        if (this.beams.length === 0) return

        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        
        this.beams.forEach(beam => {
            // 提高整体透明度系数 (0.5 -> 0.7) 以增加亮度
            const alpha = beam.life * 0.7
            const height = beam.yEnd - beam.yStart;
            if (height <= 0) return;

            // 创建垂直渐变：模拟能量消散过程
            const gradient = ctx.createLinearGradient(beam.x, beam.yStart, beam.x, beam.yEnd);
            
            const baseColor = beam.color || '#00f2ff';
            
            // 调整渐变节点，增加中段和尾段的不透明度
            gradient.addColorStop(0, this.hexToRgba(baseColor, 0));        // 尾迹末端
            gradient.addColorStop(0.3, this.hexToRgba(baseColor, 0.3));    // 尾迹中后段 (更早显现)
            gradient.addColorStop(0.6, this.hexToRgba(baseColor, 0.6));    // 尾迹中前段 (更亮)
            gradient.addColorStop(0.9, this.hexToRgba(baseColor, 0.9));    // 接近落点 (更亮)
            gradient.addColorStop(1, 'rgba(255, 255, 255, 1.0)');         // 落点瞬间：纯白高亮
            
            ctx.fillStyle = gradient;
            ctx.globalAlpha = alpha;
            
            // 绘制单一的整体梯形拖尾
            const topWidthScale = 0.9; // 顶部收缩比例，调大以使收缩更微妙
            const xOffset = (beam.width * (1 - topWidthScale)) / 2;

            ctx.beginPath();
            ctx.moveTo(beam.x + xOffset, beam.yStart); // 左上
            ctx.lineTo(beam.x + beam.width - xOffset, beam.yStart); // 右上
            ctx.lineTo(beam.x + beam.width, beam.yEnd); // 右下
            ctx.lineTo(beam.x, beam.yEnd); // 左下
            ctx.closePath();
            ctx.fill();

            // --- 新增：核心亮线 (Core Line) ---
            // 增加层次感和力量感，模拟高能激光核心
            const coreWidth = Math.max(2, beam.width * 0.06); 
            const coreX = beam.x + (beam.width - coreWidth) / 2;
            
            const coreGradient = ctx.createLinearGradient(coreX, beam.yStart, coreX, beam.yEnd);
            coreGradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
            coreGradient.addColorStop(0.2, this.hexToRgba(baseColor, 0.4));
            coreGradient.addColorStop(0.8, this.hexToRgba(baseColor, 0.8));
            coreGradient.addColorStop(1, '#ffffff'); // 核心最底部纯白
            
            ctx.fillStyle = coreGradient;
            // 核心线稍微窄一点，贯穿中心
            ctx.fillRect(coreX, beam.yStart, coreWidth, height);
        })
        
        ctx.restore()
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
