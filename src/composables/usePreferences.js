import { ref } from 'vue'

const STORAGE_KEY = 'tetris.preferences.v1'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const DEFAULTS = {
    mode: 'CLASSIC',
    theme: 'classic',
    themeBest: 0,
    soundVolume: 0.8,
    soundMuted: false
}

function readPreferences() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return { ...DEFAULTS }
        const parsed = JSON.parse(raw)
        return {
            mode: ['CLASSIC', 'SPRINT', 'TRAINING'].includes(parsed?.mode) ? parsed.mode : 'CLASSIC',
            theme: typeof parsed?.theme === 'string' ? parsed.theme : DEFAULTS.theme,
            themeBest: Number(parsed?.themeBest) || 0,
            soundVolume: Number.isFinite(Number(parsed?.soundVolume))
                ? clamp(Number(parsed.soundVolume), 0, 1)
                : DEFAULTS.soundVolume,
            soundMuted: !!parsed?.soundMuted
        }
    } catch (e) {
        return { ...DEFAULTS }
    }
}

/**
 * 轻量用户偏好：模式 + 偏好的主题名。
 * 主题是否可用仍由解锁进度决定，不会绕过解锁。
 */
export function usePreferences() {
    const prefs = ref(readPreferences())

    const persist = () => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs.value))
        } catch (e) {
            // localStorage 不可用时静默降级
        }
    }

    const patch = (partial) => {
        prefs.value = { ...prefs.value, ...partial }
        persist()
    }

    return {
        prefs,
        setMode: (mode) => patch({ mode: ['CLASSIC', 'SPRINT', 'TRAINING'].includes(mode) ? mode : 'CLASSIC' }),
        setTheme: (theme) => patch({ theme: theme || DEFAULTS.theme }),
        setThemeBest: (score) => patch({ themeBest: Math.max(0, Number(score) || 0) }),
        setSoundVolume: (value) => patch({ soundVolume: clamp(Number(value) || 0, 0, 1) }),
        setSoundMuted: (muted) => patch({ soundMuted: !!muted })
    }
}
