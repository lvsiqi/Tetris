# User Score API 文档

## 基础信息
- **Base URL**: `/user-score`
- **统一响应格式**:
  所有接口均返回统一的 JSON 格式：
  ```json
  {
    "code": 200,      // 状态码: 200 成功, 500 失败
    "message": "Success", // 提示信息
    "data": ...       // 业务数据
  }
  ```

---

# WebSocket 联机对战协议

## 连接信息
- **WebSocket URL**: `ws://your-server:port/tetris/game`
- **协议**: WebSocket (RFC 6455)
- **心跳间隔**: 30 秒
- **消息格式**: JSON

## 消息结构

所有 WebSocket 消息均使用 JSON 格式，结构如下：

```json
{
  "type": "message_type",
  "data": {
    // 具体数据
  },
  "timestamp": 1234567890123
}
```

---

## 1. 连接管理

### 1.1 客户端连接

**客户端** → **服务端**

WebSocket 握手完成后，客户端自动连接成功。

**服务端响应：**

```json
{
  "type": "connected",
  "data": {
    "playerId": "player-uuid-123",
    "serverTime": 1234567890123
  }
}
```

### 1.2 心跳机制

**客户端** → **服务端**（每 30 秒）

```json
{
  "type": "ping",
  "timestamp": 1234567890123
}
```

**服务端响应：**

```json
{
  "type": "pong",
  "data": {
    "serverTime": 1234567890123
  }
}
```

**说明**：
- 客户端每 30 秒发送一次 `ping`
- 服务端收到后立即回复 `pong`
- 如果 60 秒未收到客户端消息，服务端断开连接

---

## 2. 房间管理

### 2.1 创建房间

**客户端** → **服务端**

```json
{
  "type": "create_room",
  "data": {
    "roomName": "Room 1",
    "playerName": "Player A"
  }
}
```

**服务端响应：**

```json
{
  "type": "room_created",
  "data": {
    "roomId": "room-uuid-456",
    "roomName": "Room 1",
    "playerId": "player-uuid-123",
    "playerName": "Player A",
    "createdAt": 1234567890123
  }
}
```

**数据字段说明：**

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| roomName | string | 是 | 房间名称（最长50字符） |
| playerName | string | 是 | 玩家名称（最长20字符） |

### 2.2 获取房间列表

**客户端** → **服务端**

```json
{
  "type": "get_room_list"
}
```

**服务端响应：**

```json
{
  "type": "room_list",
  "data": {
    "rooms": [
      {
        "roomId": "room-uuid-456",
        "roomName": "Room 1",
        "playerCount": 1,
        "maxPlayers": 2,
        "status": "waiting",
        "createdAt": 1234567890123
      }
    ]
  }
}
```

**房间状态说明：**

| 状态 | 说明 |
|------|------|
| waiting | 等待玩家加入（未满员） |
| playing | 游戏进行中 |
| finished | 游戏已结束 |

### 2.3 加入房间

**客户端** → **服务端**

```json
{
  "type": "join_room",
  "data": {
    "roomId": "room-uuid-456",
    "playerName": "Player B"
  }
}
```

**服务端响应（给加入者）：**

```json
{
  "type": "room_joined",
  "data": {
    "roomId": "room-uuid-456",
    "playerId": "player-uuid-789",
    "playerName": "Player B",
    "opponentId": "player-uuid-123",
    "opponentName": "Player A"
  }
}
```

**服务端广播（给房间内其他玩家）：**

```json
{
  "type": "player_joined",
  "data": {
    "playerId": "player-uuid-789",
    "playerName": "Player B",
    "roomId": "room-uuid-456"
  }
}
```

**错误响应：**

```json
{
  "type": "error",
  "data": {
    "code": "ROOM_FULL",
    "message": "房间已满"
  }
}
```

**错误码说明：**

| 错误码 | 说明 |
|--------|------|
| ROOM_NOT_FOUND | 房间不存在 |
| ROOM_FULL | 房间已满 |
| ROOM_CLOSED | 房间已关闭 |
| ALREADY_IN_ROOM | 已在其他房间中 |

### 2.4 离开房间

