import { SHAPES, COLS, BLOCK_TYPES } from '../config/constants'
import { BOMB_BAG_PROBABILITY } from '../config/config'
import { Piece } from '../models/Piece'

/**
 * 双 Bag 随机器
 * - 使用队列(queue)存储待取方块，支持预览任意数量
 * - 始终保持至少 14 个方块可预览（2 个完整 Bag）
 * - 炸弹在生成 Bag 时按概率随机插入，保证预览一致性
 * - 支持种子随机：联机模式下双方使用相同种子，生成相同序列
 */
export class Randomizer {
    /**
     * @param {number|null} seed - 随机种子（null 表示使用 Math.random）
     */
    constructor(seed = null) {
        // 使用队列代替栈，先进先出
        this.queue = []
        // 记录每个 Bag 的结束位置（索引，不含该位置）
        this.bagBoundaries = []
        // 预览数量（可配置）
        this.previewCount = 6

        // 种子随机支持
        this._seed = seed
        this._seedState = seed  // 内部状态，用于迭代

        // 初始化时填充两个 Bag
        this._fillBag()
        this._fillBag()
    }

    /**
     * 种子伪随机数生成器（Mulberry32 算法）
     * - 轻量、快速、分布均匀
     * - 相同种子产生相同序列
     * @returns {number} 0-1 之间的随机数
     * @private
     */
    _random() {
        // 无种子时使用原生随机
        if (this._seed === null) {
            return Math.random()
        }

        // Mulberry32 算法
        this._seedState = (this._seedState + 0x6D2B79F5) | 0
        let t = Math.imul(this._seedState ^ (this._seedState >>> 15), 1 | this._seedState)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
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

        // Fisher-Yates 洗牌算法（使用种子随机）
        for (let i = pieces.length - 1; i > 0; i--) {
            const j = Math.floor(this._random() * (i + 1));
            [pieces[i], pieces[j]] = [pieces[j], pieces[i]]
        }

        // 按配置概率在这个 Bag 中插入一个炸弹
        // 每个 Bag 有 BOMB_BAG_PROBABILITY 的概率出现一个炸弹
        if (this._random() < BOMB_BAG_PROBABILITY) {
            // 随机位置插入炸弹
            const bombIndex = Math.floor(this._random() * (pieces.length + 1))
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
            -2 // 修正：从 y=-1 开始生成（部分处于缓冲区），避免第2行有方块时直接判定死亡
        )
    }

    /**
     * 重置随机器（新游戏时调用）
     * @param {number|null} seed - 新的随机种子（可选，null 表示使用 Math.random）
     */
    reset(seed = null) {
        this.queue = []
        this.bagBoundaries = []

        // 更新种子
        this._seed = seed
        this._seedState = seed

        this._fillBag()
        this._fillBag()
    }
}
