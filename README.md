# Vue 3 俄罗斯方块 (Tetris H5)

基于 Vue 3 + Vite 构建的高性能 H5 俄罗斯方块游戏。采用模块化架构，支持桌面/移动双端适配，内置 **24 种视觉主题**、AI 自动对战系统和丰富的游戏策略机制。

## 目录结构

```
vue-tetris-h5/
├── dist/               # 打包输出目录
├── public/             # 静态资源
├── src/
│   ├── api/            # API 交互模块 (用户分数等)
│   ├── components/     # UI 组件
│   │   ├── GameControls.vue    # 游戏操作说明
│   │   ├── GameOverModal.vue   # 游戏结束弹窗
│   │   ├── GameStats.vue       # 游戏状态面板
│   │   ├── GarbageQueue.vue    # 垃圾行双槽位显示 (TETR.IO风格)
│   │   ├── Leaderboard.vue     # 排行榜
│   │   ├── MobileControls.vue  # 移动端控制器
│   │   ├── NextQueue.vue       # 下一方块队列 (桌面/移动硬核模式)
│   │   ├── OpponentBoard.vue   # 对手棋盘显示 (联机模式)
│   │   ├── SeasonBackground.vue# 四季动态背景 (桌面端)
│   │   └── ThemeSwitcher.vue   # 主题切换器
│   ├── composables/    # Vue 组合式函数 (游戏逻辑与UI的桥梁)
│   │   ├── useGameLogic.js     # 核心游戏逻辑绑定
│   │   ├── useGameState.js     # 状态管理
│   │   ├── useLeaderboard.js   # 排行榜状态
│   │   ├── useMultiplayer.js   # 联机对战逻辑
│   │   └── useTouchControls.js # 触摸控制封装
    ├── game/           # 游戏核心引擎 (独立于 Vue)
    │   ├── ai/         # AI 智能体 (TetrisAI, ai.worker.js)
    │   ├── config/     # 配置文件 (常量、参数、AI配置)
│   │   ├── core/       # 核心类 (Engine, InputManager)
│   │   ├── input/      # 输入适配器 (Keyboard, Touch, Gamepad)
│   │   ├── models/     # 数据模型 (Piece, Arena)
│   │   ├── systems/    # 子系统 (Renderer, Sound, Particles, Scoring, Bomb, Haptic)
│   │   ├── themes/     # 视觉主题策略 (24种主题)
│   │   └── utils/      # 工具函数 (Rules, Collision, Randomizer)
│   ├── styles/         # CSS 样式文件 (分模块管理)
│   ├── App.vue         # 主应用组件
│   └── main.js         # 入口文件
├── index.html          # HTML 入口
├── package.json        # 项目配置
└── vite.config.js      # Vite 构建配置
```

## 1. 双端页面布局

项目采用 Flexbox 响应式布局，通过 CSS 变量实现主题定制。

### 桌面端
- **左右分栏结构**：左侧游戏主区域，右侧信息面板（下一方块队列、Hold、统计信息）
- **视觉风格**：macOS 毛玻璃风格，`backdrop-filter` 磨砂透明效果
- **下一方块队列**：显示接下来 5 个方块，带 Bag 分隔线指示
- **四季动态背景**：每 15 秒自动切换季节主题
  - 春：夜雨粒子效果 —「夜来风雨声，花落知多少」
  - 夏：萤火虫效果 —「轻罗小扇扑流萤」
  - 秋：星空闪烁 —「星垂平野阔，月涌大江流」
  - 冬：雪花飘落 —「柴门闻犬吠，风雪夜归人」

### 移动端
- **断点**：`max-width: 768px`
- **普通模式**：精简界面，隐藏下一方块队列
- **硬核模式**：显示下一方块队列，提供完整信息（可在设置中切换）
- **触摸控制**：虚拟方向键 + 操作按钮，支持 DAS/ARR 长按加速
- **震动反馈**：支持触觉反馈（可关闭）

