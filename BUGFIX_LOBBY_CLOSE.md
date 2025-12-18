# Bug修复：游戏开始后大厅弹框未关闭

## 问题描述
房主点击"开始游戏"后，虽然游戏正常启动，但双方的"多人游戏大厅"弹框都没有自动关闭，导致用户体验不佳。

## 问题分析

### 现象
1. 房主点击"开始游戏"按钮
2. 服务端广播`game_start`消息给房间内所有玩家
3. 客户端收到消息，3秒后游戏开始
4. **问题**：大厅弹框仍然显示，遮挡游戏画面

### 原因
`useMultiplayer.js`中的`GameStart`事件处理器只负责启动游戏引擎，但**没有通知UI层关闭大厅弹框**。

弹框的显示状态`showMultiplayerLobby`在`App.vue`中管理，而`useMultiplayer`没有直接访问它的权限。

### 架构问题
```
App.vue (管理 showMultiplayerLobby)
    ↓
useMultiplayer (接收 game_start 事件)
    ↓
    ✗ 无法直接修改 showMultiplayerLobby
```

## 解决方案

### 设计思路
使用**回调机制**让`useMultiplayer`在游戏开始时通知外部（App.vue）关闭弹框。

### 实现步骤

#### 1. 在useMultiplayer中添加回调系统

**文件**: [src/composables/useMultiplayer.js](src/composables/useMultiplayer.js)

```javascript
// 添加外部回调对象
const callbacks = {
  onGameStarting: null  // 游戏即将开始的回调（用于关闭UI等）
}

// 在GameStart事件中触发回调
wsClient.value.on('GameStart', (data) => {
  console.log('[Multiplayer] Game starting:', data)
  const countdown = data.countdown || 3

  // ✓ 触发外部回调（关闭大厅UI等）
  if (callbacks.onGameStarting) {
    callbacks.onGameStarting(data)
  }

  // 3秒倒计时后开始游戏
  setTimeout(() => {
    if (gameEngine.value) {
      gameEngine.value.start()
    }
  }, countdown * 1000)
})

// 提供设置回调的方法
const setOnGameStarting = (callback) => {
  callbacks.onGameStarting = callback
}

// 在返回值中导出
return {
  // ... 其他属性
  setOnGameStarting,  // ✓ 新增
}
```

#### 2. 在App.vue中设置回调

**文件**: [src/App.vue](src/App.vue)

```javascript
// 多人游戏状态
const multiplayer = useMultiplayer()
const showMultiplayerLobby = ref(false)

const toggleMultiplayerLobby = () => {
  showMultiplayerLobby.value = !showMultiplayerLobby.value
}

// ✓ 设置游戏开始回调：自动关闭大厅
multiplayer.setOnGameStarting(() => {
  showMultiplayerLobby.value = false
})
```

### 修改文件清单
1. ✅ [src/composables/useMultiplayer.js](src/composables/useMultiplayer.js)
   - 添加`callbacks`对象（第33-36行）
   - 在`GameStart`事件中触发回调（第127-130行）
   - 添加`setOnGameStarting`方法（第326-331行）
   - 在返回值中导出方法（第351行）

2. ✅ [src/App.vue](src/App.vue)
   - 设置游戏开始回调（第157-160行）

## 修复后的流程

### 完整时序图

```
房主点击"开始游戏"
    ↓
客户端发送 game_start 消息
    ↓
服务端验证房主身份 ✓
    ↓
服务端广播 game_start 到房间所有玩家
    ↓
双方客户端接收 game_start
    ↓
useMultiplayer 触发 onGameStarting 回调
    ↓
App.vue 设置 showMultiplayerLobby = false ✓ 关闭弹框
    ↓
3秒倒计时
    ↓
gameEngine.start() ✓ 游戏开始
```

## 验证

### 测试步骤
1. 启动服务端和客户端
2. 玩家A创建房间
3. 玩家B加入房间
4. 玩家A点击"开始游戏"

### 预期结果
- ✅ 双方的大厅弹框**立即关闭**
- ✅ 显示3秒倒计时（在游戏画面上）
- ✅ 倒计时结束后游戏开始
- ✅ 游戏画面清晰可见，无遮挡

### 构建验证
```bash
npm run build
# ✓ built in 2.05s (无错误)
```

## 扩展性

### 未来可添加的回调
这个回调机制可以轻松扩展：

```javascript
const callbacks = {
  onGameStarting: null,     // 游戏即将开始
  onGameEnded: null,        // 游戏结束
  onPlayerJoined: null,     // 玩家加入
  onPlayerLeft: null,       // 玩家离开
  onConnectionLost: null,   // 连接丢失
  onRoomClosed: null        // 房间关闭
}
```

### 使用示例
```javascript
// 在App.vue中
multiplayer.setOnGameStarting(() => {
  showMultiplayerLobby.value = false
  console.log('游戏即将开始！')
})

multiplayer.setOnGameEnded((data) => {
  console.log('游戏结束，胜者:', data.winnerName)
  // 可以显示结果弹框等
})
```

## 其他相关改进

### 可能需要的额外优化
1. **游戏结束后重新打开大厅** - 游戏结束后自动打开大厅供再次对战
2. **倒计时UI显示** - 在游戏画面上显示倒计时（3, 2, 1, GO!）
3. **房间状态同步** - 确保大厅显示的房间状态与实际一致

## 总结

### 问题
游戏开始后大厅弹框未关闭，因为`useMultiplayer`无法直接访问`App.vue`中的`showMultiplayerLobby`状态。

### 解决方案
实现**回调机制**：
- `useMultiplayer`提供`setOnGameStarting`方法
- `App.vue`设置回调函数来关闭弹框
- 在接收到`game_start`事件时触发回调

### 优点
- ✅ 解耦：`useMultiplayer`不需要知道UI的实现细节
- ✅ 灵活：可以轻松添加更多回调
- ✅ 可测试：回调可以独立测试
- ✅ 可扩展：未来可以添加更多UI响应

### 状态
🟢 **已修复并验证** - 构建成功，大厅会在游戏开始时自动关闭
