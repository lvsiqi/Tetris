# Changelog

## 2026-12-14 — Spin 规则对齐、All-Spin 补齐与仓库清理

### Changed

- S/Z/I 的 180° 旋转改为 TETR.IO 的 2 项踢墙表；J/L/T 保留 6 项 180° 表；O/Bomb 180° 不再踢墙。
- I 块的 90° 旋转切换为 TETR.IO SRS+ 踢墙表。
- T 块不满足 3-corner 但旋转后 immobile 时，改为判为 `t-spin-mini`（All-Mini+ 行为）。
- 非 T 方块的 All-Spin 仍保留完整 Spin 规则；补齐 0/3/4 行攻击表（含 I 4 行 = 10）及 Difficult / B2B 判定。
- 统一 Spin 判定入口 `Rules.getSpinLabel()`，AI 评估和训练目标同步；训练目标改为精确匹配。

### Removed

- 删除已废弃的 `minigame/` 微信小游戏目录。

### Docs

- README 更新旋转系统、Spin 判定、All-Spin 计分/攻击与 180° 踢墙说明。
- 明确炸弹方块为保留的核心可选机制，当前默认关闭（`BOMB_BAG_PROBABILITY = 0`），可通过配置开启。
- 更新 Copilot 指令中的旋转规则、主题注册方式和炸弹方块说明。

## 2026-12-13 — 界面重构 v2

### Added

- 新增首页 `HomeScreen`：模式选择、本地最佳、开始游戏、多人 / 排行榜入口。
- 新增游戏内菜单 `GameMenu`：暂停、切换模式 / 主题、AI 托管、多人、排行榜、重开、返回首页。
- 新增设计令牌 `src/styles/variables.css` 与统一皮肤 `src/styles/redesign.css`。
- 新增本地记录 `localStorage: tetris.records.v1`（经典最高分、40 行最短用时）。
- 新增右侧排行榜抽屉、抽屉遮罩与关闭交互。

### Changed

- 布局由固定像素容器改为自适应舞台网格：
  - ≥900px：左栏队列 / 棋盘 / 右栏数据与操作。
  - <900px 或触屏：顶部 HUD + 棋盘 + 底部触控。
  - 手机横屏：棋盘居中，HUD 与触控分布两侧。
- 棋盘尺寸由视口计算，Canvas 通过 `ResizeObserver` 按显示尺寸提升像素密度。
- 移动端 HUD 收敛为 `HOLD / 分数 / NEXT / 主题`，暂停 / 菜单独立成右侧控制舱；模式与 AI 等收进菜单。
- 结算弹窗、多人大厅、排行榜统一为新设计语言。
- 移除桌面端重复的“下一个”预览；左侧 NEXT 队列保留 6 块。

### Fixed

- 修复平板、手机横屏、1024px 以下桌面窗口的布局溢出。
- 修复 `resetGame()` 后响应式状态未回到 `READY`，导致返回首页后无法切换模式。
- 修复 40 行竞速倒计时期间重复触发开始、返回首页后倒计时仍在后台启动的问题。
- 修复移动端旧版硬核队列覆盖新 HUD 的问题。

### Notes

- 游戏规则、主题文件、AI 权重与联机协议均未改动。
- 旧组件 `GameControls` / `GameStats` 暂留仓库，未被新界面引用。

### Mobile follow-up — 2026-12-13

- 恢复移动端竖屏机甲皮肤：深空极光底、青色描边、切角面板、扫描线。
- 恢复分数 HUD：分数 / 等级 / 消除行三行显示，竞速模式显示时间与 x/40。
- 恢复主题滚轮：HUD 内点击 / 上下滑动切换主题，保留手动切换后锁定特效的行为。
- 恢复硬核模式纵向队列：贴在棋盘左侧，显示 6 块预览与 Bag 分隔线。
- 暂停 / 菜单按钮改为切角金属样式，与底部触控区统一。

### Mobile layout refinement — 2026-12-13