## 2. 游戏引擎架构

游戏核心逻辑与 UI 框架解耦，主要由 `TetrisEngine` 类驱动。

### 核心模块
| 模块 | 职责 |
|------|------|
| **TetrisEngine** | 游戏主循环、状态机管理 (READY/PLAYING/PAUSED/GAME_OVER) |
| **Arena** | 网格数据管理、碰撞检测、行消除逻辑 |
| **Piece** | 方块状态（坐标、旋转、形状矩阵） |
| **InputManager** | 统一管理键盘、手柄、触摸输入 |
| **TetrisRenderer** | Canvas 2D 渲染，支持分层渲染和主题切换 |
| **ParticleSystem** | 粒子特效系统（对象池优化） |
| **ScoringSystem** | 评分逻辑（T-Spin、B2B、**Combo**） - Combo 状态由该系统统一管理 |
| **GravitySystem** | 现代重力物理系统（TETR.IO 风格连续重力、亚格坐标、软降加速） |
| **GarbageSystem** | 垃圾行攻击系统（双槽位、坦克机制、B2B 充能） - 计算攻击时使用 ScoringSystem 的 Combo |
| **BombSystem** | 炸弹爆炸逻辑与特效协调 |
| **SoundManager** | 音效管理 |
| **HapticManager** | 触觉反馈管理 |

### 性能优化
- **AI Web Worker 架构**：将 AI 的 BFS 路径搜索逻辑迁移至后台线程（Web Worker），彻底解决计算密集型操作导致的主线程掉帧问题。
- **UI 更新解耦**：在 AI 高频操作模式下，对 Vue 响应式更新进行节流处理（约 16fps），避免“UI 更新风暴”导致的渲染性能瓶颈。
- **分层渲染**：静态方块使用离屏 Canvas 缓存，仅变化时重绘。
- **对象池**：Grid 对象池、粒子对象池，减少 GC 压力。
- **Write-Pointer 删除**：粒子更新使用 O(n) 复杂度算法替代 splice。
- **浅比较 Watch**：NextQueue 组件避免不必要的深度监听。
- **防抖机制**：主题切换 500ms 防抖，避免频繁切换。
- **数据脱敏 (De-Proxy)**：在与 Worker 通信前对 Vue Proxy 对象进行脱敏处理，确保跨线程通信的稳定性。

## 3. 渲染与主题系统

渲染系统基于 HTML5 Canvas 2D，采用**策略模式**实现多主题切换。

### 24 种视觉主题
主题随分数解锁，覆盖多种艺术风格：

| 分数阈值 | 主题 | 风格 |
|---------|------|------|
| 0 | classic | 经典风格 |
| 100 | pixel | 复古像素 |
| 500 | glitch | 信号故障 |
| 1,000 | origami | 极简折纸 |
| 2,000 | bubble | 梦幻气泡 |
| 3,000 | lego | 积木拼接 |
| 4,500 | comic | 美漫风格 |
| 6,000 | chalk | 粉笔涂鸦 |
| 8,000 | jelly | Q弹果冻 |
| 10,000 | go | 围棋云子 |
| 11,000 | steampunk | 蒸汽朋克 |
| 12,500 | ascii | 代码矩阵 |
| 15,000 | chineseChess | 中国象棋 |
| 18,000 | runes | 远古符文 |
| 22,000 | alchemy | 神秘炼金 |
| 26,000 | blueprint | 工程蓝图 |
| 32,000 | neon | 赛博霓虹 |
| 40,000 | stainedglass | 彩绘玻璃 |
| 50,000 | crystal | 棱镜晶体 |
| 65,000 | porcelain | 青花瓷 |
| 80,000 | circuit | 电子回路 |
| 95,000 | constellation | 星际星座 |
| 110,000 | hologram | 全息投影 |
| 120,000 | universe | 浩瀚宇宙 |

