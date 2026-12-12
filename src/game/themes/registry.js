import { drawClassicStyle, drawClassicLock } from './classic'

export const THEME_LOADERS = {
    classic: () => Promise.resolve({ drawClassicStyle, drawClassicLock }),
    jelly: () => import('./jelly'),
    neon: () => import('./neon'),
    origami: () => import('./origami'),
    pixel: () => import('./pixel'),
    blueprint: () => import('./blueprint'),
    bubble: () => import('./bubble'),
    steampunk: () => import('./steampunk'),
    runes: () => import('./runes'),
    chalk: () => import('./chalk'),
    ascii: () => import('./ascii'),
    constellation: () => import('./constellation'),
    universe: () => import('./universe'),
    glitch: () => import('./glitch'),
    go: () => import('./go'),
    crystal: () => import('./crystal'),
    lego: () => import('./lego'),
    hologram: () => import('./hologram'),
    circuit: () => import('./circuit'),
    comic: () => import('./comic'),
    alchemy: () => import('./alchemy'),
    porcelain: () => import('./porcelain'),
    stainedglass: () => import('./stainedglass'),
    chineseChess: () => import('./chineseChess'),
    cosmicGlow: () => import('./cosmicGlow'),
    abyss: () => import('./abyss')
}

export function themeExportSuffix(theme) {
    return theme.charAt(0).toUpperCase() + theme.slice(1)
}

export async function loadThemeStrategy(theme) {
    const loader = THEME_LOADERS[theme]
    if (!loader) return null
    const module = await loader()
    const suffix = themeExportSuffix(theme)
    return {
        draw: module[`draw${suffix}Style`],
        lock: module[`draw${suffix}Lock`]
    }
}