- 暂停 / 菜单从顶部并排按钮改为棋盘右侧竖向控制舱，顶部 HUD 收为 4 栏。
- 分数 HUD 改为仪表布局：左侧大号分数（竞速为时间），右侧等级 / 消行。
- 控制舱与左侧硬核队列对称，按钮保留图标 + 中文短标签。


### Multiplayer overlay fix — 2026-12-13

- 移动端对手小窗下移到右侧控制舱下方（top 182px），不再遮挡暂停 / 菜单。
- 对手小窗置顶（游戏层 z-index 300），保持始终可抓取、可拖动；默认位置仍避让右侧控制舱。
- 横屏手机默认折叠成小圆点，旋转到横屏时自动折叠，避免压住触控区。
- 更新 README 对手棋盘说明。


### Hardcore queue — 2026-12-13

- 硬核队列由“拉满棋盘高度 + space-evenly”改为内容高度紧凑排列。
- 固定 42px 预览、3px 间距、1px Bag 分隔线，390 屏高度由 585px 收到约 322px。
- 保留 6 块预览，不牺牲硬核模式的信息量。

### Engineering cleanup — 2026-12-13

- `redesign.css`（约 2300 行）拆分为 `redesign-layout / home / menu / drawer / responsive / overlays` 六个模块，按原顺序导入。
- 删除完全失效的 `layout.css`，以及未引用的 `GameControls.vue` / `GameStats.vue`。
- 清理 `components.css` 中旧开始按钮、多人/模式按钮、操作说明、竞速计时器等死代码。
- 新增 `usePreferences`：持久化游戏模式、手动选择的主题名、主题解锁基线 `themeBest`。
- 主题解锁基线改为 `max(本局分数, 历史最高分)`；偏好主题不会绕过解锁，手动选择不会被自动解锁覆盖。

### Post-game stats — 2026-12-13

- 新增 `PostGameStats` 赛后面板：PPS、Max Combo、T-Spin、方块数、Single/Double/Triple/Tetris 分布图、Perfect Clear。
- `ScoringSystem` 新增 pieces / maxCombo / tSpins / clearDistribution / perfectClears 统计。
- 结算弹窗支持滚动，移动端长内容不再溢出。
- HUD 计分区域调整：青色标签 + 状态点、白色数值辉光、薄荷色次级数据、分隔线光效。


### Audio system — 2026-12-13

- 重写 `SoundManager`：Web Audio 分层合成，移除裸方波/锯齿波点击。
- 新增噪声瞬态 + 低频 body + 高频 click 的锁定音，随机音高/声像防重复。
- 消行/里程碑/结束改为带短混响的琶音与低频尾音。
- 新增 master -> compressor -> destination 混音链、短混响 send、音效防抖。
- 新增硬降 whoosh 与独立的暂存音效。
- 新增开发用 `sound-lab.html` 试听页，可逐个试听、调音量、静音。


### Lock sound refinement — 2026-12-13

- 锁定/触底进一步收敛：去掉 sub 拖尾与长混响，峰值约减半（land 0.043→0.017，lock 0.049→0.033）。
- 锁定音改为短促的中频木质 tock，新增 `dropTight()` 紧实变体，`sound-lab` 可 A/B。
- 新增可选的本地采样包：`public/sounds/local/manifest.json`，采样缺失时自动回退合成音；音频文件 gitignore，不提交。


### Audio system pass 2 — 2026-12-13

- 新增 `audioConfig.js`：统一 master / bus / compressor、每音效 trim / throttle / 目标峰值。
- `sound-lab` 新增电平测量：OfflineAudioContext 渲染 18 个音效，显示峰值、目标区间、时长；当前 18/18 命中目标。
- 触底/锁定再降一档（peak 0.017→0.014、0.034→0.030），保持干声 tock。
- 消行和弦随 Combo 升调；T-Spin 增加高音闪光层。
- 游戏菜单新增主音量滑块 + 静音，持久化到 `tetris.preferences.v1`。
- 本地采样包支持 manifest 映射、采样归一化与缺失回退。


### Audio system pass 3 — 2026-12-13

