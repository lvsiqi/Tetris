import { ref, onMounted, onUnmounted } from 'vue'
import { TetrisEngine } from '../game/TetrisEngine'
import { InputManager } from '../game/InputManager'
import { initUser, checkUsername, createUser, updateUser, getLeaderboard, getCurrentUser } from '../api/userScore'

export function useGameLogic(gameCanvas, nextCanvas, holdCanvas) {
  // --- 分数鼓励配置 ---
  const SCORE_MILESTONES = [
    { score: 100, text: '初出茅庐' },
    { score: 300, text: '菜鸟上路' },
    { score: 600, text: '牛刀小试' },
    { score: 1000, text: '得心应手' },
    { score: 1500, text: '渐入佳境' },
    { score: 2000, text: '新锐之秀' },
    { score: 3000, text: '驾轻就熟' },
    { score: 4000, text: '炉火纯青' },
    { score: 5000, text: '小有名气' },
    { score: 7000, text: '一方豪杰' },
    { score: 10000, text: '登堂入室' },
    { score: 15000, text: '独当一面' },
    { score: 20000, text: '名动一方' },
    { score: 30000, text: '威震八方' },
    { score: 40000, text: '名动天下' },
    { score: 50000, text: '一代宗师' },
    { score: 60000, text: '登封造极' },
    { score: 70000, text: '震古烁今' },
    { score: 80000, text: '绝世高手' },
    { score: 90000, text: '独孤求败' },
    { score: 100000, text: '不朽传奇' }
  ]

  let engine = null

  // 游戏状态
  const score = ref(0)
  const lines = ref(0)
  const level = ref(1)
  const combo = ref(0)
  const isPaused = ref(false)
  const startBtnText = ref('开始游戏')

  // 鼓励系统状态
  const encouragementText = ref('')
  const showEncouragement = ref(false)
  const encouragementLevel = ref(1) // 1: 普通, 2: 进阶, 3: 高级, 4: 史诗, 5: 传说
  const triggeredMilestones = new Set()
  let encouragementTimeout = null
  let comboTimeout = null

  // 排行榜
  const leaderboard = ref([])
  const showLeaderboard = ref(false)

  // 模态框状态
  const showModal = ref(false)
  const modalTitle = ref('游戏结束')
  const finalScore = ref(0)
  const showForm = ref(false)
  const showSubmitBtn = ref(false)
  const showRestartBtn = ref(false)
  const playerName = ref('')
  const playerMsg = ref('')
  const isSubmitting = ref(false)
  const submitBtnText = ref('保存记录')

  let inputManager = null

  // 初始化
  onMounted(() => {
    initUser()
    refreshLeaderboard()

    engine = new TetrisEngine(gameCanvas.value, nextCanvas.value, holdCanvas.value, {
      onScore: (stats) => {
        score.value = stats.score
        lines.value = stats.lines
        level.value = stats.level
        
        checkMilestones(score.value)

        // 处理特殊事件显示的文字
        if (stats.event) {
          let text = ''
          let evtLevel = 2

          if (stats.event.includes('b2b')) {
            text += 'B2B '
            evtLevel = 4
          }
          
          if (stats.event.includes('tetris')) {
            text += 'TETRIS!'
            evtLevel = Math.max(evtLevel, 3)
          }
          else if (stats.event.includes('perfect')) {
            text += 'PERFECT CLEAR!'
            evtLevel = 5
          }
          else if (stats.event.includes('t-spin-mini')) {
            text += 'T-SPIN MINI!'
            evtLevel = Math.max(evtLevel, 2)
          }
          else if (stats.event.includes('t-spin')) {
            text += 'T-SPIN!'
            evtLevel = Math.max(evtLevel, 3)
          }
          else if (stats.event.includes('-spin')) {
             const spinName = stats.event.split(' ').find(s => s.endsWith('-spin'))
             if (spinName) {
               text += spinName.toUpperCase() + '!'
               evtLevel = Math.max(evtLevel, 3)
             }
          }
          
          if (text) showEncouragementText(text, evtLevel)
        }

        if (stats.combo !== undefined) {
          combo.value = stats.combo
          
          // 清除之前的定时器
          if (comboTimeout) {
            clearTimeout(comboTimeout)
            comboTimeout = null
          }

          // 如果有连击，设置定时器自动消失
          if (stats.combo > 0) {
            comboTimeout = setTimeout(() => {
              combo.value = 0
            }, 2000) // 2秒后自动消失
          }
        }
      },
      onGameOver: (final) => {
        finalScore.value = final
        handleGameOver(final)
      }
    })

    inputManager = new InputManager(engine, {
      onPause: () => {
        if (engine.isGameOver) return
        isPaused.value = engine.pause()
        startBtnText.value = isPaused.value ? '继续游戏' : '暂停游戏'
      }
    })
    inputManager.attach()
  })

  onUnmounted(() => {
    if (inputManager) inputManager.detach()
  })

  async function refreshLeaderboard() {
    leaderboard.value = await getLeaderboard()
  }

  function toggleLeaderboard() {
    showLeaderboard.value = !showLeaderboard.value
  }

  function handleStartBtn() {
    if (engine.isGameOver) {
      startGame()
    } else if (!engine.animationId && !engine.isPaused) {
      startGame()
    } else {
      isPaused.value = engine.pause()
      startBtnText.value = isPaused.value ? '继续游戏' : '暂停游戏'
      document.activeElement.blur()
    }
  }

  function startGame() {
    if (engine.sound) engine.sound.init()
    engine.start()
    startBtnText.value = '暂停游戏'
    triggeredMilestones.clear()
    showEncouragement.value = false
    document.activeElement.blur()
  }

  function checkMilestones(currentScore) {
    for (let i = 0; i < SCORE_MILESTONES.length; i++) {
      const milestone = SCORE_MILESTONES[i]
      if (currentScore >= milestone.score && !triggeredMilestones.has(milestone.score)) {
        // 根据里程碑等级设置特效强度
        let level = 1
        if (i >= 16) level = 5      // 60000+
        else if (i >= 12) level = 4 // 20000+
        else if (i >= 8) level = 3  // 5000+
        else if (i >= 4) level = 2  // 1500+
        
        showEncouragementText(milestone.text, level)
        triggeredMilestones.add(milestone.score)
        // 播放里程碑音效
        if (engine && engine.sound) engine.sound.milestone()
        // 触发全屏彩带
        if (engine && engine.particleSystem) engine.particleSystem.createConfetti()
      }
    }
  }

  function showEncouragementText(text, level = 1) {
    encouragementText.value = text
    encouragementLevel.value = level
    showEncouragement.value = true
    
    if (encouragementTimeout) clearTimeout(encouragementTimeout)
    
    encouragementTimeout = setTimeout(() => {
      showEncouragement.value = false
    }, 3000)
  }

  function getRankByScore(score) {
    for (let i = SCORE_MILESTONES.length - 1; i >= 0; i--) {
      if (score >= SCORE_MILESTONES[i].score) {
        return SCORE_MILESTONES[i].text
      }
    }
    return '新手上路'
  }

  async function handleGameOver(scoreVal) {
    showModal.value = true
    showForm.value = false
    showSubmitBtn.value = false
    showRestartBtn.value = false
    modalTitle.value = '计算中...'

    const user = getCurrentUser()
    
    if (user) {
      if (scoreVal > user.score) {
        modalTitle.value = '正在更新分数...'
        const success = await updateUser(scoreVal)
        if (success) {
          modalTitle.value = '新纪录已保存！'
          user.score = scoreVal
          refreshLeaderboard()
        } else {
          modalTitle.value = '分数更新失败'
        }
      } else {
        modalTitle.value = '游戏结束'
      }
      showRestartBtn.value = true
    } else {
      if (scoreVal > 0) {
        modalTitle.value = '创造新纪录！'
        showForm.value = true
        showSubmitBtn.value = true
        playerName.value = ''
        playerMsg.value = ''
      } else {
        modalTitle.value = '游戏结束'
        showRestartBtn.value = true
      }
    }
  }

  async function handleSubmit() {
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
    } else {
      alert('保存失败')
    }
    
    isSubmitting.value = false
    submitBtnText.value = '保存记录'
  }

  function handleRestart() {
    showModal.value = false
    startGame()
  }

  function handleCancelSave() {
    if (showForm.value) {
      showForm.value = false
      showSubmitBtn.value = false
      showRestartBtn.value = true
      modalTitle.value = '游戏结束'
    } else {
      showModal.value = false
      startBtnText.value = '重新开始'
    }
  }

  function startMobileAction(action) {
    if (inputManager) inputManager.startMobileAction(action)
  }

  function stopMobileAction() {
    if (inputManager) inputManager.stopMobileAction()
  }

  return {
    score, lines, level, combo, isPaused, startBtnText,
    leaderboard, showLeaderboard, toggleLeaderboard,
    showModal, modalTitle, finalScore, showForm, showSubmitBtn, showRestartBtn,
    playerName, playerMsg, isSubmitting, submitBtnText,
    encouragementText, showEncouragement, encouragementLevel,
    handleStartBtn, handleRestart, handleCancelSave, handleSubmit,
    startMobileAction, stopMobileAction,
    getRankByScore
  }
}