### 主题预加载机制
- **分数预加载**：达到下一主题解锁阈值 70% 时自动预加载
- **相邻预加载**：手动切换主题时预加载前后相邻主题
- **空闲加载**：使用 `requestIdleCallback` 在浏览器空闲时加载
- **防重复**：`loadedStrategies` 缓存 + `loadingThemes` 状态双重检查

## 4. 游戏模式

项目支持两种游戏模式，可通过模式切换按钮随时切换（游戏进行中除外）。

### 经典模式 (Classic)
- **目标**：无尽模式，追求最高分数
- **规则**：随等级提升重力加速，挑战生存极限
- **排行榜**：按最高分数排名

### 40 行竞速 (Sprint)
- **目标**：以最快速度消除 40 行
- **规则**：固定重力等级，纯粹比拼操作速度
- **计时器**：实时显示用时，精确到毫秒
- **排行榜**：按完成用时排名（用时越短越好）
- **胜负判定**：
  - 成功消除 40 行 → 挑战成功，记录用时
  - 方块堆满 → 挑战失败

### 双排行榜系统
- 两种模式各自独立排行榜
- 排行榜面板支持 Tab 切换查看
- 经典模式显示：排名、玩家、段位、分数
- 竞速模式显示：排名、玩家、留言、用时

## 5. 游戏规则与评分

严格遵循现代俄罗斯方块标准 (Guideline) 实现。

### 旋转系统 (SRS)
- 超级旋转系统 (Super Rotation System)
- 踢墙 (Wall Kicks)，含 I/T 型特殊踢墙表
- 支持 180° 旋转

### 随机生成器
- 7-Bag 随机算法，保证方块序列公平性
- **炸弹方块**：按 Bag 生成，每个 Bag (7个方块) 有 15% 概率包含一个炸弹（`BOMB_BAG_PROBABILITY`）
- **规则限制**：炸弹爆炸产生的消行不计入攻击力，且会重置 Combo 和 B2B 状态。

### 评分系统
| 操作 | 基础分 |
|------|--------|
| Single | 100 |
| Double | 300 |
| Triple | 500 |
| Tetris | 800 |
| T-Spin | 400-1600 |
| T-Spin Mini | 100-600 |
| All-Spin | 400/行 |
| Perfect Clear | 2000 |
| Combo | +50/连击 |
| Back-to-Back | ×1.5 |

### 分数里程碑
从「初出茅庐」到「不朽传奇」共 22 个成就阶段，最高「Holy Shit!」(150,000分)

### 辅助功能
- **Ghost Piece**：幽灵方块显示落点预览
- **Hold**：暂存功能
- **Lock Delay**：落地后锁定延迟 (350ms)，允许滑步操作
- **Lock Reset**：最多 15 次锁定重置（适应现代重力系统）

## 6. 现代重力系统

项目实现了 **TETR.IO 风格的现代重力系统**，提供流畅的下落体验和精确的物理控制。

### 核心概念

#### G 值 (Gravity Value)
重力单位为「行/帧」（基于 60fps）：
- `G = 1/60`：每帧下落 1/60 格，即 1 秒下落 1 格
- `G = 1`：每帧下落 1 格（1G 模式，60 格/秒）
- `G = 20`：每帧下落 20 格（20G 瞬落模式）

#### 双坐标系统
方块使用双 Y 坐标实现亚格精度：
- `intY`：整数坐标，用于渲染和碰撞检测
- `floatY`：浮点坐标，用于重力物理计算

### 20 级重力曲线

| 等级 | G 值 | 下落速度 |
|------|------|----------|
| Lv1-5 | 1/60 ~ 1/30 | 新手舒适区（0.5-1 秒/格） |
| Lv6-10 | 1/24 ~ 1/7 | 进阶挑战区（0.1-0.4 秒/格） |
| Lv11-15 | 1/6 ~ 1/2 | 高手反应区（10-30 格/秒） |
| Lv16-20 | 1/1.5 ~ 20 | 大师极限区（接近瞬落） |