- 补全事件音效：竞速 3-2-1 / GO、升级、胜利。
- 动态反馈：硬降距离影响锁定音力度/音高；接收攻击按数量增强；B2B 叠五度、Perfect Clear 叠高音闪光。
- 生命周期：页面隐藏时挂起 AudioContext 并停止排新声音，回到前台恢复。
- sound-lab 测量扩展到 24 个音效，新增倒计时/GO/升级/胜利/B2B/PC，当前 24/24 命中目标。
- 触底/锁定最终峰值约 0.015 / 0.030。


### Effects foundation P0 — 2026-12-13

- 新增 `effectsConfig.js`：粒子数量/衰减、冲量、攻击时长、季节切换间隔集中配置。
- 新增层级令牌，攻击流星 `9999 → var(--z-attack)`，不再盖住菜单/弹窗；暂停遮罩高于文字特效。
- 粒子与棋盘弹簧改为固定 60Hz 更新，修复高刷新率下节奏变快。
- 粒子/炸弹/硬降颜色统一走 `getRenderColor`，跟随主题。
- 接入 `prefers-reduced-motion`：降低粒子、关闭彩带/冲击波/攻击流星，文字特效静态显示。
- 暂停时隐藏 Combo/Skill/Milestone，攻击层停用；季节背景在后台停止 RAF。
- 季节背景补 DPR、15s 切换、visibility/reduced-motion 清理，移除死分支。

### Effects visual language — 2026-12-13

- Combo / Skill / Milestone 重做为“能量/数据”排版：等宽数字、宽字距、细线框、冷色辉光，移除 Comic Sans / Impact / 彩虹色。
- Combo 颜色改为青 → 蓝紫 → 金 → 橙红升温；移动端字号收敛，不再溢出棋盘。
- 彩带改用品牌色板，并只在 Tetris / Perfect Clear 等大事件触发。
- 本地攻击流星与跨界面飞行统一 `--attack-color`；跨界面核心改为数据菱形，修正 `currentColor` 辉光不跟色的问题。
- 新增特效预览图；README / CHANGELOG 更新。


### FX Lab — 2026-12-13

- 新增 `fx-lab.html`：固定 60Hz Canvas 粒子预览、文字特效、攻击数据包、粒子数/FPS 面板。
- 覆盖 Single/Double/Triple/Tetris、炸弹、硬降、锁定、Combo、T-Spin、Milestone、攻击收发与 Clear。


### Motion hierarchy — 2026-12-13

- 恢复 Combo 的短促跳动：0.28s overshoot，高连击叠加数字脉冲/2px 抖动，无旋转。
- Skill 改为按等级递增的 scale punch / glow / duration，保持精准不晃。
- Milestone 恢复逐级增强：字号 1.05→1.7rem、辉光 12→40px、节点 4→8px、时长 2.2→3.4s，L5 增加强外发光。
- FX Lab 增加 Skill / Milestone L1–L5 对比按钮。


### Feedback exit contract — 2026-12-13

- Combo 退出改为 0.14s 扫描裁切，去掉模糊淡出。
- Skill / Milestone 退出统一为 ≤170ms 的向上 clip-path 收束，停留段完全静止。
- 文本动画总时长收敛到 2.0–2.8s，避免被 3s 状态超时截断。
- 三条文本车道 13% / 26% / 38%，只占棋盘上半区，不再互相遮挡。
- Combo 改为 1.2s 自动收束，不再常驻棋盘；配合 0.14s 扫描退出。


### Announcement hierarchy — 2026-12-13

- 建立“一主一辅”公告层级：Milestone 为 hero；同时出现时 Skill 降为 19% 车道的小号辅助文本（保留动画与颜色，不直接隐藏）。
- Combo 固定在 12% 顶部车道，1.2s 自动收束；Skill hero 在 26%，Milestone 在 38%。
- 辅助文本使用独立 `fx-support-in`，尺寸更小、辉光更低，但仍有完整的进入/收束。


### Big-clear priority — 2026-12-13

- 公告优先级改为按等级比较：Tetris/T-Spin/PC（level 3+）不会被同级或更低等级里程碑挤到辅助位。
- 同级时 Skill 为主、Milestone 为辅助；更高级里程碑仍可占主位。
- FX Lab 的 Hero + Support 预览改为 TETRIS 主位 + 里程碑辅助。


