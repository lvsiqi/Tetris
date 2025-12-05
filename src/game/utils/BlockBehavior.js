import { BLOCK_TYPES, COLORS } from '../config/constants'

export const SPECIAL_BLOCKS = {
    [BLOCK_TYPES.BOMB]: {
        isDynamic: true,
        getRenderColor: (baseColor) => {
            const time = Date.now()
            return (Math.floor(time / 150) % 2 === 0) ? '#ffffff' : baseColor
        }
    }
}

export function isDynamic(type) {
    return !!SPECIAL_BLOCKS[type]?.isDynamic
}

export function getRenderColor(type) {
    const baseColor = COLORS[type] || '#ffffff'
    const behavior = SPECIAL_BLOCKS[type]
    if (behavior && behavior.getRenderColor) {
        return behavior.getRenderColor(baseColor)
    }
    return baseColor
}
