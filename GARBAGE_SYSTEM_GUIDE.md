# 垃圾行系统与联机对战使用指南

## 📚 概述

本项目已完成 **Tetr.io 风格的垃圾行系统** 和 **WebSocket 联机对战客户端** 的实现，包括：

✅ **GarbageSystem** - 垃圾行计算与队列管理
✅ **GarbageQueue.vue** - 垃圾行 UI 显示组件
✅ **WebSocketClient.js** - 联机对战客户端
✅ **Arena 扩展** - 垃圾行插入功能
✅ **TetrisEngine 集成** - 攻击计算与垃圾行同步
✅ **WebSocket 协议文档** - 完整的服务端实现规范

---

## 1. 单机模式使用（已自动集成）

垃圾行系统已自动集成到 `TetrisEngine`，无需额外配置即可使用。

### 1.1 在 Vue 组件中使用

```javascript
// useGameLogic.js 中已自动集成
import { GarbageQueue } from '../components/GarbageQueue.vue'

export function useGameLogic(gameCanvas, nextCanvas, holdCanvas) {
  // 引擎初始化时自动创建 GarbageSystem
  const engine = new TetrisEngine(gameCanvas.value, nextCanvas.value, holdCanvas.value, {
    // 攻击回调（单机模式下可用于测试）
    onAttack: (attack) => {
      console.log('Attack sent:', attack)
      // attack.damage - 总伤害
      // attack.sent - 实际发送（抵消后）
      // attack.actionType - 动作类型（tetris, t-spin-2等）
    },

    // 垃圾行队列更新回调
    onGarbageUpdate: (garbageState) => {
      console.log('Garbage queue:', garbageState)
      // garbageState.pendingAmount - 待接收垃圾行数
      // garbageState.combo - Combo 等级
      // garbageState.b2bLevel - B2B 等级
    }
  })

  return { engine }
}
```

### 1.2 添加 GarbageQueue UI 组件

在 `App.vue` 中添加：

```vue
<template>
  <div class="game-container">
    <!-- 现有的游戏画布 -->
    <canvas ref="gameCanvas"></canvas>

    <!-- 新增：垃圾行队列显示 -->
    <GarbageQueue
      :queue="garbageQueue"
      :pendingAmount="pendingGarbageAmount"
      :combo="combo"
      :b2bLevel="b2bLevel"
      :b2bCharge="b2bCharge"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import GarbageQueue from './components/GarbageQueue.vue'

const garbageQueue = ref([])
const pendingGarbageAmount = ref(0)
const combo = ref(0)
const b2bLevel = ref(0)
const b2bCharge = ref(0)

// 在引擎回调中更新
onGarbageUpdate: (state) => {
  garbageQueue.value = state.queue
  pendingGarbageAmount.value = state.pendingAmount
  combo.value = state.combo
  b2bLevel.value = state.b2bLevel
  b2bCharge.value = state.b2bCharge
}
</script>
```

---

## 2. 测试垃圾行功能（单机模式）

### 2.1 手动接收垃圾行测试

在浏览器控制台中：

```javascript
// 获取引擎实例（假设在 window 上暴露）
const engine = window.gameEngine
// 接收 5 行垃圾行，洞口在第 3 列
engine.receiveGarbage(5, 3, 'Test Player')

// 垃圾行会在下次方块锁定后插入场地
```

### 2.2 模拟对战测试

```javascript
// 模拟对手发送攻击
function simulateOpponentAttack() {
  const randomDamage = Math.floor(Math.random() * 4) + 1 // 1-4 行
  const randomHole = Math.floor(Math.random() * 10) // 0-9 列
  engine.receiveGarbage(randomDamage, randomHole, 'AI Opponent')
}

// 每 5 秒模拟一次攻击
setInterval(simulateOpponentAttack, 5000)
```

---

## 3. 联机模式集成

### 3.1 创建 WebSocket 连接