**客户端** → **服务端**

```json
{
  "type": "leave_room",
  "data": {
    "roomId": "room-uuid-456",
    "playerId": "player-uuid-123"
  }
}
```

**服务端广播（给房间内其他玩家）：**

```json
{
  "type": "player_left",
  "data": {
    "playerId": "player-uuid-123",
    "playerName": "Player A",
    "reason": "left"
  }
}
```

**说明**：
- 如果房主离开，房间自动解散
- 如果游戏进行中离开，视为投降

---

## 3. 游戏状态同步

### 3.1 游戏开始

**客户端** → **服务端**（房主发起）

```json
{
  "type": "game_start",
  "data": {
    "roomId": "room-uuid-456",
    "playerId": "player-uuid-123"
  }
}
```

**服务端广播（给房间内所有玩家）：**

```json
{
  "type": "game_start",
  "data": {
    "roomId": "room-uuid-456",
    "countdown": 3,
    "startTime": 1234567893123
  }
}
```

**说明**：
- `countdown`: 倒计时秒数（3秒）
- `startTime`: 游戏实际开始的时间戳
- 服务端在发送消息后 3 秒开始游戏

### 3.2 玩家状态更新

**客户端** → **服务端**（每 1 秒或状态变化时）

```json
{
  "type": "player_state",
  "data": {
    "playerId": "player-uuid-123",
    "roomId": "room-uuid-456",
    "state": {
      "score": 1500,
      "lines": 15,
      "level": 2,
      "combo": 3,
      "b2bLevel": 2,
      "pendingGarbage": 4
    }
  }
}
```

**服务端转发（给房间内其他玩家）：**

```json
{
  "type": "player_state",
  "data": {
    "playerId": "player-uuid-123",
    "playerName": "Player A",
    "state": {
      "score": 1500,
      "lines": 15,
      "level": 2,
      "combo": 3,
      "b2bLevel": 2,
      "pendingGarbage": 4
    }
  }
}
```

**状态字段说明：**

| 字段 | 类型 | 说明 |
|------|------|------|
| score | integer | 当前分数 |
| lines | integer | 消除行数 |
| level | integer | 当前等级 |
| combo | integer | 当前 Combo |
| b2bLevel | integer | Back-to-Back 等级 |
| pendingGarbage | integer | 待接收垃圾行数 |

### 3.3 游戏结束

**客户端** → **服务端**

```json
{
  "type": "game_end",
  "data": {
    "roomId": "room-uuid-456",
    "playerId": "player-uuid-123",
    "score": 5000,
    "lines": 50,
    "reason": "gameover"
  }
}
```

**服务端广播（给房间内所有玩家）：**

```json
{
  "type": "game_end",
  "data": {
    "roomId": "room-uuid-456",
    "winnerId": "player-uuid-789",
    "winnerName": "Player B",
    "loserId": "player-uuid-123",
    "loserName": "Player A",
    "results": [
      {
        "playerId": "player-uuid-789",
        "playerName": "Player B",
        "score": 8000,
        "lines": 80,
        "rank": 1
      },
      {
        "playerId": "player-uuid-123",
        "playerName": "Player A",
        "score": 5000,
        "lines": 50,
        "rank": 2
      }
    ]
  }
}
```

**结束原因说明：**

| 原因 | 说明 |
|------|------|
| gameover | 自己 Game Over |
| opponent_left | 对手离开 |
| timeout | 超时 |

---

## 4. 攻击系统

### 4.1 发送攻击

**客户端** → **服务端**

```json
{
  "type": "attack",
  "data": {
    "fromPlayer": "player-uuid-123",
    "toPlayer": "player-uuid-789",
    "roomId": "room-uuid-456",
    "attack": {
      "damage": 6,
      "sent": 4,
      "cancelled": 2,
      "actionType": "t-spin-2",
      "combo": 3,
      "b2bLevel": 2
    }
  }
}
```

**服务端转发（给目标玩家，延迟 20 帧约 333ms）：**