### 软降机制

软降速度计算公式：
```
effectiveGravity = max(baseGravity × SOFT_DROP_MULTIPLIER, SOFT_DROP_MIN_GRAVITY)
```

- `SOFT_DROP_MULTIPLIER = 20`：软降时重力放大 20 倍
- `SOFT_DROP_MIN_GRAVITY = 1`：软降最小速度为 1G（60 格/秒）

这确保了低等级软降也足够快，高等级时则保持原有的快速下落。

### 帧归一化

重力增量根据实际帧时间归一化，保证不同帧率下行为一致：
```javascript
gravityDelta = G × (dt / 16.67ms)
```

### 配置参数

在 `src/game/config/config.js` 中可调整：
```javascript
SOFT_DROP_MULTIPLIER = 20    // 软降倍率
SOFT_DROP_MIN_GRAVITY = 1    // 软降最小速度 (G 值)
GRAVITY_CURVE = [...]        // 20 级重力曲线
MAX_LOCK_RESETS = 15         // 锁定重置次数上限
```

### 炸弹方块
- **触发条件**：炸弹方块锁定时触发
- **爆炸范围**：以炸弹为中心的 3×3 区域
- **视觉效果**：动态闪烁 + 爆炸粒子 + 冲击波
- **AI 策略**：智能评估炸弹对局面的改善程度（封闭空洞消除加成）

## 7. AI 自动对战系统

内置高性能 AI，可接管玩家操作，支持从低速到 20G 极限模式的全速度段。

### 核心算法
- **启发式评估**：基于 Dellacherie / El-Tetris 算法，借鉴 Cold Clear / MisaMino 优化
- **路径搜索**：BFS 广度优先搜索，支持旋转钻入 (Spin/Tuck)，记录 kickIndex 用于准确的 T-Spin 检测
- **前瞻机制**：Beam Search 2 步前瞻（BEAM_WIDTH=8），评估当前+下一方块最佳组合
- **Hold 评估**：同时评估使用当前方块和 Hold 交换后的最优解
- **状态限制**：最大搜索 50,000 状态，防止极端情况卡死

### 评估权重体系

#### 基础评估（El-Tetris 风格）
| 权重 | 值 | 说明 |
|------|-----|------|
| landingHeight | -4.5 | 落点高度惩罚 |
| rowsEliminated | 3.4 | 消行基础奖励 |
| rowTransitions | -3.2 | 行方向空实交替惩罚 |
| columnTransitions | -9.3 | 列方向空实交替惩罚（最重要） |
| holes | -7.89 | 空洞基础惩罚（深度加权） |
| wells | -3.39 | 井深惩罚（I 槽会被抵消） |
| bumpiness | -0.5 | 表面平整度惩罚 |

#### 消行阶梯奖励
鼓励多消，Tetris(4消) 获得最高奖励：
| 消行数 | 倍率 | 实际奖励 |
|--------|------|----------|
| 1消 | 1.0× | 3.4 |
| 2消 | 2.2× | 15.0 |
| 3消 | 3.5× | 35.7 |
| 4消 | 6.0× | 81.6 |

#### I 槽管理（Tetris 井策略）
- **位置**：默认右侧第 10 列（iWellColumn=9）
- **有效深度**：2-8 格（放宽条件，便于形成）
- **奖励机制**：有效 I 槽时抵消井惩罚 + 额外奖励（iWellBonus=4.0）
- **Bumpiness 排除**：I 槽列不计入平整度计算

#### T-Spin / All-Spin 奖励
T-Spin 奖励与消行数挂钩，不鼓励空转炫技：
| 类型 | 0消 | 1消 | 2消 | 3消 |
|------|-----|-----|-----|-----|
| T-Spin | 0 | +3.0 | +6.0 | +10.0 |
| T-Spin Mini | 0 | +1.0 | +2.0 | - |
| All-Spin | 默认关闭（可配置） |

