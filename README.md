# Vue 3 俄罗斯方块 (Tetris H5) 项目文档

本项目是一个基于 Vue 3 + Vite 构建的高性能、响应式 H5 俄罗斯方块游戏。项目采用模块化架构，支持双端（桌面/移动）适配，内置多种视觉主题和丰富的游戏策略机制。

## 目录结构

```
vue-tetris-h5/
├── dist/               # 打包输出目录
├── public/             # 静态资源
├── src/
│   ├── api/            # API 交互模块 (用户分数等)
│   ├── components/     # UI 组件
│   │   ├── GameControls.vue   # 游戏操作说明
│   │   ├── GameOverModal.vue  # 游戏结束弹窗
│   │   ├── GameStats.vue      # 游戏状态面板
│   │   ├── Leaderboard.vue    # 排行榜
│   │   ├── MobileControls.vue # 移动端控制器
│   │   ├── SeasonBackground.vue # 四季动态背景 (桌面端)
│   │   └── ThemeSwitcher.vue  # 主题切换器
│   ├── composables/    # Vue 组合式函数 (游戏逻辑与UI的桥梁)
│   │   ├── useGameLogic.js   # 核心游戏逻辑绑定
│   │   ├── useGameState.js   # 状态管理
│   │   └── ...
│   ├── game/           # 游戏核心引擎 (独立于 Vue)
│   │   ├── config/     # 配置文件 (常量、参数、AI配置)
│   │   ├── core/       # 核心类 (Engine, Input)
│   │   ├── ai/         # AI 智能体 (TetrisAI)
│   │   ├── input/      # 输入适配器 (Keyboard, Touch, Gamepad)
│   │   ├── models/     # 数据模型 (Piece, Arena)
│   │   ├── systems/    # 子系统 (Renderer, Sound, Particles, Scoring, Bomb)
│   │   ├── themes/     # 视觉主题策略
│   │   └── utils/      # 工具函数 (Rules, Collision, Randomizer)
│   ├── styles/         # CSS 样式文件 (分模块管理)
│   │   ├── desktop-macos.css # 桌面端 macOS 毛玻璃风格
│   ├── App.vue         # 主应用组件
│   └── main.js         # 入口文件
├── index.html          # HTML 入口
├── package.json        # 项目配置
└── vite.config.js      # Vite 构建配置
```

## 1. 双端页面布局与样式

项目采用 Flexbox 布局实现响应式设计，通过 CSS 变量实现主题定制。

*   **桌面端布局**:
    *   采用左右分栏结构：左侧为游戏主区域 (`.game-area`)，右侧为信息面板 (`.info-panel`)。
    *   视觉风格：macOS 毛玻璃风格，采用 `backdrop-filter` 实现磨砂透明效果，搭配 Apple 系统字体和圆角设计。
    *   **四季动态背景**: 桌面端独有的沉浸式背景系统，每 15 秒自动切换季节主题：
        *   春：夜雨 - 雨滴粒子效果，诗句「夜来风雨声，花落知多少」
        *   夏：流萤 - 萤火虫粒子效果，诗句「轻罗小扇扑流萤」
        *   秋：繁星 - 星空闪烁效果，诗句「星垂平野阔，月涌大江流」
        *   冬：飘雪 - 雪花飘落效果，诗句「柴门闻犬吠，风雪夜归人」
*   **移动端适配 (`mobile.css`)**:
    *   **断点**: `max-width: 768px`。
    *   **布局调整**: 切换为纵向 Flex 布局，游戏区域置顶，信息面板紧随其后。
    *   **交互优化**: 隐藏键盘操作提示，显示触摸控制区域。
    *   **视口适配**: 针对移动端浏览器地址栏高度问题进行了优化。

## 2. 游戏引擎架构 (`src/game/core/`)

游戏核心逻辑与 UI 框架解耦，主要由 `TetrisEngine` 类驱动。

*   **核心循环**: 基于 `requestAnimationFrame` 的游戏主循环，精确控制帧率 (FPS) 和时间步长 (`timeStep`)。
*   **状态机**: 管理 `READY`, `PLAYING`, `PAUSED`, `GAME_OVER` 等状态。
*   **模块化设计**:
    *   **Arena**: 负责网格数据管理、碰撞检测、行消除逻辑。
    *   **Piece**: 负责方块的状态（坐标、旋转、形状）。
    *   **InputManager**: 统一管理键盘、手柄和触摸输入。
    *   **BombSystem**: 负责处理特殊方块（炸弹）的爆炸逻辑、音效及特效协调。

## 3. 渲染逻辑 (`src/game/systems/TetrisRenderer.js`)

渲染系统基于 HTML5 Canvas (2D Context)，采用**策略模式**实现多主题切换。

*   **分层渲染**:
    *   **主画布**: 绘制动态下落的方块、特效。
    *   **静态层 (Off-screen Canvas)**: 缓存已锁定的方块堆叠，仅在场地变化时重绘 (`isDirty` 标记)，极大提升性能。
