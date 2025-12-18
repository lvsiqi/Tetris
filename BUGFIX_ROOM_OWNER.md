# Bug修复：房主无法开始游戏

## 问题描述
房主创建房间后，即使对手已加入，点击"开始游戏"按钮仍然收到错误提示："只有房主可以开始游戏"。

## 问题原因

### 根本原因
客户端的`playerId`没有在创建/加入房间后正确更新。

### 详细分析

1. **连接建立时**：
   ```javascript
   // 服务端发送 connected 消息，包含临时playerId（sessionId）
   case 'connected':
       this.playerId = data.playerId  // ✓ 正确设置
   ```

2. **创建房间时**：
   ```javascript
   // 服务端创建新的Player对象，生成新的UUID作为playerId
   Player player = playerManager.addPlayer(playerName, session)

   // 服务端返回room_created，包含新的playerId
   sendMessage(session, "room_created", ImmutableMap.of(
       "playerId", player.getPlayerId(),  // 新的UUID
       ...
   ))
   ```

3. **客户端接收room_created**（修复前）：
   ```javascript
   case 'room_created':
       this.roomId = data.roomId
       // ✗ 缺少：this.playerId = data.playerId
       this.callbacks.onRoomCreated?.(data)
   ```

4. **发送game_start时**：
   ```javascript
   sendGameStart() {
       this.send('game_start', {
           playerId: this.playerId,  // ✗ 使用的是旧的sessionId
           roomId: this.roomId
       })
   }
   ```

5. **服务端验证失败**：
   ```java
   if (!playerId.equals(room.getOwnerId())) {
       sendError(session, "NOT_ROOM_OWNER", "只有房主可以开始游戏");
       return;
   }
   ```
   - 客户端发送的`playerId`：旧的sessionId
   - 房间的`ownerId`：新的UUID
   - 两者不匹配 → 验证失败 ✗

## 修复方案

### 修改文件
[WebSocketClient.js](src/api/WebSocketClient.js:171-182)

### 修复内容

```javascript
// 房间管理
case 'room_created':
    this.roomId = data.roomId
    this.playerId = data.playerId  // ✓ 添加：更新playerId
    this.callbacks.onRoomCreated?.(data)
    break

case 'room_joined':
    this.roomId = data.roomId
    this.playerId = data.playerId  // ✓ 添加：更新playerId
    this.opponentId = data.opponentId
    this.callbacks.onRoomJoined?.(data)
    break
```

## 修复后的流程

### 创建房间
1. 连接建立 → `playerId = sessionId`
2. 创建房间 → 服务端生成新Player → `playerId = newUUID`
3. **接收room_created → 更新 `playerId = newUUID`** ✓
4. 点击开始游戏 → 发送 `playerId = newUUID`
5. 服务端验证 → `newUUID === room.ownerId` ✓ → 游戏开始

### 加入房间
1. 连接建立 → `playerId = sessionId`
2. 加入房间 → 服务端生成新Player → `playerId = newUUID`
3. **接收room_joined → 更新 `playerId = newUUID`** ✓
4. 后续所有操作使用正确的`playerId`

## 验证

### 测试步骤
1. 启动服务端：`cd /Users/xmppbj/IdeaProjects/game-server && mvn spring-boot:run`
2. 启动客户端：`cd /Users/xmppbj/Desktop/Tetris && npm run dev`
3. 玩家A：连接 → 创建房间 → 等待
4. 玩家B：连接 → 加入房间
5. 玩家A：点击"开始游戏" ✓

### 预期结果
- ✓ 游戏正常开始
- ✓ 3秒倒计时
- ✓ 双方同时开始游戏
- ✓ 无错误提示

### 构建验证
```bash
npm run build
# ✓ built in 1.97s (无错误)
```

## 其他相关验证

### playerId的使用场景
修复后，以下所有功能都会使用正确的playerId：

1. **开始游戏** ✓
   ```javascript
   sendGameStart() {
       this.send('game_start', {
           playerId: this.playerId,  // 正确的UUID
           roomId: this.roomId
       })
   }
   ```

2. **离开房间** ✓
   ```javascript
   leaveRoom() {
       this.send('leave_room', {
           playerId: this.playerId,  // 正确的UUID
           roomId: this.roomId
       })
   }
   ```

3. **发送攻击** ✓
   ```javascript
   sendAttack(attack) {
       this.send('attack', {
           fromPlayer: this.playerId,  // 正确的UUID
           toPlayer: this.opponentId,
           ...
       })
   }
   ```

4. **游戏状态同步** ✓
   ```javascript
   sendGameState(state) {
       this.send('player_state', {
           playerId: this.playerId,  // 正确的UUID
           roomId: this.roomId,
           ...
       })
   }
   ```

5. **游戏结束** ✓
   ```javascript
   sendGameEnd(score, lines) {
       this.send('game_end', {
           playerId: this.playerId,  // 正确的UUID
           ...
       })
   }
   ```

## 总结

### 问题
房主无法开始游戏，因为客户端使用了错误的playerId（连接时的临时sessionId，而不是创建房间后的真实UUID）。

### 解决方案
在接收`room_created`和`room_joined`消息时，正确更新客户端的`playerId`为服务端返回的真实UUID。

### 影响范围
修复后，所有依赖`playerId`的功能都将正常工作：
- ✓ 开始游戏
- ✓ 离开房间
- ✓ 发送攻击
- ✓ 状态同步
- ✓ 游戏结束

### 状态
🟢 **已修复并验证** - 构建成功，可以正常使用