```json
{
  "type": "attack",
  "data": {
    "fromPlayer": "player-uuid-123",
    "fromPlayerName": "Player A",
    "attack": {
      "damage": 6,
      "sent": 4,
      "cancelled": 2,
      "actionType": "t-spin-2",
      "combo": 3,
      "b2bLevel": 2,
      "holeColumn": 5
    },
    "serverTime": 1234567890456
  }
}
```

**攻击数据字段说明：**

| 字段 | 类型 | 说明 |
|------|------|------|
| damage | integer | 总伤害（垃圾行数） |
| sent | integer | 实际发送（抵消后） |
| cancelled | integer | 被抵消的垃圾行数 |
| actionType | string | 动作类型（single/double/triple/tetris/t-spin-1等） |
| combo | integer | Combo 等级 |
| b2bLevel | integer | B2B 等级 |
| holeColumn | integer | 垃圾行洞口列（服务端随机生成 0-9） |

**说明**：
- 服务端收到攻击后延迟 **20 帧（约 333ms）** 再转发
- `holeColumn` 由服务端随机生成（0-9）
- 如果目标玩家已 Game Over，攻击不转发

---

## 5. 错误处理

### 5.1 错误消息格式

```json
{
  "type": "error",
  "data": {
    "code": "ERROR_CODE",
    "message": "错误描述",
    "details": {
      // 可选的详细信息
    }
  }
}
```

### 5.2 错误码列表

| 错误码 | HTTP 状态码等价 | 说明 |
|--------|----------------|------|
| INVALID_MESSAGE | 400 | 消息格式错误 |
| ROOM_NOT_FOUND | 404 | 房间不存在 |
| ROOM_FULL | 403 | 房间已满 |
| ROOM_CLOSED | 403 | 房间已关闭 |
| ALREADY_IN_ROOM | 409 | 已在其他房间中 |
| NOT_IN_ROOM | 403 | 未加入房间 |
| NOT_ROOM_OWNER | 403 | 不是房主 |
| GAME_NOT_STARTED | 403 | 游戏未开始 |
| PLAYER_NOT_FOUND | 404 | 玩家不存在 |
| SERVER_ERROR | 500 | 服务器内部错误 |

---

## 6. 数据模型

### 6.1 房间模型（Room）

```java
public class Room {
    private String roomId;        // 房间ID（UUID）
    private String roomName;      // 房间名称
    private String ownerId;       // 房主ID
    private List<Player> players; // 玩家列表（最多2人）
    private RoomStatus status;    // 房间状态
    private Long createdAt;       // 创建时间戳
    private Long startedAt;       // 游戏开始时间戳
    private Integer maxPlayers;   // 最大玩家数（默认2）
}

public enum RoomStatus {
    WAITING,   // 等待玩家
    PLAYING,   // 游戏中
    FINISHED   // 已结束
}
```

### 6.2 玩家模型（Player）

```java
public class Player {
    private String playerId;      // 玩家ID（UUID）
    private String playerName;    // 玩家名称
    private String roomId;        // 所在房间ID
    private PlayerState state;    // 游戏状态
    private WebSocketSession session; // WebSocket 会话
    private Long connectedAt;     // 连接时间戳
    private Long lastHeartbeat;   // 最后心跳时间
}

public class PlayerState {
    private Integer score;        // 分数
    private Integer lines;        // 行数
    private Integer level;        // 等级
    private Integer combo;        // Combo
    private Integer b2bLevel;     // B2B 等级
    private Integer pendingGarbage; // 待接收垃圾行
}
```

### 6.3 攻击模型（Attack）

```java
public class Attack {
    private String attackId;      // 攻击ID（UUID）
    private String fromPlayer;    // 发送玩家ID
    private String toPlayer;      // 目标玩家ID
    private String roomId;        // 房间ID
    private Integer damage;       // 总伤害
    private Integer sent;         // 实际发送
    private Integer cancelled;    // 抵消数量
    private String actionType;    // 动作类型
    private Integer combo;        // Combo
    private Integer b2bLevel;     // B2B 等级
    private Integer holeColumn;   // 洞口列（服务端生成）
    private Long createdAt;       // 创建时间戳
    private Long deliverAt;       // 交付时间戳（延迟后）
}
```