*   **主题系统 (`src/game/themes/`)**:
    *   每个主题（如 `classic`, `neon`, `pixel`）都是一个独立的策略模块。
    *   **智能预加载**: 采用多策略预加载机制，优化主题切换体验：
        *   **基于分数预加载**: 当分数达到下一主题解锁阈值的 70% 时，自动预加载该主题
        *   **相邻主题预加载**: 手动切换主题时，预加载前后相邻的主题
        *   **空闲时加载**: 使用 `requestIdleCallback` 在浏览器空闲时加载，不影响游戏帧率
        *   **防重复加载**: 通过 `loadedStrategies` 缓存和 `loadingThemes` 状态双重检查，避免重复请求
    *   支持自定义方块绘制 (`draw`) 和锁定动画 (`lock`)。
*   **特效系统**: 集成粒子系统 (`ParticleSystem`)，用于消除、连击、升级等视觉反馈。

## 4. 游戏策略与规则

严格遵循现代俄罗斯方块标准 (Guideline) 实现。

*   **旋转系统 (SRS)**:
    *   实现了超级旋转系统 (Super Rotation System)。
    *   支持踢墙 (Wall Kicks)，包括 I 型和 T 型方块的特殊踢墙表 (`Rules.js`)。
*   **随机生成器**:
    *   采用 7-Bag 随机算法 (`Randomizer.js`)，保证方块序列的公平性。
*   **评分系统 (`ScoringSystem.js`)**:
    *   **基础消除**: 1-4 行消除得分。
    *   **高级技巧**: 支持 T-Spin (Mini/Normal)、Back-to-Back (B2B) 连击加成。
    *   **连击 (Combo)**: 连续消除会有额外的连击倍率。
    *   **全清 (Perfect Clear)**: 给予高额奖励。
*   **辅助功能**:
    *   **Ghost Piece**: 幽灵方块显示落点。
    *   **Hold**: 暂存功能。
    *   **Lock Delay**: 落地后的锁定延迟，允许滑步操作。

## 5. 特殊机制

*   **炸弹方块 (Bomb Block)**:
    *   **触发条件**: 当炸弹方块被锁定在场地中时触发。
    *   **效果**: 消除以炸弹为中心的 3x3 区域内的所有方块。
    *   **表现**: 伴随爆炸音效和粒子特效，且炸弹方块本身具有动态闪烁效果 (`BlockBehavior.js`)。

## 6. AI 自动对战系统

本项目内置了高性能的 AI 自动对战/演示系统，可接管玩家操作。

*   **核心算法**: 基于 Dellacherie / El-Tetris 启发式算法 (`TetrisAI.js`)。
*   **路径搜索**: 采用 **BFS (广度优先搜索)** 计算所有可达位置，支持复杂的旋转钻入 (Spin/Tuck) 操作。
*   **前瞻机制**: 结合 **Beam Search** 进行 2 步前瞻 (Lookahead)，评估当前方块和下一方块的最佳组合。
*   **配置化**:
    *   权重配置独立于 `src/game/config/aiConfig.js`。
    *   支持 **T-Spin** 和 **T-Spin Mini** 的识别与加分。
    *   预留 **All-Spin** (Immobile Spin) 接口，可扩展支持任意方块的特殊旋转玩法。
*   **拟人化表现**:
    *   **软降模拟**: AI 操作时复用手动软降逻辑，视觉速度与手动游玩完全一致，避免生硬的瞬移感。
    *   **操作可视化**: 自动演示移动路径，适合新手学习策略。
*   **启动方式**:
    *   **桌面端**: 点击控制栏 "AI" 按钮或按键盘 `U` 键。
    *   **移动端**: 长按 "180°旋转" 按钮开启/关闭。

## 7. UI 组件架构

项目采用组件化开发，将 UI 拆分为独立的 Vue 组件，提升代码可维护性。

*   **App.vue**: 顶层容器，负责布局和核心游戏引擎的初始化。
*   **SeasonBackground**: 桌面端四季动态背景组件，基于 Canvas 2D 粒子系统实现雨、萤火虫、星空、雪花等效果。
*   **GameControls**: 桌面端游戏操作说明面板。
*   **GameStats**: 游戏状态显示（分数、等级、消除行数）。
*   **MobileControls**: 封装移动端触摸控制逻辑（虚拟按键、手势）。
*   **ThemeSwitcher**: 封装主题切换逻辑（滚轮交互、滑动切换）。
*   **Leaderboard**: 独立展示排行榜数据。
*   **GameOverModal**: 处理游戏结束后的交互（分数提交、重开）。

## 开发运行

1.  **安装依赖**
    ```bash
    npm install
    ```

2.  **启动开发服务器**
    ```bash
    npm run dev
    ```

3.  **构建生产版本**
    ```bash
    npm run build
    ```

3.  **本地预览打包结果**
    ```bash
    npm run preview
    ```

## 配置说明

### API 配置
在 `src/api/userScore.js` 中修改后端地址：
```javascript
const API_BASE_URL = 'http://localhost:9000'
const API_SECRET = ''
```

### 混淆配置
在 `vite.config.js` 中：
```javascript
build: {
  minify: 'terser',
  terserOptions: {
    compress: {
      drop_console: true, // 移除 console.log
      drop_debugger: true
    }
  }
}
```

## 游戏逻辑
*   **核心引擎**: `src/game/TetrisEngine.js` 封装了 Canvas 绘制、碰撞检测、方块移动等逻辑，与 Vue 组件解耦。
*   **状态管理**: Vue 组件通过回调函数接收游戏状态（分数、结束等），并响应式更新 UI。