```javascript
// composables/useMultiplayer.js
import { ref } from 'vue'
import { WebSocketClient } from '../api/WebSocketClient'

export function useMultiplayer(engine) {
  const ws = ref(null)
  const isConnected = ref(false)
  const roomId = ref(null)
  const opponentId = ref(null)

  // 连接到服务器
  const connect = (serverUrl = 'ws://localhost:8080/tetris/game') => {
    ws.value = new WebSocketClient(serverUrl)

    // 连接成功
    ws.value.on('Open', () => {
      isConnected.value = true
      console.log('Connected to game server')
    })

    // 接收到攻击
    ws.value.on('AttackReceived', (data) => {
      console.log('Received attack:', data.attack)
      engine.receiveGarbage(
        data.attack.sent,
        data.attack.holeColumn,
        data.fromPlayer
      )
    })

    // 玩家加入房间
    ws.value.on('PlayerJoined', (data) => {
      opponentId.value = data.playerId
      console.log('Opponent joined:', data.playerName)
    })

    // 游戏开始
    ws.value.on('GameStart', (data) => {
      console.log('Game starting in', data.countdown, 'seconds')
      setTimeout(() => {
        engine.start()
      }, data.countdown * 1000)
    })

    // 游戏结束
    ws.value.on('GameEnd', (data) => {
      console.log('Game ended. Winner:', data.winnerName)
    })

    ws.value.connect()
  }

  // 创建房间
  const createRoom = (roomName, playerName) => {
    ws.value.createRoom(roomName, playerName)
  }

  // 加入房间
  const joinRoom = (roomIdToJoin, playerName) => {
    ws.value.joinRoom(roomIdToJoin, playerName)
  }

  // 离开房间
  const leaveRoom = () => {
    ws.value.leaveRoom()
    roomId.value = null
    opponentId.value = null
  }

  // 发送攻击（在 engine.onAttack 回调中调用）
  const sendAttack = (attack) => {
    if (ws.value && isConnected.value && opponentId.value) {
      ws.value.sendAttack(attack)
    }
  }

  // 断开连接
  const disconnect = () => {
    if (ws.value) {
      ws.value.disconnect()
      isConnected.value = false
    }
  }

  return {
    connect,
    disconnect,
    createRoom,
    joinRoom,
    leaveRoom,
    sendAttack,
    isConnected,
    roomId,
    opponentId
  }
}
```

### 3.2 在游戏中使用联机功能

```vue
<template>
  <div class="game-app">
    <!-- 联机对战面板 -->
    <div class="multiplayer-panel" v-if="!isConnected">
      <button @click="connectToServer">连接服务器</button>
      <button @click="createRoom('My Room', 'Player 1')">创建房间</button>
      <input v-model="roomIdInput" placeholder="房间 ID" />
      <button @click="joinRoom(roomIdInput, 'Player 2')">加入房间</button>
    </div>

    <!-- 房间状态 -->
    <div class="room-status" v-if="isConnected && roomId">
      <p>房间: {{ roomId }}</p>
      <p v-if="opponentId">对手: {{ opponentId }}</p>
      <p v-else>等待对手加入...</p>
      <button @click="leaveRoom">离开房间</button>
    </div>

    <!-- 游戏画布 -->
    <canvas ref="gameCanvas"></canvas>

    <!-- 垃圾行队列 -->
    <GarbageQueue
      :queue="garbageQueue"
      :pendingAmount="pendingGarbageAmount"
      :combo="combo"
      :b2bLevel="b2bLevel"
      :b2bCharge="b2bCharge"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useMultiplayer } from './composables/useMultiplayer'
import GarbageQueue from './components/GarbageQueue.vue'

const gameCanvas = ref(null)
const roomIdInput = ref('')

// 垃圾行状态
const garbageQueue = ref([])
const pendingGarbageAmount = ref(0)
const combo = ref(0)
const b2bLevel = ref(0)
const b2bCharge = ref(0)

let engine = null

onMounted(() => {
  // 初始化引擎
  engine = new TetrisEngine(gameCanvas.value, null, null, {
    // 攻击回调 - 发送给对手
    onAttack: (attack) => {
      if (multiplayer.isConnected.value && multiplayer.opponentId.value) {
        multiplayer.sendAttack(attack)
      }
    },

    // 垃圾行更新回调
    onGarbageUpdate: (state) => {
      garbageQueue.value = state.queue
      pendingGarbageAmount.value = state.pendingAmount
      combo.value = state.combo
      b2bLevel.value = state.b2bLevel
      b2bCharge.value = state.b2bCharge
    }
  })

  // 初始化联机功能
  multiplayer = useMultiplayer(engine)
})

onUnmounted(() => {
  if (multiplayer) {
    multiplayer.disconnect()
  }
})

// 联机功能
let multiplayer = null

const connectToServer = () => {
  multiplayer.connect('ws://localhost:8080/tetris/game')
}

const createRoom = (roomName, playerName) => {
  multiplayer.createRoom(roomName, playerName)
}

const joinRoom = (roomId, playerName) => {
  multiplayer.joinRoom(roomId, playerName)
}

const leaveRoom = () => {
  multiplayer.leaveRoom()
}

const isConnected = computed(() => multiplayer?.isConnected.value || false)
const roomId = computed(() => multiplayer?.roomId.value || null)
const opponentId = computed(() => multiplayer?.opponentId.value || null)
</script>
```

