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

## 接口签名策略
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
