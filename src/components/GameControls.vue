<template>
  <div class="box controls-box">
    <h3>操作说明</h3>
    <div v-if="inputType === 'keyboard'">
      <p>← → : 移动</p>
      <p>↑ / X : 顺时针旋转</p>
      <p>Z : 逆时针旋转</p>
      <p>A : 180度旋转</p>
      <p>↓ : 加速下落</p>
      <p>空格 : 直接落底</p>
      <p>C / Shift : 暂存</p>
      <p>L : 锁定/解锁特效</p>
      <p>T : 切换主题</p>
      <p>P / Enter : 暂停/开始</p>
    </div>
    <div v-else>
      <p>十字键 / 摇杆 : 移动</p>
      <p>B / RB / ↑ : 顺时针旋转</p>
      <p>X / LB : 逆时针旋转</p>
      <p>↓ : 加速下落</p>
      <p>A / RT : 直接落底</p>
      <p>Y / LT : 暂存</p>
      <p>Select (长按) : 锁定特效</p>
      <p>Select (短按) : 切换主题</p>
      <p>Start : 暂停/开始</p>
    </div>
  </div>
</template>

<script setup>
defineProps({
  inputType: String
})
</script>
