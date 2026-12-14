# Vue 3 俄罗斯方块 (Tetris H5)

基于 Vue 3 + Vite 构建的高性能 H5 俄罗斯方块游戏。采用模块化架构，内置 **26 种视觉主题**、AI 自动对战系统和丰富的游戏策略机制。

界面已升级为 **自适应竞技场布局**：棋盘随视口缩放，桌面 / 平板 / 手机横竖屏均有独立排版；新增首页、统一 HUD、右侧排行榜抽屉与移动端菜单。玩法、主题与联机协议保持不变。

## 界面预览

| 桌面端 · 首页 | 桌面端 · 对局 |
| --- | --- |
| ![桌面端首页](docs/design-v2/home-desktop.webp) | ![桌面端对局](docs/design-v2/game-desktop.webp) |

| 移动端 · 首页 | 移动端 · 对局 |
| --- | --- |
| ![移动端首页](docs/design-v2/home-mobile.webp) | ![移动端对局](docs/design-v2/game-mobile.webp) |

| 移动端 · 硬核队列 | 移动端 · 菜单 |
| --- | --- |
| ![移动硬核队列](docs/design-v2/hardcore-mobile.webp) | ![移动菜单](docs/design-v2/menu-mobile.webp) |

| 桌面端 · 赛后面板 | 移动端 · 赛后面板 |
| --- | --- |
| ![桌面端赛后面板](docs/design-v2/postgame-desktop.webp) | ![移动端赛后面板](docs/design-v2/postgame-mobile.webp) |

| 桌面端 · 对手小窗 | 移动端 · 对手小窗 |
| --- | --- |
| ![桌面端对手小窗](docs/design-v2/opponent-desktop.webp) | ![移动端对手小窗](docs/design-v2/opponent-mobile.webp) |

| 主题收藏 | 战绩分享卡 |
| --- | --- |
| ![主题收藏](docs/design-v2/theme-wall-desktop.webp) | ![战绩分享卡](docs/design-v2/share-card.webp) |

| 移动端 · 训练模式 | 移动端 · 训练题库 |
| --- | --- |
| ![训练模式](docs/design-v2/training-mobile.webp) | ![训练题库](docs/design-v2/training-panel-mobile.webp) |

> 更多预览：`docs/design-v2/`（排行榜、平板）。

## 目录结构

```
vue-tetris-h5/
├── dist/               # 打包输出目录
├── public/             # 静态资源
├── src/
│   ├── api/            # API 交互模块 (用户分数等)
│   ├── components/     # UI 组件
│   │   ├── GameOverModal.vue   # 游戏结束弹窗
│   │   ├── GarbageQueue.vue    # 垃圾行双槽位显示 (TETR.IO风格)
│   │   ├── GameMenu.vue        # 游戏内菜单（模式/主题/AI/联机/排行榜/收藏）
│   │   ├── ThemeCollection.vue # 主题收藏墙
│   │   ├── ThemeThumb.vue      # 主题缩略图渲染
│   │   ├── TrainingPanel.vue   # 全 Spin 训练题库
│   │   ├── HomeScreen.vue      # 首页（模式选择 / 个人最佳 / 开始）
│   │   ├── Leaderboard.vue     # 排行榜（桌面/移动统一抽屉）
│   │   ├── MobileControls.vue  # 移动端控制器
│   │   ├── NextQueue.vue       # 下一方块队列（桌面左侧栏 / 移动硬核队列）
│   │   ├── PostGameStats.vue   # 赛后面板（PPS / 连击 / T-Spin / 消行分布）
│   │   ├── OpponentBoard.vue   # 对手棋盘显示 (联机模式)
│   │   ├── SeasonBackground.vue# 四季动态背景 (桌面端)
│   │   └── ThemeSwitcher.vue   # 移动端主题滚轮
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
│   │   ├── themes/     # 视觉主题策略 (26种主题)
│   │   └── utils/      # 工具函数 (Rules, Collision, Randomizer)
│   ├── styles/         # CSS 样式
│   │   ├── variables.css            # 设计令牌（颜色/字体/圆角/阴影/缓动）
│   │   ├── redesign-layout.css      # 应用外壳 / 舞台 / 棋盘 / 面板 / 按钮
│   │   ├── redesign-home.css        # 首页
│   │   ├── redesign-menu.css        # 游戏内菜单
│   │   ├── redesign-drawer.css      # 排行榜抽屉
│   │   ├── redesign-responsive.css  # 断点 / 横屏 / 减少动效
│   │   ├── redesign-overlays.css    # 结算 / 多人大厅 / 排行榜覆盖
│   │   ├── mobile-mech.css          # 移动端机甲皮肤
│   │   ├── base.css / effects.css    # 基础与特效
│   │   ├── components.css            # 通用组件基础样式
│   │   └── desktop-macos.css / mobile.css # 旧版兼容样式（部分仍在用）
│   ├── App.vue         # 主应用组件
│   └── main.js         # 入口文件
├── index.html          # HTML 入口
├── package.json        # 项目配置
└── vite.config.js      # Vite 构建配置
```

