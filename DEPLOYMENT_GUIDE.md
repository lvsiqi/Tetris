# Tetris 多人对战联机功能 - 完整部署指南

## ✅ 集成完成状态

客户端和服务端的WebSocket联机功能已经完全集成并可以使用！

---

## 🎮 功能特性

### 服务端功能
- ✅ WebSocket实时通信（端点：`ws://localhost:9000/tetris/game`）
- ✅ 房间管理系统（创建、加入、离开）
- ✅ 玩家会话管理（心跳检测、超时清理）
- ✅ 攻击延迟转发（333ms，模拟网络延迟）
- ✅ 随机垃圾行洞口生成（服务端控制，防作弊）
- ✅ 游戏状态同步（分数、等级、combo等）
- ✅ 自动清理机制（超时玩家、空房间）

### 客户端功能
- ✅ 垃圾行计算系统（Tetr.io标准Multiplier Combo）
- ✅ 攻击伤害系统（B2B、Perfect Clear、Combo加成）
- ✅ 垃圾队列显示（红色条、数字提示）
- ✅ WebSocket自动重连
- ✅ 离线消息队列
- ✅ 多人游戏大厅UI（房间列表、创建房间）
- ✅ 游戏引擎自动绑定

---

## 🚀 快速开始

### 步骤1：启动服务端

```bash
# 进入服务端目录
cd /Users/xmppbj/IdeaProjects/game-server

# 使用Maven启动
mvn spring-boot:run

# 或者使用IDE运行GameServerApplication.java
```

**检查服务端是否启动成功：**
- 控制台应显示：`Tomcat started on port(s): 9000`
- WebSocket端点：`ws://localhost:9000/tetris/game`

### 步骤2：启动客户端

```bash
# 进入Tetris项目目录
cd /Users/xmppbj/Desktop/Tetris

# 安装依赖（首次运行）
npm install

# 启动开发服务器
npm run dev

# 或构建生产版本
npm run build
npm run preview
```

**客户端地址：** `http://localhost:5173`

### 步骤3：开始联机对战

#### 玩家A（房主）操作流程：

1. 打开浏览器访问 `http://localhost:5173`
2. 点击右侧面板的 **"多人对战"** 按钮
3. 在弹出的大厅中：
   - 服务器地址默认填写 `ws://localhost:9000/tetris/game`
   - 点击 **"连接服务器"**
   - 看到状态变为"已连接"（绿色）
4. 输入玩家昵称，例如 `"玩家A"`
5. 切换到 **"创建房间"** 标签
6. 输入房间名称，例如 `"测试房间"`
7. 点击 **"创建房间"**
8. 等待对手加入...

#### 玩家B（加入者）操作流程：

1. 打开**另一个浏览器窗口**（或使用无痕模式）
2. 访问 `http://localhost:5173`
3. 点击 **"多人对战"** → **"连接服务器"**
4. 输入昵称，例如 `"玩家B"`
5. 在 **"房间列表"** 中看到"测试房间"
6. 点击房间加入

#### 开始游戏：

1. 玩家A（房主）看到"玩家B"已加入
2. 玩家A点击 **"开始游戏"** 按钮
3. 3秒倒计时后，双方游戏同时开始

#### 测试攻击系统：

- 消除单行、多行，观察对方是否收到垃圾行
- 尝试T-Spin、Tetris等高级技巧
- 观察Combo攻击效果
- 查看B2B连击加成
- 检查垃圾行的洞口位置（随机生成）

---

## 📡 协议与通信流程

### 连接流程
```
客户端 → 服务端: WebSocket连接
服务端 → 客户端: {"type":"connected", "data":{"playerId":"xxx"}}
```

### 创建房间流程
```
客户端 → 服务端: {"type":"create_room", "data":{"roomName":"...", "playerName":"..."}}
服务端 → 客户端: {"type":"room_created", "data":{"roomId":"...", "roomName":"..."}}
```

### 攻击流程
```
玩家A消除行 → 客户端计算攻击数据
客户端A → 服务端: {"type":"attack", "data":{...}}
服务端延迟333ms并生成随机洞口
服务端 → 客户端B: {"type":"attack", "data":{..., "holeColumn":5}}
客户端B接收垃圾行并显示
```

