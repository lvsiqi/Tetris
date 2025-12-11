# 微信小游戏迁移进度记录

## 项目概述

将 Vue 3 俄罗斯方块 H5 游戏迁移到微信小游戏平台。

**开始时间**: 2024-12-11

---

## 迁移策略

### 核心原则
1. **不修改原 H5 项目代码**
2. **复用游戏核心逻辑** (90%+ 复用率)
3. **通过适配层隔离平台差异**
4. **自绘 UI 替代 Vue 组件**

### 目录结构规划

```
minigame/
├── adapters/           # 平台适配层
│   ├── index.js        # 统一导出
│   ├── canvas.js       # Canvas API 适配
│   ├── audio.js        # 音效系统适配
│   ├── request.js      # 网络请求适配
│   └── device.js       # 设备 API 适配
│
├── game/               # 游戏核心 (从 H5 复制并适配)
│   ├── config/         # 配置文件
│   ├── core/           # 核心引擎
│   ├── models/         # 数据模型
│   ├── systems/        # 子系统
│   ├── themes/         # 视觉主题
│   └── utils/          # 工具函数
│
├── ui/                 # 自绘 UI
│   ├── GameUI.js       # 游戏主界面
│   ├── TouchControls.js # 触摸控制
│   ├── GameOverModal.js # 游戏结束弹窗
│   └── Leaderboard.js  # 排行榜
│
├── api/                # API 层
│   └── userScore.js    # 用户分数 API
│
├── audio/              # 音效资源
│   └── *.mp3           # 预制音效文件
│
├── game.js             # 游戏入口
├── game.json           # 小游戏配置
└── project.config.json # 项目配置
```

---

## 任务清单

### 阶段一：项目初始化
- [x] 创建 minigame 目录
- [x] 创建进度文档
- [x] 创建小游戏基础配置文件 (project.config.json, game.json)
- [x] 创建目录结构

### 阶段二：适配层开发
- [x] adapters/index.js - 统一导出
- [x] canvas.js - Canvas API 适配
  - [x] `createOffscreenCanvas()` 替代 `document.createElement('canvas')`
  - [x] `devicePixelRatio` 获取方式
  - [x] `getMainCanvas()` 获取主画布
- [x] device.js - 设备 API 适配
  - [x] `requestAnimationFrame` 适配
  - [x] `cancelAnimationFrame` 适配
  - [x] `requestIdleCallback` 适配 (setTimeout 模拟)
  - [x] `vibrate` 震动适配
  - [x] 屏幕尺寸获取
- [x] audio.js - 音效系统适配框架
  - [x] `InnerAudioContext` 封装
  - [x] 音效池管理
  - [ ] 预制音效文件 (待添加)
- [x] request.js - 网络请求适配
  - [x] `wx.request` 封装
  - [x] 用户登录流程 (wx.login)
  - [x] API 签名认证

### 阶段三：游戏核心迁移
- [x] 复制 game/config/ (无需修改)
- [x] 复制 game/models/ (无需修改)
- [x] 复制 game/utils/ (无需修改)
- [x] 复制 game/themes/ (31个主题全部复制)
- [x] 适配 game/core/TetrisEngine.js (RAF、performance.now)
- [ ] 适配 game/core/InputManager.js (暂不需要，使用TouchControls替代)
- [x] 适配 game/systems/TetrisRenderer.js (离屏Canvas、DPR)
- [x] 重写 game/systems/SoundManager.js (使用适配层)
- [x] 适配 game/systems/HapticManager.js (使用适配层)
- [x] 复制 game/systems/ParticleSystem.js (无需修改)
- [x] 复制 game/systems/ScoringSystem.js (无需修改)
- [x] 复制 game/systems/BombSystem.js (无需修改)

### 阶段四：UI 开发
- [x] TouchControls.js - 虚拟按键 (长按支持、多点触控)
- [x] GameUI.js - 分数/等级/预览区/按钮绘制
- [x] game.js - 游戏入口文件
- [ ] GameOverModal.js - 游戏结束弹窗 (已集成到GameUI)
- [ ] Leaderboard.js - 排行榜 (待开发)

### 阶段五：API 层
- [x] 用户登录 (wx.login) - 已在 adapters/request.js 实现
- [x] 分数上传/获取 - 已在 adapters/request.js 实现
- [x] 排行榜获取 - 已在 adapters/request.js 实现