## 1. 自适应界面

界面不再依赖固定像素容器，而是由一块 **舞台网格（stage）** 驱动，棋盘尺寸直接由视口计算，窗口怎么变都不会裁切或溢出。

### 1.1 布局策略

| 视口 | 布局 |
| --- | --- |
| ≥ 900px（桌面 / 平板横屏） | 三栏：左栏 `HOLD + NEXT`，中间棋盘，右栏 `分数 / 主题解锁 / 快捷键 / 操作`；排行榜收进右侧抽屉 |
| < 900px 或触屏设备 | 机甲风顶部 HUD（`HOLD + NEXT` 左置、缩短计分框、主题滚轮、竖向暂停/AI/设置）+ 居中棋盘 + 底部触控区；高度不足时舞台内部纵向滚动；模式、AI、联机、排行榜收进底部菜单；硬核模式下棋盘左侧展开 6 块纵向队列 |
| 手机横屏（高度 ≤ 540px） | 棋盘占满高度居中，分数、HOLD、NEXT 固定在两侧，方向键与硬降按钮分布在左右下角 |

- **棋盘尺寸**：`--board-h` / `--board-w` 由 `min(100dvh - …)` 计算，保持 10:22 比例（20 行 + 2 行缓冲区）。
- **信息去重**：移除桌面端重复的“下一个”预览，左侧只保留一条 6 块队列。
- **排行榜**：由常驻 380px 侧栏改为可开合抽屉，游戏时不再挤压棋盘。
- **首页**：启动后先进入首页，可切换 `经典 / 40 行竞速`、查看本地最佳、开始游戏或进入多人 / 排行榜。
- **首次进入**：首页 → 开始；游戏中通过 HUD 暂停 / 菜单操作；菜单内提供返回首页。
- **移动端特色**：竖屏保留深空机甲底、分数 HUD、主题滚轮与硬核队列；暂停 / 菜单收进棋盘右侧的竖向控制舱，顶部 HUD 只保留 4 个核心模块；游戏菜单在移动端使用同一套机甲青绿面板。
- **对手小窗**：单行身份/分数 + 细线数据行 + 10px 能量槽；可拖拽、可折叠为显示头像/分数的状态条，视觉与 HUD 共用令牌。
- **主题收藏**：26 个主题的收集墙，真实主题缩略图、解锁进度、当前/锁定状态；已解锁主题可直接切换。
- **Sprint PB Pace**：记录 10/20/30/40 行分段，HUD 显示最近检查点相对个人最佳的差值。
- **战绩分享**：结算面板可生成 1080×1350 的本地战绩图并下载。
- **失焦暂停**：切换标签页或窗口失焦时自动暂停，回来时保持局面。

### 1.2 设计令牌

所有新界面共用 `src/styles/variables.css` 中的令牌；`redesign-*` 模块按“布局 / 首页 / 菜单 / 抽屉 / 响应式 / 覆盖层”拆分，`mobile-mech.css` 负责移动端机甲皮肤：

