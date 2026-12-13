// ==================== API 配置 ====================
export const API_CONFIG = {
    BASE_URL: 'http://39.106.156.91:9000',
    SECRET: 'game-server-2024'
}

export const SCORE_MILESTONES = [
    { score: 100, text: '初出茅庐' },
    { score: 300, text: '菜鸟上路' },
    { score: 600, text: '牛刀小试' },
    { score: 1000, text: '得心应手' },
    { score: 1500, text: '渐入佳境' },
    { score: 2000, text: '新锐之秀' },
    { score: 3000, text: '驾轻就熟' },
    { score: 4000, text: '炉火纯青' },
    { score: 5000, text: '小有名气' },
    { score: 7000, text: '一方豪杰' },
    { score: 10000, text: '登堂入室' },
    { score: 15000, text: '独当一面' },
    { score: 20000, text: '名动一方' },
    { score: 30000, text: '威震八方' },
    { score: 40000, text: '名动天下' },
    { score: 50000, text: '一代宗师' },
    { score: 60000, text: '登峰造极' },
    { score: 70000, text: '震古烁今' },
    { score: 80000, text: '绝世高手' },
    { score: 90000, text: '独孤求败' },
    { score: 100000, text: '不朽传奇' },
    { score: 150000, text: 'Holy Shit!'}
]

export const THEME_THRESHOLDS = [
    { score: 0, theme: 'classic' }, // 基础样式classic
    { score: 100, theme: 'pixel' },      // 复古像素
    { score: 500, theme: 'glitch' },  // 信号故障
    { score: 1000, theme: 'cosmicGlow' },   // 宇宙霓虹
    { score: 1500, theme: 'abyss' },      // 深海 (俄罗斯方块效应风格)
    { score: 2000, theme: 'bubble' },     // 梦幻气泡
    { score: 3000, theme: 'lego' },        // 积木拼接
    { score: 4500, theme: 'comic' },     // 美漫风格
    { score: 6000, theme: 'chalk' },    // 粉笔涂鸦 
    { score: 8000, theme: 'jelly' },     // Q弹果冻
    { score: 10000, theme: 'go' },      // 围棋云子
    { score: 11000, theme: 'steampunk' }, // 蒸汽朋克
    { score: 12500, theme: 'ascii' },     // 代码矩阵
    { score: 15000, theme: 'chineseChess' }, // 中国象棋
    { score: 18000, theme: 'runes' },     // 远古符文
    { score: 22000, theme: 'alchemy' },   // 神秘炼金
    { score: 26000, theme: 'blueprint' },    // 工程蓝图
    { score: 32000, theme: 'neon' },      // 赛博霓虹
    { score: 40000, theme: 'stainedglass' },   // 彩绘玻璃
    { score: 50000, theme: 'crystal' }, // 棱镜晶体
    { score: 65000, theme: 'porcelain' }, // 青花瓷
    { score: 80000, theme: 'circuit' }, // 电子回路
    { score: 95000, theme: 'constellation' },   // 星际星座
    { score: 110000, theme: 'hologram' },  // 全息投影
    { score: 120000, theme: 'universe' },   // 浩瀚宇宙
    { score: 130000, theme: 'origami' }  // 极简折纸
]

// ==================== 多人游戏配置 ====================

/**
 * 多人游戏配置
 */
export const MULTIPLAYER_CONFIG = {
    // 默认服务器地址
    DEFAULT_SERVER_URL: 'ws://39.106.156.91:9000/tetris/game',

    // 是否在联机房间中自动禁用AI
    // true: 进入房间自动关闭AI（防止作弊）
    // false: 允许在房间中使用AI（方便测试）
    AUTO_DISABLE_AI_IN_ROOM: false,

    // 是否启用调试模式的垃圾行按键（G/H键）
    // true: 允许通过G/H键手动触发垃圾行发送/接收（调试用）
    // false: 禁用调试按键功能（不影响正常游戏中的垃圾行攻击）
    ENABLE_DEBUG_GARBAGE_KEYS: false,

    // 对手棋盘快照同步间隔（毫秒）
    // 建议值：500-3000ms
    // - 500ms: 流畅实时，带宽约 3KB/s
    // - 1000ms: 平衡性能和实时性
    // - 3000ms: 最轻量，适合网络较差的情况
    BOARD_SNAPSHOT_THROTTLE: 500,

    // ==================== 分差自动判负 ====================
    // 最大允许分差（0 表示禁用此功能）
    // 当双方分差超过此值时，分数低的一方自动判负
    // 建议值：5000-20000
    // - 5000: 较激进，快速结束悬殊对局
    // - 10000: 平衡设置（推荐）
    // - 20000: 较宽松，给落后方更多翻盘机会
    // - 0: 禁用分差判负功能
    MAX_SCORE_GAP: 10000,

    // 分差检测间隔（毫秒）
    // 不需要太频繁，每隔一段时间检测一次即可
    SCORE_GAP_CHECK_INTERVAL: 1000
}