#### 生存策略
AI 会根据当前高度自动切换策略：

| 阶段 | 触发高度 | 行为 |
|------|----------|------|
| 正常模式 | < 12 | 追求高效消行和 Tetris |
| 警戒模式 | ≥ 12 | 指数级高度惩罚开始生效 |
| 生存模式 | ≥ 14 | 消行奖励 ×1.5，T-Spin 奖励 ×0.3 |

#### 炸弹评估
- **智能评估**：对比炸前炸后局面改善程度
- **封闭空洞检测**：使用洪水填充算法，炸开封闭空洞额外加分
- **生存模式折扣**：高危时降低炸弹奖励，避免冒险策略

### 20G 极限模式适配
20G 模式下（每帧下落 20 格），AI 采用特殊策略：
- **瞬间执行**：收到路径后立即执行所有动作（IRS/IHS 策略）
- **跳过思考延迟**：不等待正常思考延迟，立即请求计算
- **利用 Lock Delay**：在 400ms 锁定延迟内完成操作

### 拟人化表现
- **软降模拟**：复用手动软降逻辑，视觉速度与手动一致
- **操作可视化**：自动演示 BFS 计算的移动路径
- **动态速度**：高等级下动作间隔更短（MIN_AI_ACTION_DELAY=8ms）

### 配置文件
所有 AI 权重参数集中在 `src/game/config/aiConfig.js`：
```javascript
// 消行阶梯奖励
lineClearMultiplier: { 1: 1.0, 2: 2.2, 3: 3.5, 4: 6.0 }

// I 槽管理
iWellBonus: 4.0
iWellColumn: 9
iWellMinDepth: 2
iWellMaxDepth: 8

// T-Spin 奖励（与消行挂钩）
tSpinBonus: { 0: 0, 1: 3.0, 2: 6.0, 3: 10.0 }

// 生存策略
heightPenaltyThreshold: 12
survivalModeThreshold: 14
```

### 启动方式
- **桌面端**：点击 "AI" 按钮 或 按 `U` 键
- **移动端**：长按 "180°旋转" 按钮

## 8. 操作说明

### 桌面端键盘
| 按键 | 功能 |
|------|------|
| ← → | 左右移动 |
| ↓ | 软降 |
| ↑ / X | 顺时针旋转 |
| Z | 逆时针旋转 |
| A | 180° 旋转 |
| Space | 硬降 |
| C / Shift | Hold |
| P / Esc | 暂停 |
| L | 锁定/解锁主题 |
| [ ] | 切换主题 |
| U | 开关 AI |

### 移动端触摸
- **方向键**：左右移动、软降
- **A/B 按钮**：顺/逆时针旋转
- **硬降按钮**：立即落下
- **Hold 按钮**：暂存
- **长按开始键 (800ms)**：打开多人游戏大厅
- **长按 180°**：开关 AI

## 9. UI 组件架构

项目采用组件化开发，将 UI 拆分为独立的 Vue 组件：

| 组件 | 功能 |
|------|------|
| **App.vue** | 顶层容器，游戏引擎初始化 |
| **NextQueue** | 下一方块队列显示（桌面端/移动硬核模式） |
| **SeasonBackground** | 四季动态背景（Canvas 2D 粒子系统） |
| **GameControls** | 桌面端操作说明面板 |
| **GameStats** | 分数、等级、消除行数显示 |
| **MobileControls** | 移动端触摸控制（虚拟按键） |
| **ThemeSwitcher** | 主题切换（滚轮/滑动交互） |
| **Leaderboard** | 排行榜展示 |
| **GameOverModal** | 游戏结束弹窗（分数提交、重开） |
| **GarbageQueue** | 垃圾行双槽位显示（TETR.IO 风格机甲 UI） |
| **OpponentBoard** | 对手棋盘实时显示（联机模式，定时快照同步） |

