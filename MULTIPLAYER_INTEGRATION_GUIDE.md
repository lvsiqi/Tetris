# 多人游戏联机功能集成指南

## 当前状态

### ✅ 已完成

#### 服务端 (Java Spring Boot)
- ✅ WebSocket依赖配置
- ✅ 实体类（Room, Player, PlayerState, RoomStatus）
- ✅ 管理服务（RoomManager, PlayerManager）
- ✅ WebSocket配置类（WebSocketConfig）
- ✅ 消息处理器（TetrisGameHandler）
- ✅ 定时清理任务（@EnableScheduling）

**服务端地址：** `ws://localhost:9000/tetris/game`

#### 客户端 (Vue 3)
- ✅ WebSocket客户端类（WebSocketClient.js）
- ✅ 垃圾系统（GarbageSystem.js）
- ✅ 多人游戏Composable（useMultiplayer.js）
- ✅ 多人游戏大厅UI（MultiplayerLobby.vue）
- ✅ 协议文档（UserScore_API.md）

### ❌ 待集成

1. **在App.vue中添加多人游戏入口**
2. **将useMultiplayer绑定到游戏引擎**
3. **测试完整的联机功能**

---

## 快速集成步骤

### 步骤1：在App.vue中导入组件

在 `src/App.vue` 的 `<script setup>` 部分添加：

```javascript
import MultiplayerLobby from './components/MultiplayerLobby.vue'
import { useMultiplayer } from './composables/useMultiplayer'

// 多人游戏状态
const multiplayer = useMultiplayer()
const showMultiplayerLobby = ref(false)

const toggleMultiplayerLobby = () => {
  showMultiplayerLobby.value = !showMultiplayerLobby.value
}
```

### 步骤2：在模板中添加按钮和组件

在 `<template>` 中的按钮组添加多人游戏按钮：

```vue
<div class="btn-group">
  <button id="start-btn" @click="handleStartBtn">{{ startBtnText }}</button>
  <button id="rank-btn" @click="toggleLeaderboard">排行榜</button>
  <button id="multiplayer-btn" @click="toggleMultiplayerLobby">多人对战</button>
  <button id="ai-btn" @click="toggleAI" :class="{ active: isAIEnabled }">AI 托管</button>
</div>

<!-- 多人游戏大厅 -->
<MultiplayerLobby
  :visible="showMultiplayerLobby"
  :is-connected="multiplayer.isConnected.value"
  :connecting="multiplayer.connecting.value"
  :room-list="multiplayer.roomList.value"
  :current-room="multiplayer.currentRoom.value"
  :error-message="multiplayer.errorMessage.value"
  @close="toggleMultiplayerLobby"
  @connect="multiplayer.connect"
  @create-room="multiplayer.createRoom"
  @join-room="multiplayer.joinRoom"
  @leave-room="multiplayer.leaveRoom"
  @refresh-rooms="multiplayer.refreshRoomList"
  @start-game="multiplayer.startGame"
/>
```

### 步骤3：在useGameLogic中绑定多人游戏

修改 `src/composables/useGameLogic.js`，在engine初始化后绑定：

```javascript
export function useGameLogic(gameCanvas, nextCanvas, holdCanvas, multiplayerInstance) {
  // ... 现有代码

  onMounted(() => {
    initUser()
    leaderboardState.refreshLeaderboard()

    engine = new TetrisEngine(gameCanvas.value, nextCanvas.value, holdCanvas.value, {
      // ... 现有回调
    })

    // 绑定多人游戏
    if (multiplayerInstance) {
      multiplayerInstance.bindGameEngine(engine)
    }

    // ... 其他初始化代码
  })

  onUnmounted(() => {
    // 解绑多人游戏
    if (multiplayerInstance) {
      multiplayerInstance.unbindGameEngine()
    }
    // ... 其他清理代码
  })
}
```

然后在App.vue中传入multiplayer实例：

```javascript
const {
  score, lines, level, combo, isPaused, startBtnText,
  // ... 其他导出
} = useGameLogic(gameCanvas, nextCanvas, holdCanvas, multiplayer)
```

---

## 完整示例：App.vue集成代码

