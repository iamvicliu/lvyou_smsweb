<template>
  <select class="custom-select" :value="value" :aria-label="placeholder" @change="$emit('update:value', $event.target.value)">
    <option value="">{{ placeholder }}</option>
    <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
  </select>
</template>
<script setup>
defineProps({
  options: { type: Array, default: () => [] },
  value: { type: String, default: '' },
  placeholder: { type: String, default: '请选择' }
})
defineEmits(['update:value'])
</script>
<style scoped>
.custom-select { width:100%; min-width:0; padding:12px 38px 12px 14px; background-color:var(--bg-input); border:1px solid var(--border); border-radius:var(--radius-md); color:var(--text-primary); font-size:14px; cursor:pointer; }
.custom-select:focus { border-color:var(--primary); outline:2px solid var(--primary-glow); outline-offset:1px; }
</style>
