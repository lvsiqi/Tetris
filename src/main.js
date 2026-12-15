import { createApp } from 'vue'
import './styles/index.css'
import App from './App.vue'

// 解决移动端浏览器地址栏/工具栏引起的视口高度变化
const setAppHeight = () => {
  const doc = document.documentElement
  const viewport = window.visualViewport
  const height = viewport ? viewport.height : window.innerHeight
  doc.style.setProperty('--app-height', `${Math.round(height)}px`)
}
window.addEventListener('resize', setAppHeight)
window.addEventListener('orientationchange', setAppHeight)
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', setAppHeight)
  window.visualViewport.addEventListener('scroll', setAppHeight)
}
setAppHeight()

createApp(App).mount('#app')