### FX Lab clear text — 2026-12-13

- FX Lab 的 Double / Triple / Tetris / Perfect Clear 按钮现在同时触发粒子与文字，和游戏内一致。
- 新增独立的 TETRIS! / PERFECT CLEAR! 纯文字预览按钮。
- 文字字号增加 8cqw 容器上限，Perfect Clear 等长文本不会溢出棋盘。


### Opponent mini-window — 2026-12-13

- 对手小窗重做为数据面板：单行身份/分数、细线 data row、10px 能量槽、玻璃底与细描边。
- 折叠态从霓虹圆点改为带头像/分数的紧凑状态条；完整态用右上角按钮最小化，折叠态点击展开。
- 移除移动端 `scale(0.6)`，改为 96×192 canvas + 紧凑排版，文字/棋盘更清晰。
- 拖动、快照、攻击落点等逻辑不变，未改联机协议。


### Experience pass — 2026-12-13

- 新增主题收藏墙：26 个主题真实缩略图、解锁进度、锁定/当前状态，已解锁主题可直接切换并持久化。
- 主题加载抽到 `themes/registry.js`，渲染器与收藏墙共用同一套动态导入。
- Sprint 记录新增 `sprintSplits`，HUD 显示 10/20/30/40 行相对 PB 的 pace（领先绿 / 落后红）。
- 结算面板新增“保存战绩图”：Canvas 生成 1080×1350 本地 PNG，无需后端。
- 窗口失焦 / 标签页隐藏时自动暂停。
- 首页次级操作改为三列，新增主题收藏入口。


### UI audit / cleanup — 2026-12-13

- 移动端游戏菜单改为机甲青绿面板：主按钮、菜单项、音量条、关闭按钮与 HUD 同风格。
- 对手小窗移动端折叠态缩为 42×42 小徽章；点击小窗任意位置切换折叠/展开，拖动不误触。
- 更新 README 对手小窗说明，移除旧的 60% 缩放/芯片式描述。
- 清理开发测试页 `sound-lab.html`、`fx-lab.html` 及对应预览图/README 入口；音频校准说明改为离线测量。
- 清理未被应用引用的 `tetris_guide.html`（内容仍可在 git 历史中找回）。

### Opponent touch fix — 2026-12-13

- 修复移动端折叠后无法再次展开：触摸抖动不再被误判为拖拽（阈值 8→14px）。
- 对 `touchend` 与合成 `mouseup` 做 320ms 去重，避免一次点击切换两次。


### Spin training — 2026-12-13

- 新增训练模式（TRAINING）：T-Spin 槽、自定义题面、自由沙盒。
- 引擎支持训练棋盘注入、指定起始方块、指定训练目标。
- 每次锁定反馈 Spin 类型/消行数；不计入排行榜、不触发主题解锁。
- 修正：移除验证不可解的 All-Spin 预设，改为自定义棋盘编辑器；T-Spin 预设改为已验证的 T-Spin Double（右移 1、顺转 1、落底再顺转 1）。
- 训练条提供重置 / 换题；菜单内重开也会重开当前题。
- 更新 README 与训练模式预览图。


### Mobile HUD — 2026-12-13

- 移动端顶部 HUD 重组为 `HOLD | NEXT | 计分 | 主题 | 暂停/设置`。
- HOLD 与 NEXT 并排移到计分框左侧，计分框缩短。
- 暂停/设置改为顶部最右侧两个纯文字机甲切角按钮，去掉图标。
- 顶栏保持原 62px（窄屏 58px），短屏时 `.stage` 内部纵向滚动，避免压缩棋盘/触控区。
- 320px 极窄屏单独收紧字号、间距与主题滚轮宽度。

### Sprint gauge restore — 2026-12-13

- 恢复 40 行竞速棋盘左侧的能量槽 / 进度条。
- 移除 `redesign-layout.css` 中全局隐藏 `.sprint-progress` 的规则，右侧目标面板保留。

### Hardcore queue alignment — 2026-12-13

