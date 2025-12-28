import FingerprintJS from '@fingerprintjs/fingerprintjs'
import md5 from 'blueimp-md5'
import { API_CONFIG } from '../game/config/gameConfig'

const API_BASE_URL = API_CONFIG.BASE_URL
const API_SECRET = API_CONFIG.SECRET

let visitorId = null
let currentSprintUser = null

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

export async function initSprintUser() {
    try {
        const fp = await fpPromise
        const result = await fp.get()
        visitorId = result.visitorId

        const data = await apiRequest(`/user-40line-score/get?identityCode=${visitorId}`)
        if (data && data.id) {
            currentSprintUser = data
            console.log("当前40行竞速用户:", currentSprintUser)
        }
        return currentSprintUser
    } catch (error) {
        console.error("初始化40行竞速用户失败:", error)
        return null
    }
}

export async function checkSprintUsername(name) {
    const data = await apiRequest(`/user-40line-score/check-name?userName=${encodeURIComponent(name)}`)
    return data === true
}

export async function createSprintUser(name, msg, timeMillis) {
    if (!visitorId) await initSprintUser()

    const data = await apiRequest('/user-40line-score/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            identityCode: visitorId,
            userName: name,
            timeMillis: Math.round(timeMillis),
            comment: msg
        })
    })

    if (data) {
        currentSprintUser = data
        return true
    }
    return false
}

export async function updateSprintUser(timeMillis) {
    if (!currentSprintUser || !currentSprintUser.id) return false

    const params = new URLSearchParams()
    params.append('id', currentSprintUser.id)
    params.append('timeMillis', Math.round(timeMillis))

    const data = await apiRequest('/user-40line-score/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params
    })

    return data !== null
}

export async function getSprintLeaderboard() {
    const data = await apiRequest('/user-40line-score/top10')
    return data || []
}

export function getCurrentSprintUser() {
    return currentSprintUser
}
