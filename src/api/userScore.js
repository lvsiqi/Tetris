import FingerprintJS from '@fingerprintjs/fingerprintjs'
import md5 from 'blueimp-md5'

// 如果后端支持跨域，可以直接写死后端地址，或者通过环境变量配置
// 生产环境请修改为真实的后端公网地址
const API_BASE_URL = 'http://39.106.156.91:9000' 
const API_SECRET = 'game-server-2024'

let visitorId = null
let currentUser = null

// 初始化 FingerprintJS
const fpPromise = FingerprintJS.load()

function getAuthHeaders() {
    const timestamp = Date.now()
    const nonce = Math.random().toString(36).substring(2)
    const rawString = `nonce=${nonce}&timestamp=${timestamp}&secret=${API_SECRET}`
    const sign = md5(rawString).toUpperCase()
    return {
        'X-Timestamp': timestamp.toString(),
        'X-Nonce': nonce,
        'X-Sign': sign
    }
}

async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`
    const headers = {
        ...getAuthHeaders(),
        ...(options.headers || {})
    }

    try {
        const response = await fetch(url, { ...options, headers })
        const result = await response.json()
        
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

export async function initUser() {
    try {
        const fp = await fpPromise
        const result = await fp.get()
        visitorId = result.visitorId
        console.log("Browser Fingerprint:", visitorId)
        
        const data = await apiRequest(`/user-score/get?identityCode=${visitorId}`)
        if (data && data.id) {
            currentUser = data
            console.log("当前用户:", currentUser)
        }
        return currentUser
    } catch (error) {
        console.error("初始化用户失败:", error)
        return null
    }
}

export async function checkUsername(name) {
    const data = await apiRequest(`/user-score/check-name?userName=${encodeURIComponent(name)}`)
    return data === true
}

export async function createUser(name, msg, score) {
    if (!visitorId) await initUser()
    
    const data = await apiRequest('/user-score/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            identityCode: visitorId,
            userName: name,
            score: score,
            comment: msg
        })
    })
    
    if (data) {
        currentUser = data
        return true
    }
    return false
}

export async function updateUser(score) {
    if (!currentUser || !currentUser.id) return false
    
    const params = new URLSearchParams()
    params.append('id', currentUser.id)
    params.append('score', score)

    const data = await apiRequest('/user-score/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params
    })
    
    return data !== null
}

export async function getLeaderboard() {
    const data = await apiRequest('/user-score/top10')
    return data || []
}

export function getCurrentUser() {
    return currentUser
}