- **颜色**：`--ink-0/1/2` 底色、`--surface-1/2/3` 表面、`--line-1/2/3` 描边、`--brand` / `--brand-2` 品牌色、`--success / --danger / --warn` 状态色。
- **字体**：`--font-ui` 系统字体栈；`--font-num` 等宽数字栈，分数、计时、统计统一使用 `tabular-nums`。
- **形状**：`--radius-xs/sm/md/lg/xl`，卡片与弹窗使用 16–28px 圆角。
- **动效**：`--ease-out` / `--ease-spring`，并完整支持 `prefers-reduced-motion`。

桌面端与首页、菜单、排行榜抽屉、结算弹窗、多人大厅使用同一套令牌；移动端竖屏在令牌之上叠加 `mobile-mech.css`，保留原有的深空机甲皮肤、分数 HUD、主题滚轮与硬核队列。

### 1.3 清晰度与性能

- `TetrisRenderer` 通过 `ResizeObserver` 监听棋盘实际 CSS 宽度，计算 `renderScale`。
- Canvas 背板像素 = `300 × 660 × devicePixelRatio × renderScale`（上限 4×），窗口缩放、横竖屏切换时自动重绘，避免棋盘被拉伸发虚。
- 静态层缓存、粒子对象池、AI Worker 等原有优化保持不变。

### 1.4 本地记录

- 首页展示的“个人最佳”保存在 `localStorage` 的 `tetris.records.v1`：
  - 经典模式：最高分
  - 40 行竞速：最短完成时间（仅在成功消除 40 行后记录）
  - 额外保存 10/20/30/40 行分段（`sprintSplits`），用于实时 PB pace

### 1.5 偏好持久化

- 游戏模式（`CLASSIC / SPRINT / TRAINING`）与手动选择的主题名保存在 `tetris.preferences.v1`，刷新后恢复。
- 主题解锁基线 = `max(本局分数, 历史最高分)`；任意模式的历史最高分都会更新 `themeBest`。
- 偏好主题仍遵守解锁进度，不会绕过解锁：
  - 历史最高分已解锁该主题时，新一局直接以该主题开始。
  - 尚未解锁时，达到对应分数后自动切到该主题并保持。
- 自动解锁不会覆盖玩家手动选择的主题；手动切回 `classic` 后恢复自动解锁流程。

### 1.6 四季动态背景

桌面端每 15 秒自动切换季节主题：

- 春：夜雨粒子 —「夜来风雨声，花落知多少」
- 夏：萤火虫 —「轻罗小扇扑流萤」
- 秋：星空闪烁 —「星垂平野阔，月涌大江流」
- 冬：雪花飘落 —「柴门闻犬吠，风雪夜归人」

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
| **SoundManager** | Web Audio 合成音效：噪声瞬态 + 低频 body + 琶音 + 压缩/混响 |
| **HapticManager** | 触觉反馈管理 |

### 音效系统

- **默认全合成**：不依赖外部 wav/mp3；也可通过本地采样包替换单个音效。
- **统一配置**：`src/game/config/audioConfig.js` 集中管理 master / bus / compressor、每个音效的 `trim`、`throttle` 与目标峰值区间。
- **分层设计**：移动/旋转是高频瞬态 click；锁定是短促的中频木质 tock（无 sub 拖尾）；消行是带混响的琶音。
- **音量收敛**：触底与默认锁定控制在轻量级，避免抢过消行和音乐。
- **连击 / T-Spin**：消行和弦随 Combo 整体升调；T-Spin 额外叠一层高音闪光。
- **B2B / Perfect Clear**：B2B 叠五度，Perfect Clear 叠高音闪光与长尾音。
- **动态强度**：硬降距离影响锁定音的力度与音高；接收攻击按垃圾行数量增加警报强度。
- **事件补全**：竞速 3-2-1 / GO、升级、胜利均有独立音效。
- **防机关枪**：每次触发的音高、声像、音量带轻微随机差异，并对同类音效做最小间隔防抖。
- **混音链**：`voice -> bus -> master -> compressor -> destination`，另有短混响 send，防止叠音削波。
- **游戏内设置**：菜单底部提供主音量滑块与静音开关，写入 `tetris.preferences.v1`。
- **生命周期**：标签页切后台时挂起 AudioContext 并停止排新声音，回到前台恢复；静音时不会创建无意义的声音。
- **混音校准**：开发期用 OfflineAudioContext 逐音效测量峰值/时长，所有音效控制在设计目标区间；正式包只保留游戏内音量/静音。
- **本地采样包（可选）**：把有权使用的音频放进 `public/sounds/local/`，在 `manifest.json` 里映射 `move / rotate / land / lock / clear1-4` 等键；加载后优先使用采样，缺失时自动回退合成音。音频文件已被 gitignore，不会提交到仓库。

