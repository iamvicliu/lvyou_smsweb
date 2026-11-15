<template>
  <div class="stats-bar" aria-label="设备和短信概况">
    <div class="stat-group">
      <span class="group-label">设备状态</span>
      <span class="stat"><b class="ok">{{ online }}</b> 在线</span>
      <span class="stat"><b :class="{ bad: offline }">{{ offline }}</b> 离线</span>
    </div>
    <div class="stat-group">
      <span class="group-label">SIM 卡</span>
      <span class="stat">已登记 <b>{{ simCount }}</b></span>
      <span class="stat" title="拒绝、卡异常等状态；无卡不算异常">异常 <b :class="{ bad: simBad }">{{ simBad }}</b></span>
    </div>
    <div class="stat-group">
      <span class="group-label">今日短信</span>
      <span class="stat" title="今天（北京时间）收到的短信">收到 <b>{{ todayIn }}</b></span>
      <span class="stat" title="今天（北京时间）发出的短信">发出 <b>{{ todayOut }}</b></span>
    </div>
  </div>
</template>
<script setup>
defineProps({
  online: { type: Number, default: 0 }, offline: { type: Number, default: 0 },
  simCount: { type: Number, default: 0 }, simBad: { type: Number, default: 0 },
  todayIn: { type: Number, default: 0 }, todayOut: { type: Number, default: 0 }
})
</script>
<style scoped>
.stats-bar { display:flex; flex-wrap:wrap; align-items:center; gap:8px 0; background:var(--bg-card); border:1px solid var(--border); border-radius:var(--radius-md); padding:10px 16px; margin-bottom:14px; }
.stat-group { display:flex; flex-wrap:wrap; align-items:center; gap:12px; padding:0 20px; }
.stat-group:first-child { padding-left:0; }
.stat-group + .stat-group { border-left:1px solid var(--border); }
.group-label { color:var(--text-muted); font-size:12px; font-weight:600; }
.stat { color:var(--text-secondary); font-size:13px; white-space:nowrap; }
.stat b { color:var(--text-primary); font-size:15px; }
.stat b.ok { color:var(--success); }
.stat b.bad { color:var(--danger); }
@media (max-width:640px) { .stats-bar { gap:10px; } .stat-group { flex-basis:100%; padding:0; } .stat-group + .stat-group { border-left:0; } .group-label { width:54px; } }
</style>
