/**
 * 网络请求适配层
 * 将 fetch API 适配为 wx.request
 */

const API_BASE_URL = 'http://39.106.156.91:9000'
const API_SECRET = 'xmppbj'

// 用户唯一标识（通过 wx.login 获取）
let _openId = null

/**
 * 生成随机字符串
 */
function generateNonce(length = 16) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    let result = ''
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return result
}

/**
 * 简单的 MD5 实现（用于签名）
 * 注意：生产环境建议使用更安全的签名方式
 */
function md5(string) {
    // 微信小游戏环境下需要自己实现或引入 MD5 库
    // 这里提供一个简化版本，实际使用时需要引入完整的 MD5 实现
    // 可以使用 npm 包如 'blueimp-md5' 或内联实现

    // 临时方案：使用微信的 crypto API（如果可用）
    // 或者直接引入 MD5 库

    // 以下是一个简化的哈希函数，仅用于演示
    // 生产环境请替换为真正的 MD5 实现
    let hash = 0
    for (let i = 0; i < string.length; i++) {
        const char = string.charCodeAt(i)
        hash = ((hash << 5) - hash) + char
        hash = hash & hash
    }
    return Math.abs(hash).toString(16).padStart(32, '0').toUpperCase()
}

/**
 * 生成认证头
 */
function getAuthHeaders() {
    const timestamp = Date.now().toString()
    const nonce = generateNonce()
    const rawString = `nonce=${nonce}&timestamp=${timestamp}&secret=${API_SECRET}`
    const sign = md5(rawString)

    return {
        'Content-Type': 'application/json',
        'X-Timestamp': timestamp,
        'X-Nonce': nonce,
        'X-Sign': sign
    }
}

/**
 * 封装 wx.request 为 Promise
 */
function wxRequest(url, options = {}) {
    return new Promise((resolve, reject) => {
        wx.request({
            url: url,
            method: options.method || 'GET',
            data: options.body ? JSON.parse(options.body) : undefined,
            header: {
                ...getAuthHeaders(),
                ...(options.headers || {})
            },
            success: (res) => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve(res.data)
                } else {
                    reject(new Error(`HTTP ${res.statusCode}`))
                }
            },
            fail: (err) => {
                reject(err)
            }
        })
    })
}

/**
 * API 请求封装
 */
async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`

    try {
        const result = await wxRequest(url, options)

        if (result.code === 200) {
            return result.data
        } else {
            console.error(`API Error [${endpoint}]:`, result.message)
            return null
        }
    } catch (error) {
        console.error(`Network Error [${endpoint}]:`, error)
        return null
    }
}

/**
 * 获取用户 OpenID
 * 用于替代浏览器指纹识别
 */
export async function getOpenId() {
    if (_openId) return _openId

    return new Promise((resolve, reject) => {
        wx.login({
            success: async (res) => {
                if (res.code) {
                    // 注意：实际项目中需要将 code 发送到后端换取 openid
                    // 这里暂时使用 code 作为临时标识
                    // 生产环境需要后端配合实现
                    _openId = res.code
                    resolve(_openId)
                } else {
                    reject(new Error('wx.login failed'))
                }
            },
            fail: reject
        })
    })
}

/**
 * 获取用户信息
 */
export async function getUserInfo() {
    const visitorId = await getOpenId()
    return apiRequest(`/user-score/get?identityCode=${visitorId}`)
}

/**
 * 检查用户名是否可用
 */
export async function checkUserName(name) {
    const data = await apiRequest(`/user-score/check-name?userName=${encodeURIComponent(name)}`)
    return data !== null
}

/**
 * 创建新用户
 */
export async function createUser(userName) {
    const visitorId = await getOpenId()
    return apiRequest('/user-score/add', {
        method: 'POST',
        body: JSON.stringify({
            identityCode: visitorId,
            userName: userName
        })
    })
}

/**
 * 更新用户分数
 */
export async function updateScore(visitorId, score) {
    return apiRequest('/user-score/update', {
        method: 'POST',
        body: JSON.stringify({
            identityCode: visitorId,
            score: score
        })
    })
}

/**
 * 获取排行榜
 */
export async function getLeaderboard() {
    return apiRequest('/user-score/top10')
}
