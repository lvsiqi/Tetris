import { SHAPES, COLS, BLOCK_TYPES } from '../config/constants'
import { BOMB_PROBABILITY } from '../config/config'
import { Piece } from '../models/Piece'

/**
 * 双 Bag 随机器
 * - 使用队列(queue)存储待取方块，支持预览任意数量
 * - 始终保持至少 14 个方块可预览（2 个完整 Bag）
 * - 炸弹在生成 Bag 时按概率随机插入，保证预览一致性
 */
export class Randomizer {
    constructor() {
        // 使用队列代替栈，先进先出
        this.queue = []
        // 记录每个 Bag 的结束位置（索引，不含该位置）
        this.bagBoundaries = []
        // 预览数量（可配置）
        this.previewCount = 6
        // 初始化时填充两个 Bag
        this._fillBag()
        this._fillBag()
    }

    /**
     * 获取下一个方块
     * @returns {Piece} 下一个方块
     */
    nextPiece() {
        // 从队列头部取出
        const typeId = this.queue.shift()

        // 更新 Bag 边界（所有边界位置减 1）
        this.bagBoundaries = this.bagBoundaries
            .map(b => b - 1)
            .filter(b => b > 0) // 移除已经过期的边界

        // 如果队列少于 7 个，补充一个 Bag
        if (this.queue.length < 7) {
            this._fillBag()
        }

        return this._createPiece(typeId)
    }

    /**
     * 预览队列中的方块（不取出）
     * @param {number} count 预览数量
     * @returns {Piece[]} 预览方块数组
     */
    peekQueue(count = this.previewCount) {
        // 确保有足够的方块可预览
        while (this.queue.length < count) {
            this._fillBag()
        }

        return this.queue.slice(0, count).map(typeId => this._createPiece(typeId))
    }

    /**
     * 获取当前 Bag 在预览队列中的结束位置
     * 返回第一个 Bag 边界在预览范围内的索引（0-based，表示该索引是当前 Bag 最后一个）
     * 如果当前 Bag 延伸到预览范围之外，返回 -1
     * @param {number} previewCount 预览数量
     * @returns {number} 当前 Bag 最后一个方块的索引，-1 表示无边界在预览范围内
     */
    getCurrentBagEndIndex(previewCount = this.previewCount) {
        // 找到第一个在预览范围内的边界
        for (const boundary of this.bagBoundaries) {
            if (boundary > 0 && boundary <= previewCount) {
                return boundary - 1 // 返回最后一个方块的索引
            }
        }
        return -1
    }

    /**
     * 获取预览队列的原始类型 ID（用于渲染优化）
     * @param {number} count 预览数量
     * @returns {number[]} 类型 ID 数组
     */
    peekQueueTypes(count = this.previewCount) {
        while (this.queue.length < count) {
            this._fillBag()
        }
        return this.queue.slice(0, count)
    }

    /**
     * 填充一个 Bag（7 个标准方块 + 可能的炸弹）
     * @private
     */
    _fillBag() {
        // 创建包含 1-7 的数组
        const pieces = [1, 2, 3, 4, 5, 6, 7]

        // Fisher-Yates 洗牌算法
        for (let i = pieces.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pieces[i], pieces[j]] = [pieces[j], pieces[i]]
        }

        // 按配置概率在这个 Bag 中插入一个炸弹
        // 原概率是每个方块 2%，一个 Bag 7 个方块，期望 0.14 个炸弹
        // 这里改为每个 Bag 有 BOMB_PROBABILITY * 7 的概率出现一个炸弹
        if (Math.random() < BOMB_PROBABILITY * 7) {
            // 随机位置插入炸弹
            const bombIndex = Math.floor(Math.random() * (pieces.length + 1))
            pieces.splice(bombIndex, 0, BLOCK_TYPES.BOMB)
        }

        // 记录这个 Bag 的结束位置
        this.bagBoundaries.push(this.queue.length + pieces.length)

        // 追加到队列尾部
        this.queue.push(...pieces)
    }

    /**
     * 根据类型 ID 创建方块实例
     * @private
     */
    _createPiece(typeId) {
        const shape = SHAPES[typeId]
        const matrix = shape.map(row => [...row])

        return new Piece(
            typeId,
            matrix,
            Math.floor((COLS - matrix[0].length) / 2),
            -1 // 修正：从 y=-1 开始生成（部分处于缓冲区），避免第2行有方块时直接判定死亡
        )
    }

    /**
     * 重置随机器（新游戏时调用）
     */
    reset() {
        this.queue = []
        this._fillBag()
        this._fillBag()
    }
}