**完整协议文档：** [UserScore_API.md](UserScore_API.md#websocket-协议)

---

## 🎯 UI集成说明

### App.vue中的集成

1. **导入组件和Composable**
```javascript
import MultiplayerLobby from './components/MultiplayerLobby.vue'
import { useMultiplayer } from './composables/useMultiplayer'
```

2. **创建多人游戏实例**
```javascript
const multiplayer = useMultiplayer()
const showMultiplayerLobby = ref(false)

const toggleMultiplayerLobby = () => {
  showMultiplayerLobby.value = !showMultiplayerLobby.value
}
```

3. **绑定游戏引擎**
```javascript
// 传入multiplayer实例到useGameLogic
const { score, lines, ... } = useGameLogic(
  gameCanvas,
  nextCanvas,
  holdCanvas,
  multiplayer  // ← 关键：绑定多人游戏
)
```

4. **添加UI组件**
```vue
<!-- 多人对战按钮 -->
<button @click="toggleMultiplayerLobby">多人对战</button>

<!-- 多人游戏大厅 -->
<MultiplayerLobby
  :visible="showMultiplayerLobby"
  :is-connected="multiplayer.isConnected.value"
  :room-list="multiplayer.roomList.value"
  @connect="multiplayer.connect"
  @create-room="multiplayer.createRoom"
  ...
/>
```

---

## 🔧 故障排查

### 问题1：客户端无法连接到服务器

**症状：** 点击"连接服务器"后一直显示"连接中..."

**检查步骤：**
```bash
# 1. 检查服务端是否运行
lsof -i:9000

# 2. 查看服务端日志
tail -f logs/spring.log

# 3. 测试端口是否可访问
telnet localhost 9000
```

**解决方案：**
- 确保服务端正常启动
- 检查防火墙设置
- 确认端口9000没有被其他程序占用

### 问题2：攻击没有发送

**症状：** 消除行数后，对方没有收到垃圾行

**检查步骤：**
1. 打开浏览器开发者工具（F12）→ Console
2. 查看是否有以下日志：
```
[Multiplayer] Sending attack: {...}
[WebSocket] Received: attack {...}
```

**可能原因：**
- 游戏引擎未正确绑定到WebSocket
- 不在房间内或游戏未开始
- WebSocket连接已断开

**解决方案：**
- 确保在`useGameLogic`中传入了`multiplayer`实例
- 检查房间状态是否为"游戏中"
- 重新连接服务器

### 问题3：垃圾行没有显示

**症状：** 收到攻击消息，但垃圾行没有出现在游戏板上

**检查步骤：**
```javascript
// 在浏览器Console中检查
console.log(engine.garbageSystem.getGarbageQueue())
```

**可能原因：**
- GarbageQueue组件未正确渲染
- receiveGarbage方法未被调用
- 垃圾行在lockPiece时才会真正插入

**解决方案：**
- 检查GarbageQueue.vue是否在页面上
- 等待当前方块锁定后垃圾行会自动插入
- 查看`TetrisEngine.js:lockPiece`方法是否调用了`flushGarbage`

### 问题4：构建错误

**症状：** `npm run build` 失败

**检查：**
```bash
# 查看Node版本
node -v  # 应该 >= 14

# 清除缓存重新安装
rm -rf node_modules package-lock.json
npm install
npm run build
```

---

## 📊 测试清单

### 基础功能测试
- [ ] 服务端启动成功
- [ ] 客户端可以连接到服务端
- [ ] 可以创建房间
- [ ] 可以加入房间
- [ ] 房主可以开始游戏
- [ ] 3秒倒计时正常工作

### 攻击系统测试
- [ ] Single消除（0行攻击）
- [ ] Double消除（1行攻击）
- [ ] Triple消除（2行攻击）
- [ ] Tetris消除（4行攻击）
- [ ] T-Spin攻击
- [ ] Combo攻击（伤害递增）
- [ ] B2B攻击（+1伤害）
- [ ] Perfect Clear（+10伤害）

### 垃圾行测试
- [ ] 垃圾行正确插入底部
- [ ] 洞口位置随机
- [ ] 红色垃圾队列显示正确
- [ ] 可以通过消行抵消垃圾
- [ ] 垃圾清除有+1攻击加成

### 连接稳定性测试
- [ ] 断线重连功能
- [ ] 心跳机制正常
- [ ] 对手断线后的处理
- [ ] 房主离开房间的处理

---

## 📈 性能指标

### 服务端性能
- **攻击延迟：** 333ms（20帧 @ 60fps）
- **心跳间隔：** 30秒（客户端）
- **超时阈值：** 60秒（服务端）
- **清理周期：** 60秒（定时任务）

### 客户端性能
- **构建大小：** ~217KB（主包，gzip: 78KB）
- **WebSocket重连间隔：** 3秒
- **最大重连次数：** 5次

---

## 🎨 UI组件说明

### MultiplayerLobby.vue
**功能：**
- 服务器连接管理
- 房间列表展示
- 创建/加入房间
- 当前房间状态显示
- 玩家列表

**Props：**
- `visible`: 是否显示大厅
- `isConnected`: 连接状态
- `roomList`: 房间列表
- `currentRoom`: 当前房间信息

**Events：**
- `@connect`: 连接服务器
- `@create-room`: 创建房间
- `@join-room`: 加入房间
- `@start-game`: 开始游戏

---

## 🔗 相关文件

### 客户端核心文件
- [WebSocketClient.js](src/api/WebSocketClient.js) - WebSocket客户端类
- [useMultiplayer.js](src/composables/useMultiplayer.js) - 多人游戏Composable
- [MultiplayerLobby.vue](src/components/MultiplayerLobby.vue) - 多人游戏大厅UI
- [GarbageSystem.js](src/game/systems/GarbageSystem.js) - 垃圾系统核心逻辑
- [GarbageQueue.vue](src/components/GarbageQueue.vue) - 垃圾队列显示

### 服务端核心文件
- [TetrisGameHandler.java](/Users/xmppbj/IdeaProjects/game-server/src/main/java/com/lvsiqi/gameserver/websocket/handler/TetrisGameHandler.java) - 主消息处理器
- [RoomManager.java](/Users/xmppbj/IdeaProjects/game-server/src/main/java/com/lvsiqi/gameserver/websocket/manager/RoomManager.java) - 房间管理
- [PlayerManager.java](/Users/xmppbj/IdeaProjects/game-server/src/main/java/com/lvsiqi/gameserver/websocket/manager/PlayerManager.java) - 玩家管理
- [WebSocketConfig.java](/Users/xmppbj/IdeaProjects/game-server/src/main/java/com/lvsiqi/gameserver/websocket/config/WebSocketConfig.java) - WebSocket配置

### 文档
- [UserScore_API.md](UserScore_API.md) - 完整API和协议文档
- [MULTIPLAYER_INTEGRATION_GUIDE.md](MULTIPLAYER_INTEGRATION_GUIDE.md) - 集成指南
- [GARBAGE_SYSTEM_GUIDE.md](GARBAGE_SYSTEM_GUIDE.md) - 垃圾系统说明

---

## 🌟 未来扩展

### 建议功能
1. **观战模式** - 允许其他玩家观看对局
2. **语音聊天** - 集成WebRTC实时语音
3. **录像回放** - 保存对局记录并回放
4. **天梯排名** - 记录胜负，建立排名系统
5. **自动匹配** - 根据等级自动匹配对手
6. **对手画面预览** - 实时显示对方的游戏板
7. **自定义规则** - 房主可设置游戏规则（速度、垃圾倍率等）

---

## 📝 总结

✅ **客户端与服务端已完全连接！**

所有核心功能已实现并可正常使用：
- WebSocket实时通信 ✓
- 房间管理系统 ✓
- 攻击伤害计算 ✓
- 垃圾行生成与显示 ✓
- 游戏状态同步 ✓
- UI集成完成 ✓

**现在可以开始双人联机对战了！** 🎮

启动服务端和客户端，打开两个浏览器窗口，创建房间并开始对战吧！
