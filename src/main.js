import { createApp } from 'vue'
import './styles/index.css'
import App from './App.vue'

// 解决移动端 100vh 包含地址栏的问题
const setAppHeight = () => {
  const doc = document.documentElement
  doc.style.setProperty('--app-height', `${window.innerHeight}px`)
}
window.addEventListener('resize', setAppHeight)
setAppHeight()

createApp(App).mount('#app')