---

## 4. 垃圾行系统 API

### 4.1 GarbageSystem 类

```javascript
import { GarbageSystem } from './game/systems/GarbageSystem'

// 创建实例
const garbageSystem = new GarbageSystem({
  mode: 'multiplier',      // 'multiplier' | 'classic'
  enableB2BCharge: true,   // 是否启用 B2B Charge
  b2bChargeStartAt: 4,     // B2B 充能开始阈值
  b2bChargePower: 4        // Surge 基础威力
})

// 计算攻击
const attack = garbageSystem.calculateAttack({
  rowCount: 4,             // 消除行数
  spinType: null,          // 't-spin' | 't-spin-mini' | null
  isPerfectClear: false,   // 是否全清
  clearedGarbage: false    // 是否消除了垃圾行
})

console.log(attack)
// {
//   damage: 6,              // 总伤害
//   sent: 4,                // 实际发送（抵消后）
//   cancelled: 2,           // 抵消的垃圾行
//   actionType: 'tetris',   // 动作类型
//   breakdown: {...},       // 伤害分解
//   state: {...}            // 当前状态
// }

// 接收垃圾行
garbageSystem.receiveGarbage(4, 5, 'Player A')

// 获取队列
console.log(garbageSystem.getGarbageQueue())
// [{ amount: 4, holeColumn: 5, fromPlayer: 'Player A' }]

// 抵消垃圾行
const cancelled = garbageSystem.cancelGarbage(2) // 抵消 2 行
console.log(cancelled) // 2

// 插入垃圾行到场地
const garbageLines = garbageSystem.flushGarbage()
console.log(garbageLines)
// [{ holeColumn: 5, fromPlayer: 'Player A' }, ...]

// 重置系统
garbageSystem.reset()
```

### 4.2 TetrisEngine 扩展方法

```javascript
// 接收垃圾行
engine.receiveGarbage(amount, holeColumn, fromPlayer)

// 手动插入垃圾行（通常由引擎自动调用）
engine.flushGarbage()

// 获取垃圾行状态
const state = engine.getGarbageState()
console.log(state)
// {
//   queue: [...],
//   pendingAmount: 4,
//   combo: 3,
//   b2bLevel: 2,
//   b2bCharge: 1,
//   stats: {...}
// }

// 重置垃圾行系统
engine.resetGarbageSystem()
```

---

## 5. 攻击伤害计算规则

### 5.1 基础伤害表

| 动作 | 伤害 | 触发 B2B |
|------|------|---------|
| Single | 0 | ❌ |
| Double | 1 | ❌ |
| Triple | 2 | ❌ |
| Tetris | 4 | ✅ |
| T-Spin 0 | 0 | ✅ |
| T-Spin 1 | 2 | ✅ |
| T-Spin 2 | 4 | ✅ |
| T-Spin 3 | 6 | ✅ |
| Mini T-Spin 1 | 0 | ✅ |
| Mini T-Spin 2 | 1 | ✅ |

### 5.2 加成计算

