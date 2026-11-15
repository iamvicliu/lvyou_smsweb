<template>
  <div class="keepalive-view">
    <AppHeader :loading="loading" :scanning="false" :is-dark="isDark" @refresh="load" @scan="router.push('/dashboard')" @logout="logout" @toggle-theme="toggleTheme" />
    <section class="records-panel keepalive-panel">
      <div class="panel-head"><span class="panel-title">号码保号</span><button class="toolbar-btn" @click="load">刷新</button></div>
      <p class="intro">按卡槽分别设置。开启后若已到期，下一次检查时可能自动发送短信并产生费用；发送成功不代表运营商一定认定为有效使用。</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p v-if="loading && !items.length">正在加载保号设置…</p>
      <div class="cards">
        <article v-for="item in items" :key="itemKey(item)" class="card">
          <div class="card-head"><strong>{{ item.device }} · 卡{{ item.slot }}</strong><span>{{ item.config.enabled ? '已开启' : '未开启' }}</span></div>
          <p class="card-number">{{ item.number || '未填写卡号' }}</p>
          <p class="due">最近有效使用：{{ item.last_use || '未设置' }}　·　下次保号：{{ item.due || '未设置' }}</p>
          <p v-if="item.attempt" class="attempt">{{ item.attempt.note }}</p>
          <p v-if="item.blocked" class="error">{{ item.blocked }}</p>
          <div class="fields">
            <label>最近有效使用日期<input v-model="item.form.last_use" type="date" /></label>
            <label>周期（月）<input v-model.number="item.form.months" type="number" min="0" max="24" /></label>
            <label>周期（天）<input v-model.number="item.form.days" type="number" min="0" max="365" /></label>
            <label class="recipient">收件人号码<input v-model.trim="item.form.recipient" placeholder="填写号码或从通讯录选择" /></label>
            <label class="recipient">从通讯录选择<select v-model="item.form.recipient"><option value="">选择联系人号码</option><option v-for="entry in contacts.entries" :key="`${entry.id}-${entry.phone}`" :value="entry.phone">{{ entry.name }} · {{ entry.phone }}</option></select></label>
          </div>
          <div class="actions"><label><input v-model="item.form.enabled" type="checkbox" /> 开启自动保号</label><button class="toolbar-btn" :disabled="saving === itemKey(item)" @click="save(item)">{{ saving === itemKey(item) ? '保存中…' : '保存设置' }}</button></div>
          <p class="hint">启用时会绑定当前 SIM 卡；换卡后需重新确认设置。发送内容：Keep active</p>
        </article>
      </div>
    </section>
  </div>
</template>
<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '../components/AppHeader.vue'
import { fetchKeepalive, saveKeepalive } from '../api/endpoints'
import { useContactsStore } from '../stores/contacts'
import { useAuthStore } from '../stores'
import { useTheme } from '../composables/useTheme'
const router = useRouter(), contacts = useContactsStore(), auth = useAuthStore()
const { isDark, toggleTheme } = useTheme()
const items = ref([]), loading = ref(false), saving = ref(''), error = ref('')
const itemKey = item => `${item.device_id}-${item.slot}`
async function load() {
  loading.value = true; error.value = ''
  try {
    const [res] = await Promise.all([fetchKeepalive(), contacts.ensureLoaded()])
    items.value = (res.data.items || []).map(item => ({ ...item, form: { enabled: false, last_use: '', months: 5, days: 15, recipient: '', ...item.config } }))
  } catch (e) { error.value = e.response?.data?.detail || '读取保号设置失败' }
  finally { loading.value = false }
}
async function save(item) {
  saving.value = itemKey(item); error.value = ''
  try { await saveKeepalive(item.device_id, item.slot, { ...item.form, last_use: item.form.last_use || null }); await load() }
  catch (e) { error.value = e.response?.data?.detail || '保存失败，请检查设置' }
  finally { saving.value = '' }
}
async function logout() { await auth.logout(); router.push('/login') }
onMounted(load)
</script>
<style scoped>
.keepalive-view { padding: 24px; max-width: 1440px; margin: 0 auto; }
.keepalive-panel { margin-top: 24px; padding: 20px; }
.intro,.hint,.card-number { color: var(--text-muted); line-height: 1.6; }
.cards { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,420px),1fr)); gap: 16px; }
.card { border: 1px solid var(--border); border-radius: 12px; padding: 18px; min-width: 0; }
.card-head,.actions { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.card-head span,.hint { font-size: 13px; }
.due,.attempt { line-height: 1.6; }
.fields { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 12px; }
.fields label { display: grid; gap: 6px; font-size: 13px; min-width: 0; }
.fields input,.fields select { width: 100%; min-width: 0; padding: 8px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); color: var(--text); }
.recipient { grid-column: span 3; }
.actions { margin-top: 16px; }
.error { color: var(--danger, #dc2626); }
@media (max-width: 520px) { .keepalive-view { padding: 14px; } .fields { grid-template-columns: 1fr 1fr; } .fields label:first-child,.recipient { grid-column: span 2; } }
</style>