```vue
<script setup>
// 原有导入
import { ref, onMounted, onUnmounted } from 'vue'
import { useGameLogic } from './composables/useGameLogic'
import Leaderboard from './components/Leaderboard.vue'
import GameOverModal from './components/GameOverModal.vue'
// ... 其他导入

// 新增：多人游戏导入
import MultiplayerLobby from './components/MultiplayerLobby.vue'
import { useMultiplayer } from './composables/useMultiplayer'

const gameCanvas = ref(null)
const nextCanvas = ref(null)
const holdCanvas = ref(null)

// 新增：多人游戏状态
const multiplayer = useMultiplayer()
const showMultiplayerLobby = ref(false)

const toggleMultiplayerLobby = () => {
  showMultiplayerLobby.value = !showMultiplayerLobby.value
}

// 原有代码...
const {
  score, lines, level, combo, isPaused, startBtnText,
  leaderboard, showLeaderboard, toggleLeaderboard,
  // ... 其他状态
} = useGameLogic(gameCanvas, nextCanvas, holdCanvas, multiplayer) // 传入multiplayer

// ... 其他代码
</script>

<template>
  <!-- 原有内容 -->
  <SeasonBackground />

  <div class="container">
    <!-- ... 游戏区域 -->

    <div class="info-panel">
      <!-- ... 其他内容 -->

      <div class="btn-group">
        <button id="start-btn" @click="handleStartBtn">{{ startBtnText }}</button>
        <button id="rank-btn" @click="toggleLeaderboard">排行榜</button>
        <!-- 新增：多人游戏按钮 -->
        <button id="multiplayer-btn" @click="toggleMultiplayerLobby">
          多人对战
        </button>
        <button id="ai-btn" @click="toggleAI" :class="{ active: isAIEnabled }">
          AI 托管
        </button>
      </div>
    </div>

    <!-- 原有模态框 -->
    <Leaderboard ... />
    <GameOverModal ... />

    <!-- 新增：多人游戏大厅 -->
    <MultiplayerLobby
      :visible="showMultiplayerLobby"
      :is-connected="multiplayer.isConnected.value"
      :connecting="multiplayer.connecting.value"
      :room-list="multiplayer.roomList.value"
      :current-room="multiplayer.currentRoom.value"
      :error-message="multiplayer.errorMessage.value"
      @close="toggleMultiplayerLobby"
      @connect="multiplayer.connect"
      @create-room="multiplayer.createRoom"
      @join-room="multiplayer.joinRoom"
      @leave-room="multiplayer.leaveRoom"
      @refresh-rooms="multiplayer.refreshRoomList"
      @start-game="multiplayer.startGame"
    />

    <!-- 原有移动端控制器 -->
    <MobileControls ... />
  </div>
</template>
```

---

## 测试流程

### 1. 启动服务端

```bash
cd /Users/xmppbj/IdeaProjects/game-server
mvn spring-boot:run
```

服务端会在 `http://localhost:9000` 启动，WebSocket端点为 `ws://localhost:9000/tetris/game`

### 2. 启动客户端

```bash
cd /Users/xmppbj/Desktop/Tetris
npm run dev
```

### 3. 测试联机功能

#### 单人测试（同一台电脑）

1. 打开两个浏览器窗口（或使用无痕模式）
2. 两个窗口都打开 `http://localhost:5173`
3. 点击"多人对战"按钮

**窗口A（房主）：**
- 输入服务器地址（默认已填写）
- 点击"连接服务器"
- 输入昵称"玩家A"
- 切换到"创建房间"标签
- 输入房间名"测试房间"
- 点击"创建房间"
- 等待对手加入

**窗口B（玩家）：**
- 连接服务器
- 输入昵称"玩家B"
- 在"房间列表"中看到"测试房间"
- 点击加入

**窗口A：**
- 看到"玩家B"已加入
- 点击"开始游戏"
- 3秒倒计时后游戏开始

**测试攻击系统：**
- 在任一窗口消除行数
- 观察对方是否收到垃圾行
- 检查垃圾行的洞口位置是否随机
- 测试combo和B2B攻击

---

## 协议说明

详细的WebSocket协议文档位于 `UserScore_API.md`

### 关键消息类型

| 消息类型 | 方向 | 说明 |
|---------|------|------|
| `connected` | 服务端→客户端 | 连接成功，返回playerId |
| `create_room` | 客户端→服务端 | 创建房间 |
| `join_room` | 客户端→服务端 | 加入房间 |
| `game_start` | 双向 | 游戏开始（房主发送，广播所有人） |
| `attack` | 双向 | 攻击数据（自动延迟333ms） |
| `player_state` | 双向 | 游戏状态同步 |
| `game_end` | 双向 | 游戏结束 |

---

## 故障排查

### 问题1：无法连接到服务器

**检查：**
- 服务端是否正常启动（查看控制台输出）
- 端口9000是否被占用
- WebSocket地址是否正确

**解决：**
```bash
# 查看9000端口是否被占用
lsof -i:9000

# 查看服务端日志
tail -f logs/spring.log
```

### 问题2：攻击没有发送

**检查：**
- 游戏引擎是否正确绑定（查看控制台日志）
- 是否在房间内且游戏已开始
- 浏览器控制台是否有错误

**解决：**
打开浏览器开发者工具→Console，查看是否有以下日志：
```
[Multiplayer] Sending attack: {...}
[WebSocket] Sending: attack {...}
```

### 问题3：垃圾行没有显示

**检查：**
- GarbageQueue组件是否正确渲染
- receiveGarbage方法是否被调用
- 垃圾行的holeColumn是否正确

**解决：**
在TetrisEngine.js的receiveGarbage方法中添加日志：
```javascript
receiveGarbage(amount, holeColumn, fromPlayer) {
  console.log('[Engine] Receiving garbage:', { amount, holeColumn, fromPlayer })
  this.garbageSystem.receiveGarbage(amount, holeColumn, fromPlayer)
}
```

---

## 功能扩展建议

### 1. 对手游戏画面预览
创建一个小窗口显示对手的游戏画面

### 2. 语音聊天
集成WebRTC实现实时语音通话

### 3. 观战模式
允许其他玩家观看正在进行的游戏

### 4. 匹配系统
自动匹配相近等级的玩家

### 5. 天梯排名
记录多人对战的胜负，建立排名系统

---

## 总结

**当前状态：**
- ✅ 服务端完整实现（Java Spring Boot WebSocket）
- ✅ 客户端核心功能完整（WebSocketClient, useMultiplayer, MultiplayerLobby）
- ❌ 尚未在App.vue中完成UI集成

**下一步：**
按照本文档的步骤将多人游戏功能集成到App.vue中，然后启动服务端和客户端进行测试。

所有核心代码已经准备就绪，只需要简单的UI集成即可完成整个多人对战系统！