### 阶段六：测试优化
- [ ] 功能测试
- [ ] 性能优化
- [ ] 多机型适配

---

## 工作日志

### 2024-12-11

**Session 1**
- [x] 创建 minigame 目录
- [x] 创建进度文档 PROGRESS.md
- [x] 创建小游戏配置文件:
  - project.config.json (微信开发者工具配置)
  - game.json (小游戏配置)
- [x] 创建目录结构: adapters/, game/, ui/, api/, audio/
- [x] 完成适配层开发:
  - adapters/index.js - 统一导出
  - adapters/canvas.js - Canvas API 适配 (离屏Canvas、主Canvas、DPR)
  - adapters/device.js - 设备 API 适配 (RAF、震动、屏幕信息)
  - adapters/request.js - 网络请求适配 (wx.request、登录、签名)
  - adapters/audio.js - 音效系统框架 (音效池、InnerAudioContext)
- [x] 复制游戏核心文件:
  - game/config/*.js (3个配置文件)
  - game/models/*.js (2个模型文件)
  - game/utils/*.js (4个工具文件)
  - game/themes/*.js (31个主题文件)
  - game/systems/ParticleSystem.js, ScoringSystem.js, BombSystem.js
- [x] 适配游戏核心引擎:
  - game/core/TetrisEngine.js - 适配 RAF 和 performance.now
  - game/systems/TetrisRenderer.js - 适配离屏Canvas和DPR
  - game/systems/SoundManager.js - 重写为使用适配层
  - game/systems/HapticManager.js - 重写为使用适配层
- [x] 开发 UI 组件:
  - ui/TouchControls.js - 虚拟按键控制器
  - ui/GameUI.js - 游戏主界面绘制
  - game.js - 游戏入口文件
- 下一步：添加音效文件、测试调试

---

## 需要适配的 API 清单

| 浏览器 API | 微信小游戏 API | 文件位置 |
|-----------|---------------|---------|
| `requestAnimationFrame` | `wx.requestAnimationFrame` | TetrisEngine.js, InputManager.js |
| `cancelAnimationFrame` | `wx.cancelAnimationFrame` | TetrisEngine.js, InputManager.js |
| `document.createElement('canvas')` | `wx.createOffscreenCanvas` | TetrisRenderer.js |
| `window.devicePixelRatio` | `wx.getSystemInfoSync().pixelRatio` | TetrisRenderer.js |
| `window.requestIdleCallback` | `setTimeout` | TetrisRenderer.js |
| `navigator.vibrate` | `wx.vibrateShort/Long` | HapticManager.js |
| `fetch` | `wx.request` | userScore.js |
| `AudioContext` | `wx.createInnerAudioContext` | SoundManager.js |
| `FingerprintJS` | `wx.login` + openid | userScore.js |

---

## 注意事项

1. **音效系统**是最大的工作量，需要：
   - 预制所有音效为 mp3 文件
   - 实现音效池管理
   - 处理音效并发播放

2. **触摸控制**需要自绘虚拟按键，支持：
   - 长按连续移动
   - 多点触控

3. **性能优化**：
   - 微信小游戏内存限制更严格
   - 需要控制粒子数量
   - 主题懒加载策略保持不变

---

## 复用文件清单 (可直接复制)

以下文件可以直接从 H5 项目复制，无需修改：

```
src/game/config/constants.js    → minigame/game/config/constants.js
src/game/config/config.js       → minigame/game/config/config.js
src/game/config/gameConfig.js   → minigame/game/config/gameConfig.js
src/game/models/Arena.js        → minigame/game/models/Arena.js
src/game/models/Piece.js        → minigame/game/models/Piece.js
src/game/utils/CollisionDetector.js → minigame/game/utils/CollisionDetector.js
src/game/utils/Rules.js         → minigame/game/utils/Rules.js
src/game/utils/Randomizer.js    → minigame/game/utils/Randomizer.js
src/game/utils/BlockBehavior.js → minigame/game/utils/BlockBehavior.js
src/game/systems/ScoringSystem.js → minigame/game/systems/ScoringSystem.js
src/game/systems/ParticleSystem.js → minigame/game/systems/ParticleSystem.js
src/game/systems/BombSystem.js  → minigame/game/systems/BombSystem.js
src/game/themes/*.js            → minigame/game/themes/*.js (全部31个主题)
```
