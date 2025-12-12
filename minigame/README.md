# Tetris Minigame (微信小游戏版)

这是一个基于 Canvas 开发的高性能俄罗斯方块微信小游戏。本项目是从父目录的 Vue 项目迁移并重构而来，针对微信小游戏环境进行了专门的优化。

## 目录结构

```
minigame/
├── game.js                 # 游戏入口文件，负责初始化和连接各模块
├── game.json               # 微信小游戏配置
├── project.config.json     # 项目配置文件
├── adapters/               # 平台适配层 (处理微信小游戏 API 差异)
│   ├── canvas.js           # Canvas 创建适配
│   ├── audio.js            # 音频播放适配
│   ├── device.js           # 设备信息与定时器适配
│   └── request.js          # 网络请求适配
├── game/                   # 游戏核心逻辑
│   ├── config/             # 游戏配置 (常量、参数、主题阈值)
│   ├── core/               # 核心引擎 (TetrisEngine)
│   ├── models/             # 数据模型 (Arena, Piece)
│   ├── systems/            # 子系统 (计分、音效、震动、粒子等)
│   ├── themes/             # 主题绘制逻辑 (24种主题)
│   └── utils/              # 工具类 (碰撞检测、随机生成等)
└── ui/                     # UI 与 渲染
    ├── GameUI.js           # UI 逻辑
    ├── TouchControls.js    # 触摸控制逻辑
    └── renderer/           # 渲染器核心
        ├── GameRenderer.js # 主渲染器 (管理分层渲染)
        ├── InputController.js # 输入控制器
        ├── LayoutManager.js   # 布局管理
        └── layers/         # 各个渲染层 (背景、游戏盘、特效、HUD、控制)
```

## 架构设计

本项目采用了 **逻辑与渲染分离** 的架构，并针对性能进行了分层渲染优化。

### 1. 核心引擎 (`game/core/TetrisEngine.js`)
负责纯粹的游戏逻辑，不直接操作 Canvas。
- 管理游戏状态 (Ready, Playing, Paused, GameOver)
- 处理方块移动、旋转、锁定、消除
- 依赖注入：通过构造函数注入 Renderer, SoundManager, HapticManager 等系统。

### 2. 渲染系统

渲染系统分为两层：

*   **UI 渲染器 (`ui/renderer/GameRenderer.js`)**:
    *   采用 **5 层 Canvas 架构** 优化性能：
        1.  `BackgroundLayer`: 动态星空背景 (低频更新)
        2.  `GameBoardLayer`: 游戏主画面 (高频更新)
        3.  `EffectsLayer`: 特效层 (高频更新，透明背景)
        4.  `HudLayer`: 顶部信息面板 (中频更新)
        5.  `ControlsLayer`: 底部控制按钮 (低频更新)
    *   使用 `LayoutManager` 适配不同屏幕尺寸。

*   **核心渲染器 (`game/systems/TetrisRenderer.js`)**:
    *   专注于游戏区域内的方块绘制。
    *   支持 **主题系统**，根据分数动态切换绘制策略。
    *   使用离屏 Canvas (`staticCanvas`) 缓存静态内容。

### 3. 输入系统 (`ui/renderer/InputController.js`)
*   统一处理微信小游戏的 `onTouchStart`, `onTouchMove`, `onTouchEnd` 事件。
*   将触摸坐标映射为游戏动作 (Move, Rotate, Drop 等)。
*   支持长按连续触发 (如长按移动)。

### 4. 适配层 (`adapters/`)
为了保持核心代码的通用性，所有平台相关的 API 都被封装在适配层中：
*   `createOffscreenCanvas`: 替代 `document.createElement('canvas')`
*   `requestAnimationFrame`: 适配微信的定时器
*   `initAudio`: 适配微信的 `wx.createInnerAudioContext`

## 游戏配置

*   **`game/config/constants.js`**: 定义行列数、方块形状、颜色、踢墙规则 (SRS) 等常量。
*   **`game/config/gameConfig.js`**: 定义分数里程碑 (`SCORE_MILESTONES`) 和主题解锁阈值 (`THEME_THRESHOLDS`)。

## 开发指南

### 添加新主题
1.  在 `game/themes/` 下创建新的主题文件 (如 `myTheme.js`)，实现 `draw` 和 `lock` 方法。
2.  在 `game/systems/TetrisRenderer.js` 中引入并注册该主题。
3.  在 `game/config/gameConfig.js` 中设置该主题的解锁分数。

### 修改游戏参数
*   调整 `game/config/config.js` 中的 `FPS`, `DROP_INTERVAL`, `LOCK_DELAY` 等参数可改变游戏手感。

## 注意事项

*   **无 DOM 环境**: 微信小游戏没有 DOM，所有 UI 必须画在 Canvas 上。不要使用 `document` 或 `window` 对象，请使用 `adapters` 提供的替代方案。
*   **性能优化**: 尽量利用离屏 Canvas 和分层渲染，减少全屏重绘。