> 仓库不包含 TETR.IO / Techmino 的音频文件，也不会从游戏构建中提取素材。
> 如果你只在本地使用自己有权使用的采样，可通过上面的本地采样包接入；对外分发前请确认授权。

### 特效系统

- **配方集中**：`src/game/config/effectsConfig.js` 管理粒子数量、寿命衰减、棋盘冲量、攻击时长和季节切换间隔。
- **固定步长**：粒子与棋盘弹簧都在引擎的 60Hz 固定步长里更新，120Hz 屏幕上不会变快。
- **层级令牌**：`--z-board-fx / --z-hud / --z-pause / --z-opponent / --z-attack / --z-menu / --z-modal`，攻击流星不再盖住菜单和弹窗。
- **主题色一致**：消行、炸弹、硬降粒子统一走 `getRenderColor`，不再固定使用 classic 调色板。
- **减少动效**：系统 `prefers-reduced-motion` 下粒子数量降低、关闭彩带/冲击波/攻击流星；Combo/Skill 文字改为静态显示而不是闪没。
- **暂停/后台**：文字特效在暂停时隐藏，攻击层暂停时停用；季节背景在标签页隐藏时停止 RAF。
- **季节背景**：按 DPR 渲染，30s → 15s 与文档对齐，并补上 reduced-motion / visibility 处理。

> 当前不做自动性能档位；现代设备按完整预算运行。后续若需要，再在 `effectsConfig` 上追加质量档位即可。

**视觉语言**：棋盘特效统一为“能量/数据”体系——等宽数字、宽字距、细线框、冷色辉光；Combo 走青→紫→金→橙红升温，Skill/Milestone 不再使用 Comic Sans / Impact 和彩虹色。

**动效层级**：Combo 保留短促跳动（overshoot + 高连击脉冲），Skill 用精准的 scale punch，Milestone 按等级逐步增加字号、辉光、节点尺寸、持续时间和 overshoot；去掉的是卡通字体、旋转和持续晃动，而不是反馈力度。

**反馈契约**：文字进入 ≤280ms，停留时静止；退出 ≤170ms，用向上的扫描裁切收束，不再做长时间模糊淡出。Combo 只显示 1.2s 就自动收束，不常驻棋盘；三条文本车道（Combo 12% / Skill 26% / Support 19% / Milestone 38%）只占棋盘上半区。公告优先级按等级比较：Skill 等级 ≥ Milestone 时 Skill 为主、Milestone 降为小号辅助；反之 Milestone 为主。Tetris 默认 level 3，所以普通 1000 分里程碑不会挤掉 TETRIS；辅助位仍保留完整动画、颜色与收束，不是删除效果。彩带只给 Tetris / Perfect Clear，颜色收进品牌色板；本地攻击流星与跨界面飞行共用 `--attack-color`。

| 桌面端 · Combo / T-Spin | 移动端 · 里程碑 |
| --- | --- |
| ![特效文字桌面端](docs/design-v2/fx-text-desktop.webp) | ![里程碑移动端](docs/design-v2/fx-milestone.webp) |