- 硬核模式右侧 NEXT 队列改为贴着左侧攻击/接收槽定位，不再用固定棋盘宽度公式。
- 队列宽度 54px→48px，避免遮挡左侧能量槽。
- 使用 ResizeObserver + resize 监听，在 HUD/棋盘尺寸变化时重新计算位置。

### Sprint gauge label cleanup — 2026-12-13

- 移除 40 行竞速左侧进度槽底部的 `0/40` 数字标签，避免被底部触控区遮挡。
- 顶部 HUD 已显示 `消行 / 40`，进度槽只保留能量填充。

### Garbage flush fix — 2026-12-13

- 修复 `flushGarbage()` 中 `this.sound.receive?.(amount)` 的 `amount` 未定义错误。
- 改为按本次实际插入的垃圾行数播放接收音效，避免锁定流程在插入垃圾行后中断。

### Garbage / tank audit — 2026-12-13

- 修复坦克产生负 `sent`：坦克抵消超过本次攻击时钳制为 0。
- 修复空发送槽残留 `isTanking`/`windup` 状态，避免下一次攻击误触发。
- 接收攻击时按 `attack.sent` 截断 `structure`，防止服务端裁剪后客户端多收垃圾行。
- 统一校验洞口列，缺失/非法洞口回退随机列，避免生成整行实心垃圾。
- `Arena.insertGarbage` 对一次插入 >= 场地高度的情况直接判溢出，避免越界异常。
- 修复 Classic Combo 伤害未被计入、`debugAttack` 负发送量、0 号洞口被误随机的问题。
- 补全收到攻击的 `sent <= 0` 防护和结构补齐逻辑。

### Multiplayer AI test switch — 2026-12-13

- 将 `AUTO_DISABLE_AI_IN_ROOM` 设为 `false`，允许联机房间使用 AI 托管，便于线上测试。
- 该开关保留，改回 `true` 即恢复联机强制禁用 AI。

### Multiplayer start / pause sync — 2026-12-13

- 联机开局强制 CLASSIC，并清理上一局 Sprint 的 HUD、pace 和槽位状态。
- 任意一方暂停都会同步双方；恢复统一走 3 秒倒计时后同时继续。
- 修复远端恢复事件在 PAUSED 状态被 `isPlaying` 条件忽略的问题。
- 键盘 P / 手柄 Start 与 HUD 暂停按钮统一走联机同步逻辑。

### Mobile AI action — 2026-12-13

- 移动端右上角改为「暂停 / AI / 设置」三个纵向按钮，AI 位于暂停下方。
- 三个按钮使用各自配色和更大的机甲切角；AI 开启时显示状态点。
- 按钮列高度不足时在列内纵向滚动，不再挤压按钮。

### Mobile action cluster height — 2026-12-13

- 三个按钮改为在 4px 上下留白内自适应高度，与 HOLD/NEXT/计分/主题的内边距对齐。
- 总高度自动收缩；高度不足时按钮列内部滚动。

### Mobile action corner fix — 2026-12-13

- 按钮列右侧内缩并加 16px 圆角裁切，暂停按钮右上角收进 HUD 圆角。

### Multiplayer lifecycle hardening — 2026-12-13

- GameEnd 增加房间/对局幂等保护，离开房间后的迟到结算会被忽略。
- 对手离开/断线、主动离开、连接意外关闭都会清理倒计时、房间、快照和引擎状态。
- 联机开局倒计时可被对手离开取消，不会在房间结束后启动幽灵局。
- 联机结算「重新开始」改为回大厅等待，不再启动本地单人局。
- 创建/加入房间增加重复房间防护；房主默认准备状态修正。

### Desktop input hints — 2026-12-13

- 桌面键位提示补全：软降、180°、暂存 Shift、暂停 Esc、主题 T/L。
- 接入 InputManager 的 `inputType`：连接手柄自动切换为 Gamepad 提示，按键盘自动切回 Keys。
- 手柄支持插拔事件检测与已连接手柄的首帧识别。

### Multiplayer AI lock — 2026-12-13

- `AUTO_DISABLE_AI_IN_ROOM` 改回 `true`，联机房间强制禁用 AI 托管。