## 10. 开发运行

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 本地预览打包结果
npm run preview
```

## 11. 配置说明

### API 配置
在 `src/game/config/gameConfig.js` 中修改后端地址：
```javascript
export const API_CONFIG = {
    BASE_URL: 'http://localhost:9000',
    SECRET: 'game-server-2024'
}
```

### 游戏参数配置
在 `src/game/config/config.js` 和 `gameConfig.js` 中调整：
```javascript
// 基础参数
LOCK_DELAY_MS = 350       // 锁定延迟
DAS = 130                 // 延迟自动移动
ARR = 25                  // 自动重复速率
MAX_LOCK_RESETS = 15      // 锁定重置次数上限

// 重力系统
SOFT_DROP_MULTIPLIER = 20     // 软降倍率
SOFT_DROP_MIN_GRAVITY = 1     // 软降最小速度 (G 值)
GRAVITY_CURVE = [...]         // 20 级重力曲线

// AI 配置
MIN_AI_ACTION_DELAY = 8           // AI 动作间隔下限 (ms)
AI_THINK_DELAY_BASE = 100         // AI 思考延迟基础值 (ms)
AI_THINK_DELAY_DECREASE = 8       // 每级减少的思考时间 (ms)

// 其他
BOMB_BAG_PROBABILITY = 0.15   // 每个 Bag 出现炸弹的概率
GHOST_ALPHA = 0.35            // 幽灵方块透明度
DEFAULT_SERVER_URL = 'ws://...' // 默认 WebSocket 服务器地址
BOARD_SNAPSHOT_THROTTLE = 1000  // 对手棋盘快照同步间隔（毫秒）
```

### AI 配置
在 `src/game/config/aiConfig.js` 中调整权重参数。

### 构建配置
在 `vite.config.js` 中：
```javascript
build: {
  minify: 'terser',
  terserOptions: {
    compress: {
      drop_console: true,
      drop_debugger: true
    }
  }
}
```

## 12. 技术栈

- **前端框架**：Vue 3 (Composition API)
- **构建工具**：Vite
- **渲染引擎**：HTML5 Canvas 2D（分层渲染 + 离屏缓存）
- **状态管理**：Vue Reactivity + Composables
- **样式方案**：CSS3 (Flexbox, CSS Variables, backdrop-filter)
- **后端通信**：WebSocket（联机对战）+ RESTful API（分数排行）
- **多线程**：Web Worker（AI 计算）

## 13. 联机对战系统

项目实现了深度定制的联机对战系统，核心逻辑位于 `useMultiplayer.js` 和 `GarbageSystem.js`。

### 垃圾行系统
采用 **TETR.IO 风格的双槽位机制**，提供竞技级对战体验：

#### 核心机制
- **双槽位设计**：左侧 Incoming（接收对手攻击）+ 右侧 Outgoing（发送给对手的攻击）
- **进攻性坦克 (Tank Delay)**：攻击累积 800ms 后统一发送，每次消行重置计时器，支持连续进攻
- **防御性坦克**：消行时锁定垃圾行插入，本次方块锁定不会插入垃圾行（不影响垃圾行激活状态）
- **Multiplier Combo 系统**：伤害 = 基础伤害 × (1 + 0.25 × Combo)，高 Combo 指数增长
- **B2B Surge 充能**：B2B 等级 ≥ 4 时触发充能，下次 Difficult Clear 释放额外伤害
- **两阶段状态机**：垃圾行状态 pending（橙黄/待激活）→ active（红色/已激活）
- **Windup 分批发送**：大量攻击（>8行）分批发送（每批4行，间隔500ms），防止瞬间暴毙
- **抵消机制**：消行产生的攻击可优先抵消接收槽中的垃圾行（支持 LIFO/FIFO 策略）
- **洞口独立性**：每次消行产生的垃圾行有独立洞口，坦克合并发送时保留各自洞口

#### 视觉效果
- **科幻机甲 UI**：分段式能量槽设计，根据状态自动变色
  - 待激活（pending）：橙黄色
  - 已激活（active）：红色 + 呼吸灯动画
- **流星攻击特效**：攻击数字伴随蓝色光迹飞向对手槽位
- **呼吸灯动画**：已激活垃圾行脉冲闪烁警示

#### 难度预设
提供 5 种可配置的对战模式：
- **单机练习**：快速反馈，适合熟悉机制
- **标准模式**：遵循 TETR.IO 规则，平衡竞技
- **休闲模式**：更长反应时间，适合新手
- **竞技模式**：更短延迟，高手对决
- **极限模式**：瞬间激活，无上限挑战

### 网络通信
- **WebSocket 实时同步**：基于自定义协议的双向通信
- **配置中心化**：WebSocket 服务器地址等关键参数已集成至 `gameConfig.js`
- **攻击确认 (ACK)**：引入攻击时间戳与确认机制，确保在高延迟网络环境下攻击显示的准确性
- **状态节流**：非关键状态 100-1000ms 节流，减少网络负载
- **断线重连**：自动重连 + 心跳保活
- **房间管理**：创建/加入/离开房间，支持准备状态和 3 秒倒计时

### 对手棋盘显示（TETR.IO 风格）
在联机对战中，实时显示对手的游戏状态，采用定时同步机制以平衡性能与体验：

#### 显示内容
- **棋盘快照**：对手的已锁定方块、当前方块、幽灵方块、Hold 方块
- **游戏状态**：分数、等级、消除行数、Combo 状态
- **垃圾行槽位**：
  - **左侧接收槽**（红色）：对手接收的垃圾行数量
  - **右侧发送槽**（动态颜色）：对手发送的攻击量，颜色随强度变化（青色 → 黄色 → 橙色 → 红色）

#### 同步机制
- **定时快照**：每隔 1 秒（`BOARD_SNAPSHOT_THROTTLE`）自动发送棋盘快照，不依赖游戏事件
- **生命周期管理**：
  - 游戏开始时启动定时器
  - 游戏结束/离开房间/断开连接时自动清理定时器
- **性能优化**：
  - Canvas 2D 缩放渲染（40% 原尺寸）
  - 深拷贝矩阵数据避免引用污染
  - 服务器自动转发快照，无需修改后端

#### 视觉设计
- **紧凑布局**：右上角固定位置，macOS 毛玻璃效果
- **芯片式 UI**：分数、等级、Combo 信息使用芯片标签，防止文本溢出
- **迷你槽位**：6px 宽度的垃圾行指示器，带数值和颜色渐变
- **响应式缩放**：移动端自动缩小至 70%，适配小屏幕

## 14. 项目特色

### 架构设计
- ✅ **游戏引擎与 UI 完全解耦**：核心逻辑独立于 Vue，可移植到其他框架
- ✅ **策略模式**：24 种主题动态切换，支持热插拔
- ✅ **事件驱动**：回调机制实现松耦合通信
- ✅ **原子操作**：关键逻辑合并操作，消除时间窗口问题

### 性能优化
- ✅ **AI Web Worker**：路径搜索移至后台线程，主线程零掉帧
- ✅ **分层渲染**：静态方块离屏缓存 + Dirty Flag 按需重绘
- ✅ **对象池**：Grid 池 + 粒子池，减少 GC 压力
- ✅ **节流机制**：UI 更新节流至 10fps，回调次数减少 83%
- ✅ **数据脱敏**：Vue Proxy 对象跨线程通信前处理

### 代码质量
- ✅ **模块化设计**：系统职责清晰，易于测试和维护
- ✅ **配置化管理**：所有参数集中配置，支持自定义
- ✅ **错误处理**：完善的边界检查和异常处理
- ✅ **向后兼容**：废弃方法标记 `@deprecated`，平滑过渡

## 15. 更新日志

详见 [CHANGELOG.md](CHANGELOG.md)

## 16. 贡献指南

欢迎提交 Issue 和 Pull Request！

## 17. 开源协议

MIT License