### 性能优化
- **AI Web Worker 架构**：将 AI 的 BFS 路径搜索逻辑迁移至后台线程（Web Worker），彻底解决计算密集型操作导致的主线程掉帧问题。
- **UI 更新解耦**：在 AI 高频操作模式下，对 Vue 响应式更新进行节流处理（约 16fps），避免“UI 更新风暴”导致的渲染性能瓶颈。
- **自适应像素密度**：`ResizeObserver` 监听棋盘尺寸，Canvas 背板按 `DPR × 显示缩放` 重算，缩放窗口后依旧清晰。
- **分层渲染**：静态方块使用离屏 Canvas 缓存，仅变化时重绘。
- **对象池**：Grid 对象池、粒子对象池，减少 GC 压力。
- **Write-Pointer 删除**：粒子更新使用 O(n) 复杂度算法替代 splice。
- **浅比较 Watch**：NextQueue 组件避免不必要的深度监听。
- **防抖机制**：主题切换 500ms 防抖，避免频繁切换。
- **数据脱敏 (De-Proxy)**：在与 Worker 通信前对 Vue Proxy 对象进行脱敏处理，确保跨线程通信的稳定性。

## 3. 渲染与主题系统

渲染系统基于 HTML5 Canvas 2D，采用**策略模式**实现多主题切换。

### 26 种视觉主题

主题随分数解锁，覆盖多种艺术风格：

| 分数阈值 | 主题 | 风格 |
|---------|------|------|
| 0 | classic | 经典风格 |
| 100 | pixel | 复古像素 |
| 500 | glitch | 信号故障 |
| 1,000 | cosmicGlow | 宇宙霓虹 |
| 1,500 | abyss | 深海 |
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
| 130,000 | origami | 极简折纸 |

### 主题预加载机制
- **分数预加载**：达到下一主题解锁阈值 70% 时自动预加载
- **相邻预加载**：手动切换主题时预加载前后相邻主题
- **空闲加载**：使用 `requestIdleCallback` 在浏览器空闲时加载
- **防重复**：`loadedStrategies` 缓存 + `loadingThemes` 状态双重检查

## 4. 游戏模式

项目支持三种体验：经典、40 行竞速和训练模式。经典/竞速可在首页模式卡或右栏按钮切换（游戏进行中除外）；训练模式从首页「训练模式」进入。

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

### 训练模式 (Training)
- **目标**：全 Spin 练习，不进入排行榜、不影响主题解锁
- **题目**：
  - T-Spin Double：已验证题面；右移 1、顺转 1、落底再顺转 1 可出 T-Spin Double
  - 自定义题面：自己摆墙/屋檐/起始方块，练习任意 T-Spin / All-Spin
  - 自由沙盒：空棋盘，观察每次锁定的 Spin 类型
- **反馈**：每次锁定显示 Spin 类型 / 消行数；完成目标显示 ✓
- **操作**：训练条「重置」重开当前题，「换题」返回题库

### 双排行榜系统
- 两种模式各自独立排行榜
- 排行榜面板支持 Tab 切换查看
- 经典模式显示：排名、玩家、段位、分数
- 竞速模式显示：排名、玩家、留言、用时

## 5. 游戏规则与评分

严格遵循现代俄罗斯方块标准 (Guideline) 实现。

### 旋转系统 (SRS / SRS+)
- 90° 旋转：J/L/S/T/Z 使用标准 SRS 踢墙；I 块使用 TETR.IO SRS+ 踢墙表
- 180° 旋转：J/L/T 使用 TETR.IO 6 项踢墙表；S/Z/I 使用 2 项踢墙表；O/Bomb 180° 不踢墙
- 支持 180° 旋转

### Spin 判定
- T-Spin：按 3-corner 规则判定 T-Spin / T-Spin Mini
- T 块不满足 3-corner、但旋转后 immobile 时，按 All-Mini+ 规则判为 T-Spin Mini
- 非 T 方块保留完整 All-Spin 规则：最后一次操作为旋转且 immobile 时，记为对应方块的完整 Spin
- 非 T All-Spin 计分 400/行；攻击 1/2/3/4 行分别为 2/4/6/10 行（I 块可 4 行），并计入 Difficult / B2B

### 随机生成器
- 7-Bag 随机算法，保证方块序列公平性
- **炸弹方块**：核心可选机制，当前默认关闭（`BOMB_BAG_PROBABILITY = 0`）；设为大于 0（例如 `0.15`）后，每个 Bag 按该概率额外插入一个炸弹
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

### 赛后统计

结算面板会保留本局复盘数据：

