<template>
  <div class="keepalive-view">
    <AppHeader :loading="loading" :scanning="false" :is-dark="isDark" @refresh="load" @scan="router.push('/dashboard')" @logout="logout" @toggle-theme="toggleTheme" />
    <section class="records-panel keepalive-panel">
      <div class="panel-head">
        <span class="panel-title">号码保号</span>
      </div>
      <p class="intro">为需要保号的卡设置周期和收件人。自动短信可能产生费用，请向运营商确认是否计入有效使用。</p>
      <div v-if="error" class="load-error" role="alert"><span>{{ error }}</span><button class="toolbar-btn" @click="load">重试</button></div>
      <div v-if="loading && !items.length" class="empty-row"><span class="spinner spinner-muted"></span>正在加载保号设置…</div>
      <div v-else-if="!items.length && !error" class="empty-row">还没有设备</div>
      <div v-else-if="items.length" class="cards">
        <article v-for="item in items" :key="itemKey(item)" class="card">
          <div class="card-head">
            <div class="card-title"><strong>{{ item.device }} · 卡{{ item.slot }}</strong><span class="card-number">{{ maskText(item.number || '未填写卡号') }}</span></div>
            <span :class="['status', { enabled: item.config.enabled }]">{{ item.config.enabled ? '已开启' : '未开启' }}</span>
          </div>
          <div class="dates">
            <span>最近有效使用 <b>{{ item.last_use || '未设置' }}</b></span>
            <span>下次保号 <b>{{ item.due || '未设置' }}</b></span>
          </div>
          <p v-if="item.attempt" class="hint">{{ item.attempt.note }}</p>
          <p v-if="item.blocked" class="error">{{ item.blocked }}</p>
          <div class="card-actions">
            <button class="btn-secondary mini" :aria-expanded="editing === itemKey(item)" @click="toggleEdit(item)">{{ editing === itemKey(item) ? '收起' : '设置' }}</button>
          </div>
          <form v-if="editing === itemKey(item)" class="editor" @submit.prevent="save(item)">
            <div class="fields">
              <label>最近有效使用日期<input v-model="item.form.last_use" type="date" /></label>
              <div class="period"><label>周期（月）<input v-model.number="item.form.months" type="number" min="0" max="24" /></label><label>周期（天）<input v-model.number="item.form.days" type="number" min="0" max="365" /></label></div>
              <label :for="`recipient-${itemKey(item)}`">收件人号码</label>
              <div class="recipient-row"><input :id="`recipient-${itemKey(item)}`" v-model.trim="item.form.recipient" placeholder="填写收件号码" /><button class="btn-secondary mini" type="button" :aria-expanded="showContacts" @click="showContacts = !showContacts">通讯录</button></div>
              <div v-if="showContacts" class="contact-list" aria-label="选择联系人">
                <button v-for="entry in contacts.entries" :key="`${entry.id}-${entry.phone}`" type="button" @click="chooseContact(item, entry.phone)">{{ entry.name }} · {{ maskText(entry.phone) }}</button>
                <span v-if="!contacts.entries.length">通讯录暂无号码，请先到设置中添加</span>
              </div>
            </div>
            <p class="hint">启用时绑定当前 SIM 卡，换卡后需重新确认。短信内容：Keep active。若已到期，开启后下次检查时可能发送。</p>
            <div class="actions"><label class="enable"><input v-model="item.form.enabled" type="checkbox" /> 开启自动保号</label><button class="btn-secondary mini" type="button" :disabled="!!saving" @click="cancelEdit(item)">取消</button><button class="toolbar-btn" type="submit" :disabled="!!saving">{{ saving === itemKey(item) ? '保存中…' : '保存设置' }}</button></div>
            <p v-if="editError" class="error" role="alert">{{ editError }}</p>
          </form>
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
import { maskText } from '../utils/format'
import { phoneKey } from '../utils/phone'
const router = useRouter(), contacts = useContactsStore(), auth = useAuthStore()
const { isDark, toggleTheme } = useTheme()
const items = ref([]), loading = ref(false), saving = ref(''), error = ref(''), editing = ref(''), editError = ref(''), showContacts = ref(false)
const itemKey = item => `${item.device_id}-${item.slot}`
const makeForm = item => ({ enabled: false, last_use: '', months: 5, days: 15, recipient: '', ...item.config })
function toggleEdit(item) {
  if (saving.value) return
  if (editing.value === itemKey(item)) { cancelEdit(item); return }
  item.form = makeForm(item)
  editError.value = ''; showContacts.value = false
  editing.value = itemKey(item)
}
function cancelEdit(item) { item.form = makeForm(item); editing.value = ''; editError.value = ''; showContacts.value = false }
function chooseContact(item, phone) {
  if (phoneKey(item.form.recipient) !== phoneKey(phone)) item.form.recipient = phone
  showContacts.value = false
}
async function load() {
  loading.value = true; error.value = ''
  try {
    const [res] = await Promise.all([fetchKeepalive(), contacts.ensureLoaded()])
    items.value = (res.data.items || []).map(item => ({ ...item, form: makeForm(item) }))
    editing.value = ''
  } catch (e) { error.value = e.response?.data?.detail || '读取保号设置失败' }
  finally { loading.value = false }
}
async function save(item) {
  saving.value = itemKey(item); error.value = ''; editError.value = ''
  try { await saveKeepalive(item.device_id, item.slot, { ...item.form, last_use: item.form.last_use || null }); await load() }
  catch (e) { const detail = e.response?.data?.detail; editError.value = typeof detail === 'string' ? detail : '保存失败，请检查输入并重试' }
  finally { saving.value = '' }
}
async function logout() { await auth.logout(); router.push('/login') }
onMounted(load)
</script>
<style scoped>
.keepalive-view { padding: 22px 20px 56px; max-width: 1180px; margin: 0 auto; }
.keepalive-panel { padding-bottom: 18px; }
.intro, .hint, .card-number, .empty-state { color: var(--text-muted); font-size: 13px; line-height: 1.6; }
.intro { margin: 12px 0; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); align-items: start; gap: 12px; padding: 2px 0 8px; }
.card { display: flex; flex-direction: column; gap: 10px; padding: 14px 16px; min-width: 0; border: 1px solid var(--border); border-radius: var(--radius-lg); background: var(--bg-card); }
.card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.card-title { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.card-title strong { font-size: 15px; color: var(--text-primary); }
.card-number { overflow-wrap: anywhere; }
.status { flex: none; padding: 2px 8px; border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-muted); font-size: 12px; font-weight: 500; }
.status.enabled { color: var(--success); background: var(--success-glow); }
.dates { display: flex; flex-direction: column; gap: 5px; font-size: 13px; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.dates b { color: var(--text-primary); font-weight: 600; }
.hint, .error { margin: 0; }
.error { color: var(--danger); font-size: 13px; }
.card-actions { display: flex; justify-content: flex-end; margin-top: auto; padding-top: 8px; border-top: 1px solid var(--border); }
.editor { display: grid; gap: 12px; padding-top: 4px; }
.fields, .period { display: grid; gap: 10px; }
.period { grid-template-columns: 1fr 1fr; }
.fields label { display: grid; gap: 5px; color: var(--text-secondary); font-size: 13px; min-width: 0; }
.fields input { width: 100%; min-width: 0; padding: 8px 10px; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--bg-input); color: var(--text-primary); }
.recipient-row { display: flex; gap: 8px; min-width: 0; }
.recipient-row input { flex: 1; }
.recipient-row button { flex: none; }
.contact-list { display: grid; gap: 2px; max-height: 180px; overflow-y: auto; padding: 5px; border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--bg-card); }
.contact-list button { text-align: left; padding: 8px; border: 0; border-radius: var(--radius-sm); background: transparent; color: var(--text-primary); cursor: pointer; }
.contact-list button:hover, .contact-list button:focus-visible { background: var(--bg-input); }
.contact-list span { color: var(--text-muted); font-size: 12px; padding: 8px; }
.actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.enable { margin-right: auto; display: flex; align-items: center; gap: 6px; font-size: 13px; }
@media (max-width: 640px) { .keepalive-view { padding: 14px; } }
</style>
