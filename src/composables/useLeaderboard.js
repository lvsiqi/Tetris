import { ref } from 'vue'
import { initUser, checkUsername, createUser, updateUser, getLeaderboard, getCurrentUser } from '../api/userScore'
import { initSprintUser, checkSprintUsername, createSprintUser, updateSprintUser, getSprintLeaderboard, getCurrentSprintUser } from '../api/user40LineScore'
import { SCORE_MILESTONES } from '../game/config/gameConfig'

export function useLeaderboard() {
  const leaderboard = ref([])
  const sprintLeaderboard = ref([])
  const showLeaderboard = ref(false)
  const leaderboardTab = ref('classic') // 'classic' | 'sprint'

  // 模态框状态
  const showModal = ref(false)
  const modalTitle = ref('游戏结束')
  const finalScore = ref(0)
  const finalLines = ref(0)
  const finalTimer = ref(0)
  const finalStats = ref(null)
  const isWin = ref(false)
  const showForm = ref(false)
  const showSubmitBtn = ref(false)
  const showRestartBtn = ref(false)
  const playerName = ref('')
  const playerMsg = ref('')
  const isSubmitting = ref(false)
  const submitBtnText = ref('保存记录')

  async function refreshLeaderboard() {
    leaderboard.value = await getLeaderboard()
  }

  async function refreshSprintLeaderboard() {
    sprintLeaderboard.value = await getSprintLeaderboard()
  }

  function toggleLeaderboard() {
    showLeaderboard.value = !showLeaderboard.value
  }

  function setLeaderboardTab(tab) {
    leaderboardTab.value = tab
    if (tab === 'classic') {
      refreshLeaderboard()
    } else {
      refreshSprintLeaderboard()
    }
  }

  function getRankByScore(score) {
    for (let i = SCORE_MILESTONES.length - 1; i >= 0; i--) {
      if (score >= SCORE_MILESTONES[i].score) {
        return SCORE_MILESTONES[i].text
      }
    }
    return '新手上路'
  }

  // 当前模式 (用于判断表单提交走哪个API)
  const currentMode = ref('CLASSIC')

  async function handleGameOver(final, mode = 'CLASSIC') {
    const scoreVal = typeof final === 'object' ? final.score : final
    const linesVal = typeof final === 'object' ? final.lines : 0
    const timerVal = typeof final === 'object' ? final.timer : 0
    const winVal = typeof final === 'object' ? final.isWin : false

    finalScore.value = scoreVal
    finalLines.value = linesVal
    finalTimer.value = timerVal
    finalStats.value = typeof final === 'object' && final.stats ? final.stats : null
    isWin.value = winVal
    currentMode.value = mode

    showModal.value = true
    showForm.value = false
    showSubmitBtn.value = false
    showRestartBtn.value = false

    // 40行竞速模式逻辑
    if (mode === 'SPRINT') {
      if (winVal) {
        modalTitle.value = '挑战成功！'
        // 挑战成功，处理排行榜逻辑
        const sprintUser = getCurrentSprintUser()
        if (sprintUser) {
          // 已有用户，比较时间（时间越短越好）
          if (timerVal < sprintUser.timeMillis) {
            modalTitle.value = '正在更新记录...'
            const success = await updateSprintUser(timerVal)
            if (success) {
              modalTitle.value = '新纪录已保存！'
              sprintUser.timeMillis = timerVal
              refreshSprintLeaderboard()
            } else {
              modalTitle.value = '记录更新失败'
            }
          } else {
            modalTitle.value = '挑战成功！'
          }
          showRestartBtn.value = true
        } else {
          // 新用户，显示表单
          modalTitle.value = '创造新纪录！'
          showForm.value = true
          showSubmitBtn.value = true
          playerName.value = ''
          playerMsg.value = ''
        }
      } else {
        modalTitle.value = '挑战失败'
        showRestartBtn.value = true
      }
      return
    }

    // 经典模式逻辑
    modalTitle.value = winVal ? '挑战成功！' : '计算中...'

    const user = getCurrentUser()
    
    if (user) {
      if (scoreVal > user.score) {
        modalTitle.value = '正在更新分数...'
        const success = await updateUser(scoreVal)
        if (success) {
          modalTitle.value = winVal ? '挑战成功！' : '新纪录已保存！'
          user.score = scoreVal
          refreshLeaderboard()
        } else {
          modalTitle.value = '分数更新失败'
        }
      } else {
        modalTitle.value = winVal ? '挑战成功！' : '游戏结束'
      }
      showRestartBtn.value = true
    } else {
      if (scoreVal > 0) {
        modalTitle.value = winVal ? '挑战成功！' : '创造新纪录！'
        showForm.value = true
        showSubmitBtn.value = true
        playerName.value = ''
        playerMsg.value = ''
      } else {
        modalTitle.value = winVal ? '挑战成功！' : '游戏结束'
        showRestartBtn.value = true
      }
    }
  }

  async function handleSubmit(onSuccess) {
    if (!playerName.value.trim()) {
      alert('请输入名字')
      return
    }

    const getByteLen = (val) => {
      let len = 0
      for (let i = 0; i < val.length; i++) {
        if (val.charCodeAt(i) > 127 || val.charCodeAt(i) === 94) {
          len += 2
        } else {
          len++
        }
      }
      return len
    }

    if (getByteLen(playerName.value) > 20) {
      alert('名字不能超过10个汉字或20个字符')
      return
    }

    isSubmitting.value = true
    submitBtnText.value = '检查中...'

    // 根据模式选择不同的API
    const isSprint = currentMode.value === 'SPRINT'
    const checkFn = isSprint ? checkSprintUsername : checkUsername

    const isDup = await checkFn(playerName.value)
    if (isDup) {
      alert('名字已被占用')
      isSubmitting.value = false
      submitBtnText.value = '保存记录'
      return
    }

    submitBtnText.value = '保存中...'

    let success
    if (isSprint) {
      success = await createSprintUser(playerName.value, playerMsg.value || '无言以对', finalTimer.value)
    } else {
      success = await createUser(playerName.value, playerMsg.value || '无言以对', finalScore.value)
    }

    if (success) {
      modalTitle.value = '注册成功'
      showForm.value = false
      showSubmitBtn.value = false
      showRestartBtn.value = true
      if (isSprint) {
        refreshSprintLeaderboard()
      } else {
        refreshLeaderboard()
      }
      if (onSuccess) onSuccess()
    } else {
      alert('保存失败')
    }
    
    isSubmitting.value = false
    submitBtnText.value = '保存记录'
  }

  function handleCancelSave(onRestart) {
    if (showForm.value) {
      showForm.value = false
      showSubmitBtn.value = false
      showRestartBtn.value = true
      modalTitle.value = '游戏结束'
    } else {
      showModal.value = false
      if (onRestart) onRestart()
    }
  }

  return {
    leaderboard, sprintLeaderboard, showLeaderboard, leaderboardTab,
    refreshLeaderboard, refreshSprintLeaderboard, toggleLeaderboard, setLeaderboardTab, getRankByScore,
    showModal, modalTitle, finalScore, finalLines, finalTimer, finalStats, isWin, showForm, showSubmitBtn, showRestartBtn,
    playerName, playerMsg, isSubmitting, submitBtnText, currentMode,
    handleGameOver, handleSubmit, handleCancelSave
  }
}
