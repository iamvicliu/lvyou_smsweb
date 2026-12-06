<template>
  <div v-if="pages > 1 || total > pageSize" :class="['pagination', { flush }]">
    <span class="pagination-info">共 {{ total }} 条 · 第 {{ page }} / {{ pages || 1 }} 页</span>
    <div class="pagination-controls">
      <button
        class="pg-btn"
        :disabled="page <= 1"
        @click="emit('change', 1)"
      >首页</button>
      <button
        class="pg-btn"
        :disabled="page <= 1"
        @click="emit('change', page - 1)"
      >上一页</button>
      <span class="pg-current">{{ page }}</span>
      <button
        class="pg-btn"
        :disabled="page >= pages"
        @click="emit('change', page + 1)"
      >下一页</button>
      <button
        class="pg-btn"
        :disabled="page >= pages"
        @click="emit('change', pages)"
      >末页</button>
    </div>
  </div>
</template>

<script setup>
// FIX(P2#7): minimal pagination control. Stays simple on purpose -- we
// don't render every page number because the dashboard rarely sees more
// than a few pages, and the home/end + prev/next combo is enough for the
// 99% case. If page-jump becomes necessary we'll add an input here.
defineProps({
  page: { type: Number, required: true },
  pages: { type: Number, default: 0 },
  pageSize: { type: Number, default: 100 },
  total: { type: Number, default: 0 },
  // Flush drops the card chrome so the pager can sit inside a panel without
  // drawing a second box inside it.
  flush: { type: Boolean, default: false }
})
const emit = defineEmits(['change'])
</script>

<style scoped>
.pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  margin-top: 18px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-md, 10px);
  flex-wrap: wrap;
  gap: 12px;
}
.pagination-info { color: var(--text-muted); font-size: 12.5px; font-variant-numeric: tabular-nums; }
.pagination.flush {
  background: none;
  border: none;
  border-top: 1px solid var(--border);
  border-radius: 0;
  margin-top: 0;
  padding: 10px 2px 6px;
}
.pagination-controls { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.pg-btn {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  color: var(--text-primary);
  padding: 5px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 12.5px;
  font-weight: 500;
  transition: background-color var(--transition), border-color var(--transition), color var(--transition);
}
.pg-btn:hover:not(:disabled) { background: var(--bg-card-hover); border-color: var(--border-light); }
.pg-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.pg-current {
  background: var(--primary);
  color: var(--primary-fg);
  border-radius: var(--radius-sm);
  padding: 5px 12px;
  font-size: 12.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
</style>
