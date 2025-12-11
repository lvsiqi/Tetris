import { SHAPES, COLS, BLOCK_TYPES } from '../config/constants'
import { BOMB_PROBABILITY } from '../config/config'
import { Piece } from '../models/Piece'

export class Randomizer {
    constructor() {
        this.bag = []
    }

    nextPiece() {
        // 一定概率生成炸弹方块 (独立于 7-Bag 机制)
        if (Math.random() < BOMB_PROBABILITY) {
            return new Piece(
                BLOCK_TYPES.BOMB,
                [[BLOCK_TYPES.BOMB]],
                Math.floor(COLS / 2),
                0
            )
        }

        // 7-Bag 机制：保证每7个方块里包含所有7种形状
        if (this.bag.length === 0) {
            this.fillBag()
        }

        const typeId = this.bag.pop()
        const shape = SHAPES[typeId]
        // Deep copy shape
        const matrix = shape.map(row => [...row])
        
        return new Piece(
            typeId,
            matrix,
            Math.floor((COLS - matrix[0].length) / 2),
            0
        )
    }

    fillBag() {
        // 创建包含 1-7 的数组
        const pieces = [1, 2, 3, 4, 5, 6, 7]
        // Fisher-Yates 洗牌算法
        for (let i = pieces.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
        }
        this.bag = pieces
    }
}
