<template>
  <div class="box controls-box">
    <h3>操作说明</h3>
    <div class="controls-list" v-if="inputType === 'keyboard'">
      <p><kbd>←</kbd> <kbd>→</kbd> 移动</p>
      <p><kbd>↑</kbd> / <kbd>X</kbd> 顺时针旋转</p>
      <p><kbd>Z</kbd> 逆时针旋转</p>
      <p><kbd>A</kbd> 180度旋转</p>
      <p><kbd>↓</kbd> 加速下落</p>
      <p><kbd>Space</kbd> 直接落底</p>
      <p><kbd>C</kbd> / <kbd>Shift</kbd> 暂存</p>
      <p><kbd>L</kbd> 锁定方块主题</p>
      <p><kbd>T</kbd> 切换方块主题</p>
      <p><kbd>U</kbd> AI托管</p>
      <p><kbd>P</kbd> / <kbd>Enter</kbd> 暂停</p>
    </div>
    <div class="controls-list" v-else>
      <p>十字键 / 摇杆 移动</p>
      <p>B / RB / ↑ 顺时针旋转</p>
      <p>X / LB 逆时针旋转</p>
      <p>↓ 加速下落</p>
      <p>A / RT 直接落底</p>
      <p>Y / LT 暂存</p>
      <p>Select (长按) 锁定方块主题</p>
      <p>Select (短按) 切换方块主题</p>
      <p>Start 暂停/开始</p>
    </div>
  </div>
</template>

<script setup>
defineProps({
  inputType: String
})
</script>

<style scoped>
.controls-list p {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
</style>