---

## 7. 服务端实现建议

### 7.1 核心功能

1. **连接管理**
   - 维护 `Map<String, WebSocketSession>` 管理所有连接
   - 每 60 秒检查心跳，超时断开

2. **房间管理**
   - 维护 `Map<String, Room>` 管理所有房间
   - 房间空闲 5 分钟自动解散
   - 游戏结束后保留房间 30 秒

3. **攻击转发**
   - 使用 `ScheduledExecutorService` 延迟 333ms 转发
   - 随机生成洞口列（0-9）
   - 记录攻击历史用于回放

4. **状态同步**
   - 每个玩家的状态变化立即广播给房间内其他玩家
   - 使用 `@Scheduled` 定时清理断线玩家

### 7.2 技术栈建议

- **Spring Boot** + **Spring WebSocket**
- **Redis** 用于分布式会话管理
- **MySQL** 用于持久化房间和游戏记录
- **RabbitMQ** 用于消息队列（可选）

### 7.3 关键代码框架（Spring Boot）

```java
@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {
    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(tetrisGameHandler(), "/tetris/game")
                .setAllowedOrigins("*");
    }

    @Bean
    public TetrisGameHandler tetrisGameHandler() {
        return new TetrisGameHandler();
    }
}

@Component
public class TetrisGameHandler extends TextWebSocketHandler {

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        // 连接建立
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        // 处理消息
        String payload = message.getPayload();
        JsonNode json = objectMapper.readTree(payload);
        String type = json.get("type").asText();

        switch (type) {
            case "create_room":
                handleCreateRoom(session, json);
                break;
            case "join_room":
                handleJoinRoom(session, json);
                break;
            case "attack":
                handleAttack(session, json);
                break;
            // ... 其他消息类型
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        // 连接断开
    }
}
```

---

## 8. 测试建议

### 8.1 单元测试

- 房间创建/加入/离开逻辑
- 攻击计算和转发逻辑
- 心跳超时机制

### 8.2 集成测试

- WebSocket 连接建立和断开
- 消息收发正确性
- 多客户端并发测试

### 8.3 压力测试

- 100 并发连接
- 每秒 1000 条攻击消息
- 网络延迟模拟（100ms, 500ms）

---

## 9. 安全建议

1. **身份验证**
   - 连接时验证用户 token
   - 使用 JWT 或 Session

2. **消息验证**
   - 校验消息格式和字段
   - 防止恶意数据注入

3. **频率限制**
   - 限制每秒最多 10 条攻击消息
   - 超出限制断开连接

4. **房间权限**
   - 只有房主可以开始游戏
   - 只能攻击同房间玩家

---

## 接口签名策略（HTTP API）
为了保证接口安全性，所有接口请求头 (Header) 中必须包含以下签名信息。

### 1. 必需 Header
| Header 名 | 描述 | 示例 |
| :--- | :--- | :--- |
| `X-Timestamp` | 当前时间戳 (毫秒)，有效期 5 分钟 | `1678888888888` |
| `X-Nonce` | 随机字符串 (建议 UUID 或随机数) | `abc-123-xyz` |
| `X-Sign` | 签名结果 (大写 MD5) | `A1B2C3D4...` |

### 2. 签名算法
1.  **准备参数**:
    *   `timestamp`: Header 中的 `X-Timestamp`
    *   `nonce`: Header 中的 `X-Nonce`
    *   `secret`: 固定密钥 `game-server-2024`

2.  **拼接字符串**:
    格式: `nonce={nonce}&timestamp={timestamp}&secret={secret}`
    示例: `nonce=abc-123-xyz&timestamp=1678888888888&secret=game-server-2024`

3.  **生成签名**:
    对拼接后的字符串进行 MD5 加密，并转为**大写**。
    `sign = MD5(string).toUpperCase()`

### 3. 示例代码 (JavaScript)
```javascript
import md5 from 'md5'; // 假设使用 md5 库

const secret = 'game-server-2024';
const timestamp = Date.now();
const nonce = Math.random().toString(36).substring(2);

const rawString = `nonce=${nonce}&timestamp=${timestamp}&secret=${secret}`;
const sign = md5(rawString).toUpperCase();

// 请求 Header
const headers = {
  'X-Timestamp': timestamp,
  'X-Nonce': nonce,
  'X-Sign': sign
};
```