- **PPS**：方块数 / 有效游戏时间
- **Max Combo**：本局最高连击
- **T-Spin**：T-Spin 次数（含 Mini）
- **Pieces**：锁定方块总数
- **Line Clears**：Single / Double / Triple / Tetris 分布条形图
- **Perfect Clear**：全清次数（达成时显示）

数据由 `ScoringSystem` 在锁块与消行时累计，随 `onGameOver` 一起传入结算弹窗。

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
- **开关**：核心可选机制，默认关闭（`BOMB_BAG_PROBABILITY = 0`）；在 `src/game/config/config.js` 中调大即可启用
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
| P / Esc / Enter | 暂停 |
| L | 锁定/解锁主题 |
| T | 切换主题 |
| U | 开关 AI |

### 桌面端手柄

| 输入 | 功能 |
|------|------|
| 左摇杆 / 十字键 | 左右移动；十字下软降 |
| B / RB | 顺时针旋转 |
| X / LB | 逆时针旋转 |
| A / RT | 硬降 |
| Y / LT | Hold |
| Start | 暂停 |
| Select | 短按切换主题，长按锁定/解锁 |

### 移动端触摸
- **方向键**：左右移动、软降
- **A/B 按钮**：顺/逆时针旋转
- **硬降按钮**：立即落下
- **Hold 按钮**：暂存
- **分数 HUD**：左侧大号分数（竞速时为时间），右侧等级与消除行；竞速显示 `x/40`
- **主题滚轮**：上下滑动或点击切换方块主题（手动切换后自动锁定特效）
- **右侧控制舱**：上格暂停 / 继续，下格打开菜单（主题、AI、多人、排行榜、重开、首页）
- **D-Pad 中心键**：切换硬核模式，棋盘左侧展开 6 块纵向队列，并解锁额外的逆/顺/180° 旋转键
- **长按 180°**：开关 AI

## 9. UI 组件架构

项目采用组件化开发，将 UI 拆分为独立的 Vue 组件：

| 组件 | 功能 |
|------|------|
| **App.vue** | 舞台网格、HUD、引擎初始化与页面级状态 |
| **HomeScreen** | 首页：模式选择、本地最佳、开始 / 多人 / 排行榜 |
| **GameMenu** | 游戏内菜单：暂停、模式、主题、AI、联机、重开、返回首页 |
| **NextQueue** | 下一方块队列（桌面左侧栏；移动端硬核模式棋盘左侧队列） |
| **SeasonBackground** | 四季动态背景（Canvas 2D 粒子系统） |
| **MobileControls** | 移动端触摸控制（虚拟按键、硬核模式） |
| **ThemeSwitcher** | 移动端主题滚轮（HUD 内，点击 / 上下滑动切换） |
| **Leaderboard** | 排行榜抽屉（桌面 / 移动共用） |
| **GameOverModal** | 游戏结束弹窗（分数提交、重开） |
| **PostGameStats** | 赛后面板：PPS、最大连击、T-Spin、方块数、消行分布条形图 |
| **TrainingPanel** | 训练题库：T-Spin Double / 自定义题面 / 自由沙盒 |
| **GarbageQueue** | 垃圾行双槽位显示（TETR.IO 风格） |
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
BOMB_BAG_PROBABILITY = 0      // 炸弹方块默认关闭；设为 >0（如 0.15）开启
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
- **数据面板**：单行身份 + 分数、细线 meta 行、10px 能量槽，玻璃底 + 设计令牌描边。
- **可拖拽优先**：对手小窗仍在游戏层最上方（`var(--z-opponent)`），HUD / 控制舱在它之下；右上角按钮最小化，折叠态显示头像/分数，点击展开。
- **移动端**：不再整体 `scale(0.6)`，改用 96×192 canvas + 紧凑排版；折叠态为 42×42 小徽章，点击窗口任意位置切换折叠/展开。
- **横屏保护**：高度 ≤ 540px 时默认折叠成状态条，避免压住触控区。

## 14. 项目特色

### 架构设计
- ✅ **游戏引擎与 UI 完全解耦**：核心逻辑独立于 Vue，可移植到其他框架
- ✅ **策略模式**：26 种主题动态切换，支持热插拔
- ✅ **事件驱动**：回调机制实现松耦合通信
- ✅ **原子操作**：关键逻辑合并操作，消除时间窗口问题