```javascript
// Multiplier Combo 公式
damage = baseDamage × (1 + 0.25 × combo)

// 示例：
// Tetris (4行) + Combo 3
// damage = 4 × (1 + 0.25 × 3) = 4 × 1.75 = 7 行

// B2B 加成：+1 行
// Perfect Clear 加成：+10 行
// 垃圾行清除加成：+1 行
```

---

## 6. WebSocket 服务端实现

完整的服务端协议文档已写入 `UserScore_API.md`，包括：

- ✅ 连接管理（握手、心跳、断线重连）
- ✅ 房间管理（创建、加入、离开、列表）
- ✅ 游戏状态同步（开始、结束、状态更新）
- ✅ 攻击系统（发送、接收、延迟转发）
- ✅ 错误处理（错误码、错误消息）
- ✅ 数据模型（Room、Player、Attack）
- ✅ Spring Boot 实现建议

**服务端需要实现的关键点：**

1. **攻击延迟** - 收到攻击后延迟 333ms（20帧）再转发
2. **洞口随机** - 服务端生成随机洞口列（0-9）
3. **心跳检测** - 60秒未收到消息则断开连接
4. **房间清理** - 空闲 5 分钟自动解散

---

## 7. 调试与测试

### 7.1 启用调试日志

```javascript
// 在浏览器控制台中
localStorage.setItem('debug', 'tetris:*')

// 查看垃圾行计算详情
localStorage.setItem('debug', 'tetris:garbage')

// 查看 WebSocket 消息
localStorage.setItem('debug', 'tetris:ws')
```

### 7.2 测试垃圾行抵消

```javascript
// 1. 接收 10 行垃圾行
engine.receiveGarbage(10, 3)
console.log(engine.getGarbageState().pendingAmount) // 10

// 2. 打出 Tetris（4 行攻击）
// 游戏内操作...

// 3. 检查抵消结果
console.log(engine.getGarbageState().pendingAmount) // 6 (10 - 4)
```

### 7.3 压力测试

```javascript
// 模拟高频攻击
function stressTest() {
  for (let i = 0; i < 100; i++) {
    setTimeout(() => {
      engine.receiveGarbage(
        Math.floor(Math.random() * 4) + 1,
        Math.floor(Math.random() * 10)
      )
    }, i * 100)
  }
}

stressTest()
```

---

## 8. 常见问题

### Q1: 垃圾行何时插入场地？
**A**: 每次方块锁定后自动插入（`lockPiece()` → `flushGarbage()`）

### Q2: 如何自定义垃圾行颜色？
**A**: 修改 `constants.js` 中的 `COLORS[99]`

### Q3: 如何禁用 B2B Charge？
**A**: 在创建 `GarbageSystem` 时设置 `enableB2BCharge: false`

### Q4: WebSocket 连接失败怎么办？
**A**: 检查服务端是否启动，URL 是否正确，CORS 是否配置

### Q5: 如何实现多人对战（>2人）？
**A**: 修改服务端 `Room.maxPlayers`，客户端支持多目标攻击

---

## 9. 下一步开发建议

### 9.1 功能扩展
- [ ] 添加 AI 对战模式（本地 AI vs 玩家）
- [ ] 实现观战功能
- [ ] 添加录像回放系统
- [ ] 支持自定义游戏规则

### 9.2 UI 优化
- [ ] 添加垃圾行接收音效
- [ ] 优化垃圾行动画效果
- [ ] 显示对手的游戏画面（小窗口）
- [ ] 添加聊天功能

### 9.3 性能优化
- [ ] 使用 Web Workers 处理 AI 计算
- [ ] 优化 WebSocket 消息压缩
- [ ] 添加网络质量指示器
- [ ] 实现客户端预测（减少延迟感）

---

## 10. 相关文档

- **垃圾行系统源码**: [src/game/systems/GarbageSystem.js](../src/game/systems/GarbageSystem.js)
- **WebSocket 客户端**: [src/api/WebSocketClient.js](../src/api/WebSocketClient.js)
- **服务端协议**: [UserScore_API.md](../UserScore_API.md)
- **UI 组件**: [src/components/GarbageQueue.vue](../src/components/GarbageQueue.vue)

---

## 📞 联系与贡献

如有问题或建议，欢迎提交 Issue 或 Pull Request！