## 接口列表

### 1. 新增用户分数
创建新的用户分数记录。

- **URL**: `/add`
- **Method**: `POST`
- **Content-Type**: `application/json`

#### 请求参数 (Body)
| 字段名 | 类型 | 必填 | 描述 |
| :--- | :--- | :--- | :--- |
| identityCode | string | 是 | 浏览器指纹 (唯一) |
| userName | string | 是 | 用户名 (唯一) |
| score | integer | 否 | 游戏分数 (默认0) |
| comment | string | 否 | 用户留言 |

**示例请求:**
```json
{
  "identityCode": "browser-fingerprint-123",
  "userName": "player1",
  "score": 100,
  "comment": "Hello World!"
}
```

#### 响应参数
`data` 字段为创建成功的用户对象。

| 字段名 | 类型 | 描述 |
| :--- | :--- | :--- |
| id | integer | 记录ID |
| identityCode | string | 浏览器指纹 |
| userName | string | 用户名 |
| score | integer | 游戏分数 |
| comment | string | 用户留言 |
| createTime | string | 创建时间 |
| updateTime | string | 更新时间 |

---

### 2. 更新用户分数
根据ID更新用户的分数。

- **URL**: `/update`
- **Method**: `POST`
- **Content-Type**: `application/x-www-form-urlencoded`

#### 请求参数 (Query/Form)
| 字段名 | 类型 | 必填 | 描述 |
| :--- | :--- | :--- | :--- |
| id | integer | 是 | 用户记录ID |
| score | integer | 是 | 新的分数 |

**示例请求:**
`POST /user-score/update?id=1&score=200`

#### 响应参数
- **成功**: `code`: 200, `message`: "Success", `data`: "Update Success"
- **失败**: `code`: 500, `message`: "Update Failed", `data`: null

---

### 3. 根据浏览器指纹查询
获取指定浏览器指纹的用户信息及分数。

- **URL**: `/get`
- **Method**: `GET`

#### 请求参数 (Query)
| 字段名 | 类型 | 必填 | 描述 |
| :--- | :--- | :--- | :--- |
| identityCode | string | 是 | 浏览器指纹 |

**示例请求:**
`GET /user-score/get?identityCode=browser-fingerprint-123`

#### 响应参数
`data` 字段为对应的用户对象，若不存在则为 null。

| 字段名 | 类型 | 描述 |
| :--- | :--- | :--- |
| id | integer | 记录ID |
| identityCode | string | 浏览器指纹 |
| userName | string | 用户名 |
| score | integer | 游戏分数 |
| comment | string | 用户留言 |
| createTime | string | 创建时间 |
| updateTime | string | 更新时间 |

---

### 4. 查询用户名是否重复
检查用户名是否已被使用。

- **URL**: `/check-name`
- **Method**: `GET`

#### 请求参数 (Query)
| 字段名 | 类型 | 必填 | 描述 |
| :--- | :--- | :--- | :--- |
| userName | string | 是 | 待检查的用户名 |

**示例请求:**
`GET /user-score/check-name?userName=player1`

#### 响应参数
`data` 字段为布尔值。
- **值**: `true` (已存在/重复) 或 `false` (可用/不重复)

---

### 5. 获取分数前10名用户
获取游戏中分数最高的前10名用户列表。

- **URL**: `/top10`
- **Method**: `GET`

#### 请求参数
无

**示例请求:**
`GET /user-score/top10`

#### 响应参数
`data` 字段为用户对象列表 (List<UserScore>)，按分数降序排列。

| 字段名 | 类型 | 描述 |
| :--- | :--- | :--- |
| id | integer | 记录ID |
| identityCode | string | 浏览器指纹 |
| userName | string | 用户名 |
| score | integer | 游戏分数 |
| comment | string | 用户留言 |
| createTime | string | 创建时间 |
| updateTime | string | 更新时间 |
