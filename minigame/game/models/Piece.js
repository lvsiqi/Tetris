export class Piece {
    constructor(type, matrix, x, y) {
        this.type = type
        this.matrix = matrix
        this.x = x
        this.y = y
        this.rotation = 0
        this.lockResetCount = 0
        this.lowestY = 0
        this.lastKickIndex = 0
    }
    
    clone() {
        const p = new Piece(this.type, this.matrix.map(row => [...row]), this.x, this.y)
        p.rotation = this.rotation
        p.lockResetCount = this.lockResetCount
        p.lowestY = this.lowestY
        p.lastKickIndex = this.lastKickIndex
        return p
    }
}
