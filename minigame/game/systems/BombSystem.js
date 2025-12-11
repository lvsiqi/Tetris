import { COLORS } from '../config/constants'

export class BombSystem {
    constructor(arena, particleSystem, soundManager, renderer) {
        this.arena = arena
        this.particleSystem = particleSystem
        this.soundManager = soundManager
        this.renderer = renderer
    }

    /**
     * 处理炸弹爆炸逻辑
     * @param {Array} bombs - 炸弹坐标列表 [{x, y}, ...]
     * @returns {boolean} - 是否发生了爆炸
     */
    process(bombs) {
        if (!bombs || bombs.length === 0) return false

        // 1. 播放音效
        if (this.soundManager.explode) {
            this.soundManager.explode()
        } else {
            this.soundManager.bomb()
        }
        
        // 2. 执行网格清除 (委托给 Arena)
        // TODO: 未来可以将 Arena.explode 的逻辑移到这里，实现完全解耦
        const explodedCells = this.arena.explode(bombs)
        
        // 3. 创建粒子特效
        explodedCells.forEach(cell => {
            this.particleSystem.createBlockExplosion(cell.x, cell.y, COLORS[cell.value])
        })
        
        // 4. 标记渲染更新
        this.renderer.markDirty()
        
        return true
    }
}