### 特效系统

- **配方集中**：`src/game/config/effectsConfig.js` 管理粒子数量、寿命衰减、棋盘冲量、攻击时长和季节切换间隔。
- **固定步长**：粒子与棋盘弹簧都在引擎的 60Hz 固定步长里更新，120Hz 屏幕上不会变快。
- **层级令牌**：`--z-board-fx / --z-hud / --z-pause / --z-opponent / --z-attack / --z-menu / --z-modal`，攻击流星不再盖住菜单和弹窗。
- **主题色一致**：消行、炸弹、硬降粒子统一走 `getRenderColor`，不再固定使用 classic 调色板。
- **减少动效**：系统 `prefers-reduced-motion` 下粒子数量降低、关闭彩带/冲击波/攻击流星；Combo/Skill 文字改为静态显示而不是闪没。
- **暂停/后台**：文字特效在暂停时隐藏，攻击层暂停时停用；季节背景在标签页隐藏时停止 RAF。
- **季节背景**：按 DPR 渲染，30s → 15s 与文档对齐，并补上 reduced-motion / visibility 处理。

> 当前不做自动性能档位；现代设备按完整预算运行。后续若需要，再在 `effectsConfig` 上追加质量档位即可。

**视觉语言**：棋盘特效统一为“能量/数据”体系——等宽数字、宽字距、细线框、冷色辉光；Combo 走青→紫→金→橙红升温，Skill/Milestone 不再使用 Comic Sans / Impact 和彩虹色。

**动效层级**：Combo 保留短促跳动（overshoot + 高连击脉冲），Skill 用精准的 scale punch，Milestone 按等级逐步增加字号、辉光、节点尺寸、持续时间和 overshoot；去掉的是卡通字体、旋转和持续晃动，而不是反馈力度。

**反馈契约**：文字进入 ≤280ms，停留时静止；退出 ≤170ms，用向上的扫描裁切收束，不再做长时间模糊淡出。Combo 只显示 1.2s 就自动收束，不常驻棋盘；三条文本车道（Combo 12% / Skill 26% / Support 19% / Milestone 38%）只占棋盘上半区。公告优先级按等级比较：Skill 等级 ≥ Milestone 时 Skill 为主、Milestone 降为小号辅助；反之 Milestone 为主。Tetris 默认 level 3，所以普通 1000 分里程碑不会挤掉 TETRIS；辅助位仍保留完整动画、颜色与收束，不是删除效果。彩带只给 Tetris / Perfect Clear，颜色收进品牌色板；本地攻击流星与跨界面飞行共用 `--attack-color`。

| 桌面端 · Combo / T-Spin | 移动端 · 里程碑 |
| --- | --- |
| ![特效文字桌面端](docs/design-v2/fx-text-desktop.webp) | ![里程碑移动端](docs/design-v2/fx-milestone.webp) |


### 性能优化
- ✅ **AI Web Worker**：路径搜索移至后台线程，主线程零掉帧
- ✅ **分层渲染**：静态方块离屏缓存 + Dirty Flag 按需重绘
- ✅ **对象池**：Grid 池 + 粒子池，减少 GC 压力
- ✅ **节流机制**：UI 更新节流至 10fps，回调次数减少 83%
- ✅ **数据脱敏**：Vue Proxy 对象跨线程通信前处理

### 界面与自适应
- ✅ **单一舞台网格**：桌面 / 平板 / 手机横竖屏共用一套结构，棋盘随视口缩放
- ✅ **设计令牌**：颜色、字体、圆角、阴影、缓动集中管理
- ✅ **完整流程**：首页 → 对局 → 暂停菜单 → 结算 / 返回首页
- ✅ **DPR 自适应渲染**：窗口缩放与屏幕旋转后棋盘依旧清晰

### 代码质量
- ✅ **样式分层**：`redesign.css` 已拆为布局 / 首页 / 菜单 / 抽屉 / 响应式 / 覆盖层六个模块
- ✅ **偏好持久化**：模式与主题偏好写入 `localStorage`，主题解锁基线跨模式保留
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
