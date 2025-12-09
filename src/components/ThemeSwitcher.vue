<template>
  <div class="theme-switch-btn mobile-only" 
       @touchstart="handleThemeTouchStart"
       @touchmove="handleThemeTouchMove"
       @touchend="handleThemeTouchEnd"
       @click="$emit('change')">
    <div class="theme-roller">
      <div class="theme-item prev">{{ prevThemeName }}</div>
      <div class="theme-item current">{{ currentThemeName }}</div>
      <div class="theme-item next">{{ nextThemeName }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import { THEME_THRESHOLDS } from '../game/config/gameConfig'

const props = defineProps({
  currentThemeName: String,
  score: Number
})

const emit = defineEmits(['change', 'swipe'])

const prevThemeName = ref('')
const nextThemeName = ref('')
const touchStartY = ref(0)
const isSwiping = ref(false)

const updateThemeNames = () => {
  const unlockedThemes = [...THEME_THRESHOLDS]
    .sort((a, b) => a.score - b.score)
    .filter(t => props.score >= t.score)
    .map(t => t.theme)
  
  if (unlockedThemes.length === 0) {
    prevThemeName.value = ''
    nextThemeName.value = ''
    return
  }

  const currentIndex = unlockedThemes.indexOf(props.currentThemeName)
  if (currentIndex === -1) return

  if (unlockedThemes.length === 1) {
    prevThemeName.value = ''
    nextThemeName.value = ''
    return
  }

  const prevIndex = (currentIndex - 1 + unlockedThemes.length) % unlockedThemes.length
  const nextIndex = (currentIndex + 1) % unlockedThemes.length

  prevThemeName.value = unlockedThemes[prevIndex]
  nextThemeName.value = unlockedThemes[nextIndex]
}

watch(() => props.currentThemeName, updateThemeNames)
watch(() => props.score, updateThemeNames)

onMounted(() => {
  setTimeout(updateThemeNames, 100)
})

const handleThemeTouchStart = (e) => {
  touchStartY.value = e.touches[0].clientY
  isSwiping.value = false
}

const handleThemeTouchMove = (e) => {
  const deltaY = e.touches[0].clientY - touchStartY.value
  if (Math.abs(deltaY) > 10) {
    isSwiping.value = true
    e.preventDefault()
  }
}

const handleThemeTouchEnd = (e) => {
  if (!isSwiping.value) return

  const deltaY = e.changedTouches[0].clientY - touchStartY.value
  if (Math.abs(deltaY) > 30) {
    const direction = deltaY > 0 ? -1 : 1
    emit('swipe', direction)
  }
}
</script>
