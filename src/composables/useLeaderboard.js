import { ref } from 'vue'
import { initUser, checkUsername, createUser, updateUser, getLeaderboard, getCurrentUser } from '../api/userScore'
import { SCORE_MILESTONES } from '../game/config/gameConfig'

export function useLeaderboard() {
  const leaderboard = ref([])
  const showLeaderboard = ref(false)

  // 模态框状态
  const showModal = ref(false)
  const modalTitle = ref('游戏结束')
  const finalScore = ref(0)
  const finalLines = ref(0)
  const finalTimer = ref(0)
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

  function toggleLeaderboard() {
    showLeaderboard.value = !showLeaderboard.value
  }

  function getRankByScore(score) {
    for (let i = SCORE_MILESTONES.length - 1; i >= 0; i--) {
      if (score >= SCORE_MILESTONES[i].score) {
        return SCORE_MILESTONES[i].text
      }
    }
    return '新手上路'
  }

  async function handleGameOver(final, mode = 'CLASSIC') {
    const scoreVal = typeof final === 'object' ? final.score : final
    const linesVal = typeof final === 'object' ? final.lines : 0
    const timerVal = typeof final === 'object' ? final.timer : 0
    const winVal = typeof final === 'object' ? final.isWin : false

    finalScore.value = scoreVal
    finalLines.value = linesVal
    finalTimer.value = timerVal
    isWin.value = winVal

    showModal.value = true
    showForm.value = false
    showSubmitBtn.value = false
    showRestartBtn.value = false

    // 40行竞速模式逻辑
    if (mode === 'SPRINT') {
      if (winVal) {
        modalTitle.value = '挑战成功！'
      } else {
        modalTitle.value = '挑战失败'
      }
      showRestartBtn.value = true
      return // 竞速模式不参与经典模式排行榜
    }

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

    const isDup = await checkUsername(playerName.value)
    if (isDup) {
      alert('名字已被占用')
      isSubmitting.value = false
      submitBtnText.value = '保存记录'
      return
    }

    submitBtnText.value = '保存中...'
    const success = await createUser(playerName.value, playerMsg.value || '无言以对', finalScore.value)
    
    if (success) {
      modalTitle.value = '注册成功'
      showForm.value = false
      showSubmitBtn.value = false
      showRestartBtn.value = true
      refreshLeaderboard()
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
    leaderboard, showLeaderboard, refreshLeaderboard, toggleLeaderboard, getRankByScore,
    showModal, modalTitle, finalScore, finalLines, finalTimer, isWin, showForm, showSubmitBtn, showRestartBtn,
    playerName, playerMsg, isSubmitting, submitBtnText,
    handleGameOver, handleSubmit, handleCancelSave
  }
}
