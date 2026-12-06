<template>
  <div class="settings-view">
    <AppHeader
      :loading="settingsLoading"
      :scanning="false"
      :is-dark="isDark"
      @scan="scanFromSettings"
      @refresh="reloadSettings"
      @logout="handleLogout"
      @toggle-theme="toggleTheme"
      @open-settings="$router.push('/settings')"
    />

    <div class="settings-grid">
      <div class="settings-card">
        <h3>通讯录</h3>
        <div class="setting-item">
          <div class="setting-info"><span class="setting-label">联系人与号码</span><span class="setting-desc">管理短信、通话和保号使用的联系人</span></div>
          <button class="theme-toggle" @click="router.push('/contacts')">管理通讯录</button>
        </div>
      </div>
      <div class="settings-card">
        <h3>界面</h3>
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">主题模式</span>
            <span class="setting-desc">切换深色 / 浅色主题</span>
          </div>
          <button class="theme-toggle" @click="toggleTheme">
            <span>{{ isDark ? '深色模式' : '浅色模式' }}</span>
          </button>
        </div>
        <div class="shortcut-grid">
          <div class="shortcut-item">
            <span class="shortcut-keys"><kbd>Ctrl</kbd><kbd>K</kbd></span>
            <span class="shortcut-desc">聚焦搜索框</span>
          </div>
          <div class="shortcut-item">
            <span class="shortcut-keys"><kbd>Space</kbd></span>
            <span class="shortcut-desc">全选 / 取消全选</span>
          </div>
          <div class="shortcut-item">
            <span class="shortcut-keys"><kbd>Delete</kbd></span>
            <span class="shortcut-desc">批量删除设备</span>
          </div>
          <div class="shortcut-item">
            <span class="shortcut-keys"><kbd>R</kbd></span>
            <span class="shortcut-desc">刷新设备列表</span>
          </div>
          <div class="shortcut-item">
            <span class="shortcut-keys"><kbd>Esc</kbd></span>
            <span class="shortcut-desc">关闭弹窗</span>
          </div>
        </div>
      </div>

      <div class="settings-card">
        <h3>设备接入</h3>
        <div class="cred-form">
          <label class="cred-row">
            <span class="setting-label">管理员账号</span>
            <input v-model="credUser" class="cred-input" placeholder="admin" autocomplete="off" />
          </label>
          <label class="cred-row">
            <span class="setting-label">管理员密码</span>
            <input
              v-model="credPass"
              class="cred-input"
              type="password"
              autocomplete="new-password"
              :placeholder="passwordConfigured ? '已设置，留空表示不修改' : '板子后台的管理员密码'"
            />
          </label>
          <label class="cred-check">
            <input v-model="applyToAll" type="checkbox" />
            <span>同时应用到所有已添加设备</span>
          </label>
          <div class="cred-actions">
            <button class="theme-toggle" :disabled="savingCred" @click="saveCred">
              <span>{{ savingCred ? '保存中…' : '保存' }}</span>
            </button>
            <span class="cred-state" :class="{ err: credError }">{{ credStatus }}</span>
          </div>
          <p class="cred-hint">
            找板子、读取状态、批量配置和升级固件都用这一组凭据；板子改了密码后在这里更新一次即可。
          </p>
        </div>
      </div>

      <div class="settings-card">
        <h3>消息推送（Bark）</h3>
        <div class="cred-form">
          <label class="cred-row">
            <span class="setting-label">Bark 推送地址</span>
            <input
              v-model="barkUrl"
              class="cred-input"
              type="password"
              autocomplete="off"
              spellcheck="false"
              :placeholder="barkConfigured ? '已设置（' + barkHost + '），留空表示不修改' : 'https://…/设备Key/分组'"
            />
          </label>
          <div class="cred-actions">
            <button class="theme-toggle" :disabled="savingBark" @click="saveBark(false)">
              <span>{{ savingBark ? '保存中…' : '保存' }}</span>
            </button>
            <button class="theme-toggle" :disabled="savingBark" @click="saveBark(true)">
              <span>保存并发送测试推送</span>
            </button>
            <span class="cred-state" :class="{ err: barkError }">{{ barkStatus }}</span>
          </div>
          <div v-if="barkUrlCurrent" class="bark-current">
            <span class="setting-label">当前推送地址</span>
            <code class="bark-current-url">{{ barkUrlCurrent }}</code>
            <button class="mini-btn ghost" @click="copyBarkUrl">
              {{ barkCopied ? '已复制' : '复制' }}
            </button>
          </div>
          <p class="cred-hint">
            收到短信、短信发出/失败/送达时推送到 iPhone。地址含设备 Key，只有这个设置页能看到完整链接。
          </p>
          <div v-if="pushStats" class="push-health">
            <span :class="['push-dot', pushStats.fail ? 'warn' : 'ok']"></span>
            <span>
              最近 24 小时：成功 <b>{{ pushStats.ok }}</b> · 失败 <b :class="{ bad: pushStats.fail }">{{ pushStats.fail }}</b>
              <template v-if="pushStats.pending"> · 待重试 <b>{{ pushStats.pending }}</b></template>
            </span>
            <button v-if="pushStats.pending" class="mini-btn" :disabled="retrying" @click="retryPush">
              {{ retrying ? '重试中…' : '立即重试' }}
            </button>
            <button class="mini-btn ghost" @click="loadPushStats">刷新</button>
            <span v-if="pushStats.last_error" class="push-error" :title="pushStats.last_error">
              最近一次失败：{{ pushStats.last_error }}
            </span>
          </div>
        </div>
      </div>

      <div class="settings-card wide">
        <h3>通话录音</h3>
        <div class="cred-form">
          <div class="setting-item">
            <div class="setting-info">
              <span class="setting-label">录音上传通道</span>
              <span class="setting-desc">
                {{ recTokenConfigured ? '已生成专用上传令牌（' + recTokenHint + '）' : '尚未生成上传令牌' }}
                · 已存 {{ recCount }} 条 / {{ formatSize(recBytes) }}
                · {{ recFfmpeg ? 'MP3 转码可用' : '容器缺少 ffmpeg，只能播放 AMR' }}
              </span>
            </div>
            <button class="theme-toggle" :disabled="recBusy" @click="applyRecordingUrls">
              <span>{{ recBusy ? '下发中…' : '下发录音设置到全部板子' }}</span>
            </button>
          </div>
          <p class="cred-hint">
            下发会把录音上传地址写入每块板子的 telRecUrl，并打开 695/696 上报；
            通话结束后面板自动收下 AMR 并转成 MP3。令牌写在地址里，不需要额外登录。
          </p>
          <div class="cred-actions">
            <button class="theme-toggle" @click="router.push('/calls')">
              <span>打开通话记录</span>
            </button>
            <button class="theme-toggle" :disabled="recBusy" @click="rotateToken">
              <span>更换上传令牌</span>
            </button>
            <span class="cred-state" :class="{ err: recError }">{{ recStatus }}</span>
          </div>
        </div>

        <hr class="card-divider" />

        <div class="cred-form">
          <div class="setting-item">
            <div class="setting-info">
              <span class="setting-label">自动接听 / 录音模式</span>
              <span class="setting-desc">
                板子自带的“接听并录音”只录固定 15 秒，管理页没有可改的地方。
                这里的“最长秒数”控制整通电话多久自动挂断，不决定录音长度；
                要录更长，用下面那张“来电录音时长（面板接管）”。
              </span>
            </div>
          </div>
          <div class="answer-form">
            <label class="cred-row compact">
              <span class="setting-label">范围</span>
              <select v-model="answerDevice" class="cred-input">
                <option :value="0">全部设备</option>
                <option v-for="d in settingsDevices" :key="d.id" :value="d.id">
                  {{ d.alias || d.devId || d.ip }}
                </option>
              </select>
            </label>
            <label class="cred-row compact">
              <span class="setting-label">模式</span>
              <select v-model.number="answerMode" class="cred-input">
                <option :value="0">不接听</option>
                <option :value="1">自动接听</option>
                <option :value="2">接听并录音</option>
                <option :value="3">自动挂断</option>
              </select>
            </label>
            <label class="cred-row compact">
              <span class="setting-label">响铃</span>
              <input v-model.number="answerRing" type="number" min="0" max="30" class="cred-input" />
            </label>
            <label class="cred-row compact">
              <span class="setting-label">最长秒数</span>
              <input v-model.number="answerSeconds" type="number" min="1" max="999" class="cred-input" />
            </label>
            <button class="theme-toggle" :disabled="answerBusy" @click="applyAnswerMode">
              <span>{{ answerBusy ? '保存中…' : '保存到板子' }}</span>
            </button>
          </div>
          <p class="cred-hint">
            两个卡槽一起设置。该配置写入板子“运行参数”，重启后保留。
            这张卡一旦设置了自动接听，来电会先被板子接走，人在面板上就来不及接；
            想人工接听时到通话页点「改为人工接管」，把这张卡临时切成不接听，之后可一键恢复。
          </p>
          <div v-if="orderedAnswerDevices.length" class="answer-list">
            <div v-for="d in orderedAnswerDevices" :key="d.device_id" class="answer-row">
              <span class="answer-name">{{ d.name }}</span>
              <span v-if="d.ok" class="answer-values">
                卡1 {{ d.slots['1'].mode_label }}（{{ d.slots['1'].ring }}声/{{ d.slots['1'].max_seconds }}秒）
                · 卡2 {{ d.slots['2'].mode_label }}（{{ d.slots['2'].ring }}声/{{ d.slots['2'].max_seconds }}秒）
              </span>
              <span v-else class="cred-state err">{{ d.error || '读取失败' }}</span>
            </div>
          </div>
          <div class="cred-actions">
            <button class="theme-toggle" :disabled="answerBusy" @click="loadAnswerConfig">
              <span>读取板子当前设置</span>
            </button>
            <span class="cred-state" :class="{ err: answerError }">{{ answerStatus }}</span>
          </div>
        </div>

        <hr class="card-divider" />

        <div class="cred-form">
          <div class="setting-item">
            <div class="setting-info">
              <span class="setting-label">来电录音时长（面板接管）</span>
              <span class="setting-desc">
                板子自己的“接听并录音”只会录固定 15 秒，管理页也没有地方改。
                打开后由面板抢在板子前面接听并录音，最长 60 秒；面板不在线时仍由板子兜底接听。
              </span>
            </div>
            <button
              class="theme-toggle"
              :class="{ active: autoRecordEnabled }"
              @click="toggleAutoRecord"
            >
              <span>{{ autoRecordEnabled ? '已开启' : '已关闭' }}</span>
            </button>
          </div>
          <div class="answer-form">
            <label class="cred-row compact">
              <span class="setting-label">录音秒数</span>
              <input
                v-model.number="autoRecordSeconds"
                type="number"
                min="1"
                max="60"
                class="cred-input"
                :disabled="!autoRecordEnabled"
              />
            </label>
            <label class="cred-row compact">
              <span class="setting-label">录完立即上传</span>
              <select v-model="autoRecordUpload" class="cred-input" :disabled="!autoRecordEnabled">
                <option :value="true">是</option>
                <option :value="false">否（等通话结束再传）</option>
              </select>
            </label>
            <button class="theme-toggle" :disabled="autoRecordBusy" @click="saveAutoRecordSettings">
              <span>{{ autoRecordBusy ? '保存中…' : '保存录音设置' }}</span>
            </button>
          </div>
          <p class="cred-hint">
            上限是 60 秒：这是板子接听指令的录音参数能接受的最大值，填 120 也不会生效。
            录音上限只停止录音，不会挂断通话；通话本身仍按上面的“最长秒数”结束。
          </p>
          <div class="cred-actions">
            <span class="cred-state" :class="{ err: autoRecordError }">{{ autoRecordStatus }}</span>
          </div>
        </div>
      </div>

      <div class="settings-card wide">
        <h3>SIM 异常自愈</h3>
        <div class="cred-form">
          <div class="setting-item">
            <div class="setting-info">
              <span class="setting-label">209 自动重启卡槽</span>
              <span class="setting-desc">
                板子报 SIM 初始化失败（209）时先观察 30 秒，期间恢复就取消；
                观察期满只做一次 stat 确认，确认仍异常才重启对应卡槽。
                同一台设备 24 小时内最多自动重启一次，观察和取消不推送。
              </span>
            </div>
            <button class="theme-toggle" :disabled="guardBusy" @click="toggleGuard">
              <span>{{ guardEnabled ? '已开启' : '已关闭' }}</span>
            </button>
          </div>
          <div v-if="orderedGuardItems.length" class="answer-list">
            <div v-for="g in orderedGuardItems" :key="g.device_id" class="answer-row">
              <span class="answer-name">{{ g.name }}</span>
              <span class="answer-values">{{ guardLine(g) }}</span>
              <button class="theme-toggle" :disabled="guardBusy" @click="toggleGuardMute(g)">
                <span>{{ g.muted ? '取消静音' : '静音此板' }}</span>
              </button>
            </div>
          </div>
          <p class="cred-hint">
            冷却时间按设备计算，收到 204（卡就绪）即清零。仅“已重启 / 已恢复 / 需人工”会推送到 Bark 与钉钉。
          </p>
          <div class="cred-actions">
            <button class="theme-toggle" :disabled="guardBusy" @click="loadGuard">
              <span>刷新自愈状态</span>
            </button>
            <span class="cred-state" :class="{ err: guardError }">{{ guardStatus }}</span>
          </div>
        </div>
      </div>

    </div>

    <footer class="settings-foot">
      绿邮群控系统 v{{ appVersion }} · 构建 {{ buildLabel }} · Vue 3 + Pinia · MIT
    </footer>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '../components/AppHeader.vue'
import { useAuthStore, useDevicesStore } from '../stores'
import { useTheme } from '../composables/useTheme'
import { useDeviceActions } from '../composables/useDeviceActions'
import {
  fetchAnswerConfig,
  fetchAutoRecord,
  fetchDevicesPage,
  fetchRecordingConfig,
  fetchNotifySettings,
  fetchNotifyHealth,
  fetchSimGuard,
  getDeviceCredentialSetting,
  rotateRecordingToken,
  retryNotify,
  saveDeviceCredentialSetting,
  saveAnswerConfig,
  saveAutoRecord,
  saveSimGuard,
  saveSimGuardMute,
  setupRecordings,
  saveNotifySettings,
} from '../api/endpoints'

const router = useRouter()
const authStore = useAuthStore()
const devicesStore = useDevicesStore()
const settingsDevices = ref([])
const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '6.0.0'
const buildLabel = [typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : '', typeof __GIT_SHA__ !== 'undefined' ? __GIT_SHA__ : ''].filter(Boolean).join(' · ') || 'local'

const { isDark, toggleTheme } = useTheme()
const { refresh, startScanAdd } = useDeviceActions()
const settingsLoading = ref(false)

const credUser = ref('admin')
const credPass = ref('')
const applyToAll = ref(true)
const passwordConfigured = ref(false)
const savingCred = ref(false)
const credStatus = ref('')
const credError = ref(false)

const barkUrl = ref('')
const barkConfigured = ref(false)
const barkHost = ref('')
const barkUrlCurrent = ref('')
const barkCopied = ref(false)
const savingBark = ref(false)
const barkStatus = ref('')
const barkError = ref(false)
const pushStats = ref(null)
const retrying = ref(false)

let copyTimer = null

async function copyBarkUrl() {
  const text = barkUrlCurrent.value
  if (!text) return
  let done = false
  try {
    await navigator.clipboard.writeText(text)
    done = true
  } catch {
    // The panel runs over plain HTTP on the LAN, where the async clipboard
    // API is unavailable; fall back to the legacy copy command.
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try {
      done = document.execCommand('copy')
    } catch {
      done = false
    }
    document.body.removeChild(area)
  }
  if (!done) return
  barkCopied.value = true
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => { barkCopied.value = false }, 1500)
}

async function loadPushStats() {
  try {
    pushStats.value = await fetchNotifyHealth(24)
  } catch {
    pushStats.value = null
  }
}

async function retryPush() {
  retrying.value = true
  try {
    pushStats.value = await retryNotify()
  } catch {
    // The health line already shows the last known state; a failed manual
    // retry is not worth an interrupting dialog.
  } finally {
    retrying.value = false
  }
}

const recTokenConfigured = ref(false)
const recTokenHint = ref('')
const recCount = ref(0)
const recBytes = ref(0)
const recFfmpeg = ref(false)
const recBusy = ref(false)
const recStatus = ref('')
const recError = ref(false)

const answerDevice = ref(0)
const answerMode = ref(2)
const answerRing = ref(1)
const answerSeconds = ref(15)
const answerBusy = ref(false)
const answerStatus = ref('')
const answerError = ref(false)
const answerDevices = ref([])

const autoRecordEnabled = ref(true)
const autoRecordSeconds = ref(60)
const autoRecordUpload = ref(true)
const autoRecordBusy = ref(false)
const autoRecordStatus = ref('')
const autoRecordError = ref(false)

const guardEnabled = ref(true)
const guardItems = ref([])
const guardBusy = ref(false)
const guardStatus = ref('')
const guardError = ref(false)

const settingDeviceOrder = computed(() => {
  const order = new Map()
  settingsDevices.value.forEach((device, index) => order.set(device.id, index))
  return order
})

function inSettingsOrder(rows) {
  return [...(rows || [])].sort((a, b) => {
    const ai = settingDeviceOrder.value.get(a.device_id)
    const bi = settingDeviceOrder.value.get(b.device_id)
    if (ai == null && bi == null) return 0
    if (ai == null) return 1
    if (bi == null) return -1
    return ai - bi
  })
}

const orderedAnswerDevices = computed(() => inSettingsOrder(answerDevices.value))
const orderedGuardItems = computed(() => inSettingsOrder(guardItems.value))

async function loadSettingsDevices() {
  // Settings must show the full fleet in dashboard order. Reusing the
  // dashboard store here leaked its search/group filter into these selectors
  // and could hide boards that were filtered out on the previous page.
  try {
    const data = await fetchDevicesPage({ page: 1, pageSize: 1000, q: '', group: '' })
    settingsDevices.value = data.items || []
  } catch {
    settingsDevices.value = []
  }
}

function guardLine(g) {
  const parts = []
  if (g.muted) parts.push('已静音（只记日志，不推送、不重启）')
  if (g.detail) parts.push(g.detail)
  else parts.push('暂无记录')
  if (g.pending && g.pending.length) {
    const p = g.pending[0]
    parts.push(`观察中 · 卡${p.slot} · 还剩 ${p.remaining}s`)
  }
  if (g.cooldown) parts.push(`冷却 ${(g.cooldown / 3600).toFixed(1)}h`)
  if (g.updated) {
    const d = new Date(g.updated * 1000)
    parts.push(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
  }
  return parts.join(' · ')
}

async function loadGuard() {
  try {
    const resp = await fetchSimGuard()
    const data = resp.data || {}
    guardEnabled.value = !!data.enabled
    guardItems.value = data.items || []
    guardError.value = false
    guardStatus.value = ''
  } catch (e) {
    guardStatus.value = '读取失败'
    guardError.value = true
  }
}

async function toggleGuard() {
  if (guardBusy.value) return
  guardBusy.value = true
  guardStatus.value = '保存中…'
  try {
    const resp = await saveSimGuard(!guardEnabled.value)
    const data = resp.data || {}
    guardEnabled.value = !!data.enabled
    guardItems.value = data.items || []
    guardError.value = false
    guardStatus.value = guardEnabled.value ? '已开启' : '已关闭'
  } catch (e) {
    guardStatus.value = '保存失败'
    guardError.value = true
  } finally {
    guardBusy.value = false
  }
}

async function toggleGuardMute(g) {
  if (guardBusy.value) return
  guardBusy.value = true
  guardStatus.value = '保存中…'
  try {
    const resp = await saveSimGuardMute(g.devId, !g.muted)
    const data = resp.data || {}
    guardEnabled.value = !!data.enabled
    guardItems.value = data.items || []
    guardError.value = false
    guardStatus.value = g.muted ? '已取消静音' : '已静音'
  } catch (e) {
    guardStatus.value = '保存失败'
    guardError.value = true
  } finally {
    guardBusy.value = false
  }
}

function formatSize(bytes) {
  const n = Number(bytes || 0)
  if (!n) return '0 B'
  if (n < 1024) return n + ' B'
  if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB'
  return (n / 1024 / 1024).toFixed(1) + ' MB'
}

async function loadRecordingConfig() {
  try {
    const resp = await fetchRecordingConfig()
    const data = resp.data || {}
    recTokenConfigured.value = !!data.token_configured
    recTokenHint.value = data.token_hint || ''
    recCount.value = data.count || 0
    recBytes.value = data.bytes || 0
    recFfmpeg.value = !!data.ffmpeg
    recError.value = !recTokenConfigured.value
    recStatus.value = recTokenConfigured.value ? '' : '尚未下发录音地址'
  } catch (e) {
    recStatus.value = '读取失败'
    recError.value = true
  }
}

async function applyRecordingUrls() {
  if (recBusy.value) return
  const ids = settingsDevices.value.map(d => d.id)
  if (!ids.length) {
    recStatus.value = '没有设备'
    recError.value = true
    return
  }
  recBusy.value = true
  recStatus.value = '下发中…'
  try {
    const resp = await setupRecordings(ids)
    const data = resp.data || {}
    const failed = (data.items || []).filter(i => !i.ok)
    recError.value = failed.length > 0
    recStatus.value = failed.length
      ? `${ids.length - failed.length} 台成功，${failed.length} 台失败：` +
        failed.map(i => `${i.ip} ${i.error || ''}`).join('；')
      : `已下发到 ${ids.length} 台设备`
    await loadRecordingConfig()
  } catch (e) {
    recError.value = true
    recStatus.value = (e.response && e.response.data && e.response.data.detail) || '下发失败'
  } finally {
    recBusy.value = false
  }
}

async function rotateToken() {
  if (!confirm('重置后旧地址立即失效，需要重新“下发到全部设备”。继续？')) return
  recBusy.value = true
  try {
    await rotateRecordingToken()
    recStatus.value = '令牌已重置，请重新下发到设备'
    recError.value = true
    await loadRecordingConfig()
  } catch (e) {
    recStatus.value = '重置失败'
    recError.value = true
  } finally {
    recBusy.value = false
  }
}

async function loadAnswerConfig() {
  answerBusy.value = true
  answerStatus.value = '读取中…'
  try {
    const resp = await fetchAnswerConfig()
    answerDevices.value = (resp.data || {}).items || []
    const failed = answerDevices.value.filter(d => !d.ok)
    answerError.value = failed.length > 0
    answerStatus.value = failed.length
      ? `${failed.length} 台设备读取失败`
      : `已读取 ${answerDevices.value.length} 台设备`
  } catch (e) {
    answerError.value = true
    answerStatus.value = '读取失败'
  } finally {
    answerBusy.value = false
  }
}

async function loadAutoRecord() {
  try {
    const resp = await fetchAutoRecord()
    const data = resp.data || {}
    autoRecordEnabled.value = data.enabled !== false
    autoRecordSeconds.value = Number(data.seconds) || 60
    autoRecordUpload.value = data.upload !== false
    autoRecordStatus.value = ''
    autoRecordError.value = false
  } catch (e) {
    autoRecordError.value = true
    autoRecordStatus.value = '读取录音设置失败'
  }
}

function toggleAutoRecord() {
  autoRecordEnabled.value = !autoRecordEnabled.value
  saveAutoRecordSettings()
}

async function saveAutoRecordSettings() {
  if (autoRecordBusy.value) return
  autoRecordBusy.value = true
  autoRecordStatus.value = '保存中…'
  try {
    const seconds = Math.max(1, Math.min(60, Number(autoRecordSeconds.value) || 60))
    autoRecordSeconds.value = seconds
    const resp = await saveAutoRecord({
      enabled: autoRecordEnabled.value,
      seconds,
      upload: autoRecordUpload.value,
    })
    const data = resp.data || {}
    autoRecordEnabled.value = data.enabled !== false
    autoRecordSeconds.value = Number(data.seconds) || seconds
    autoRecordUpload.value = data.upload !== false
    autoRecordError.value = false
    autoRecordStatus.value = autoRecordEnabled.value
      ? `已开启，来电录 ${autoRecordSeconds.value} 秒`
      : '已关闭，来电按板子设置录音'
  } catch (e) {
    autoRecordError.value = true
    autoRecordStatus.value = (e.response && e.response.data && e.response.data.detail) || '保存失败'
  } finally {
    autoRecordBusy.value = false
  }
}

async function applyAnswerMode() {
  if (answerBusy.value) return
  const ids = answerDevice.value
    ? [answerDevice.value]
    : settingsDevices.value.map(d => d.id)
  if (!ids.length) {
    answerStatus.value = '没有设备'
    answerError.value = true
    return
  }
  if (answerMode.value === 2 &&
      !confirm('“接听并录音”会让这些卡槽自动接听所有来电（响铃 ' + answerRing.value +
               ' 声后），最长通话 ' + answerSeconds.value + ' 秒。继续？')) {
    return
  }
  answerBusy.value = true
  answerStatus.value = '应用中…'
  try {
    const resp = await saveAnswerConfig({
      device_ids: ids,
      mode: answerMode.value,
      ring: answerRing.value,
      max_seconds: answerSeconds.value,
    })
    const data = resp.data || {}
    const failed = (data.items || []).filter(i => !i.ok)
    answerError.value = failed.length > 0
    answerStatus.value = failed.length
      ? `${ids.length - failed.length} 台成功，${failed.length} 台失败：` +
        failed.map(i => `${i.ip} ${i.error || ''}`).join('；')
      : `已应用到 ${ids.length} 台设备`
    await loadAnswerConfig()
  } catch (e) {
    answerError.value = true
    answerStatus.value = (e.response && e.response.data && e.response.data.detail) || '应用失败'
  } finally {
    answerBusy.value = false
  }
}

async function loadNotify() {
  try {
    const resp = await fetchNotifySettings()
    const data = resp.data || {}
    barkConfigured.value = !!data.bark_configured
    barkHost.value = data.bark_host || ''
    barkUrlCurrent.value = data.bark_url || ''
    barkCopied.value = false
    barkStatus.value = barkConfigured.value ? '已设置' : '未设置，短信不会推送'
    barkError.value = !barkConfigured.value
  } catch (e) {
    barkStatus.value = '读取失败'
    barkError.value = true
  }
}

async function saveBark(withTest) {
  if (savingBark.value) return
  const url = String(barkUrl.value || '').trim()
  if (!url && barkConfigured.value) {
    barkStatus.value = '未修改'
    barkError.value = false
    return
  }
  if (!url) {
    barkStatus.value = '请填写推送地址'
    barkError.value = true
    return
  }
  savingBark.value = true
  barkStatus.value = '保存中…'
  try {
    const payload = { bark_url: url }
    if (withTest) payload.test_bark = true
    const resp = await saveNotifySettings(payload)
    const data = resp.data || {}
    barkUrl.value = ''
    barkConfigured.value = true
    let message = '已保存'
    let failed = false
    if (withTest) {
      failed = !data.test_bark_ok
      message = data.test_bark_ok ? '已保存，推送测试成功' : '已保存，推送测试失败'
    }
    await loadNotify()
    barkError.value = failed
    barkStatus.value = message
  } catch (e) {
    barkError.value = true
    barkStatus.value = (e.response && e.response.data && e.response.data.detail) || '保存失败'
  } finally {
    savingBark.value = false
  }
}

async function loadCredential() {
  try {
    const resp = await getDeviceCredentialSetting()
    const data = resp.data || {}
    credUser.value = data.user || 'admin'
    passwordConfigured.value = !!data.passwordConfigured
    credStatus.value = passwordConfigured.value ? '已设置' : '未设置，设备操作会失败'
    credError.value = !passwordConfigured.value
  } catch (e) {
    credStatus.value = '读取失败'
    credError.value = true
  }
}

async function saveCred() {
  if (savingCred.value) return
  if (!credPass.value && passwordConfigured.value) {
    credStatus.value = '未修改密码'
    credError.value = false
    return
  }
  if (!credPass.value) {
    credStatus.value = '请输入密码'
    credError.value = true
    return
  }
  savingCred.value = true
  credStatus.value = ''
  try {
    const resp = await saveDeviceCredentialSetting({
      user: credUser.value || 'admin',
      password: credPass.value,
      applyToAll: applyToAll.value,
    })
    const data = resp.data || {}
    passwordConfigured.value = true
    credPass.value = ''
    credError.value = false
    credStatus.value = data.devicesReset ? `已保存，${data.devicesReset} 台设备改用新凭据` : '已保存'
    await refresh()
  } catch (e) {
    credError.value = true
    credStatus.value = (e.response && e.response.data && e.response.data.detail) || '保存失败'
  } finally {
    savingCred.value = false
  }
}

async function handleLogout() {
  await authStore.logout(true)
  router.push('/login')
}

async function reloadSettings() {
  settingsLoading.value = true
  try {
    await Promise.all([
      loadCredential(),
      loadNotify(),
      loadPushStats(),
      loadRecordingConfig(),
      loadGuard(),
      loadSettingsDevices(),
      devicesStore.refresh(),
    ])
    await loadAnswerConfig()
  } finally {
    settingsLoading.value = false
  }
}

// 设置页没有自己的搜索结果面板，扫到的板子统一回设备页展示。
function scanFromSettings() {
  router.push('/dashboard')
  startScanAdd()
}

onMounted(async () => {
  if (!(await authStore.restore())) {
    router.push('/login')
    return
  }
  await Promise.all([
    loadCredential(),
    loadNotify(),
    loadPushStats(),
    loadRecordingConfig(),
    loadGuard(),
    loadSettingsDevices(),
    devicesStore.refresh(),
  ])
  loadAnswerConfig()
  loadAutoRecord()
})
</script>

<style scoped>
.settings-view { padding: 22px 20px 56px; max-width: 1040px; margin: 0 auto; }
.page-title { font-size: 20px; font-weight: 500; margin-bottom: 20px; letter-spacing: -0.01em; }
.settings-grid { display: flex; flex-direction: column; border-top: 1px solid var(--border-subtle, var(--border)); }
.settings-card.wide { grid-column: auto; }
.card-divider { border: none; border-top: 1px solid var(--border); margin: 14px 0; }
.answer-form { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; }
.answer-form .cred-row.compact { min-width: 120px; flex: 0 1 160px; }
.answer-list { display: flex; flex-direction: column; gap: 2px; margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--border); }
.answer-row {
  display: grid;
  grid-template-columns: 132px minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 12px;
  padding: 5px 0;
  font-size: 13px;
  line-height: 1.55;
}
.answer-name { color: var(--text-primary); min-width: 0; }
.answer-values { color: var(--text-secondary); min-width: 0; }
.answer-row .theme-toggle { padding: 6px 12px; justify-self: end; }
.bark-current {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 6px 8px;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg-input);
}
.bark-current .setting-label { grid-column: 1 / -1; grid-row: 1; color: var(--text-muted); }
.bark-current-url {
  grid-column: 1;
  grid-row: 2;
  min-width: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
  overflow-wrap: anywhere;
  user-select: text;
}
.bark-current .mini-btn { grid-column: 2; grid-row: 2; align-self: center; }
.settings-card {
  background: transparent;
  border: 0;
  border-bottom: 1px solid var(--border-subtle, var(--border));
  border-radius: 0;
  padding: 20px 0;
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr);
  gap: 8px 24px;
  align-items: start;
}
.settings-card > h3 { grid-column: 1; font-size: 12.5px; font-weight: 500; color: var(--text-muted); margin: 0; padding: 2px 0 0; border-bottom: 0; }
.settings-card > :not(h3) { grid-column: 2; min-width: 0; }
.setting-item { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.setting-info { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 0; }
.setting-label { font-size: 13.5px; font-weight: 400; color: var(--text-primary); }
.setting-desc { font-size: 12px; color: var(--text-muted); line-height: 1.5; }
.theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--bg-surface);
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  height: 30px;
  padding: 0 12px;
  color: var(--text-primary);
  cursor: pointer;
  font-size: 12px;
  font-weight: 400;
  transition: background-color var(--transition), border-color var(--transition), color var(--transition);
}
.theme-toggle:hover:not(:disabled) {
  border-color: var(--border-light);
  background: var(--bg-card-hover);
}
.theme-toggle.active {
  background: var(--primary);
  border-color: var(--primary);
  color: var(--primary-fg);
}
.theme-toggle:disabled { opacity: .4; cursor: not-allowed; }
.theme-icon { font-size: 18px; }
.shortcut-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 18px;
  margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--border);
}
.shortcut-item { display: flex; align-items: center; gap: 8px; min-width: 0; }
.shortcut-keys { display: flex; gap: 3px; align-items: center; flex-shrink: 0; }
.shortcut-keys kbd {
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 2px 6px;
  font-size: 11px;
  font-family: 'JetBrains Mono', monospace;
  color: var(--text-primary);
}
.shortcut-desc { font-size: 12px; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.settings-foot { margin-top: 16px; text-align: center; font-size: 12px; color: var(--text-muted); }
.cred-form { display: flex; flex-direction: column; gap: 10px; }
.cred-row { display: flex; flex-direction: column; gap: 5px; }
.cred-input {
  background-color: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 8px 10px;
  color: var(--text-primary);
  font-size: 13px;
}
select.cred-input { padding-right: 30px; }
.cred-input:focus { outline: none; border-color: var(--primary); }
.cred-check { display: flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-secondary); }
.cred-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.cred-state { font-size: 13px; color: var(--text-muted); }
.cred-state.err { color: var(--danger); }
.cred-hint { font-size: 12px; color: var(--text-muted); line-height: 1.6; }
.push-health {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  margin-top: 10px; padding: 8px 10px;
  background: var(--bg-input);
  border: 1px solid var(--border);
  border-radius: var(--radius-md); font-size: 12px; color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}
.push-health b { color: var(--text-primary); font-weight: 600; }
.push-health b.bad { color: var(--danger); }
.push-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--success); }
.push-dot.warn { background: var(--danger); }
.mini-btn {
  border: 0; background: var(--bg-surface); color: var(--text);
  border-radius: var(--radius-sm); padding: 3px 9px; font-size: 12px; cursor: pointer;
}
.mini-btn:hover:not(:disabled) { background: var(--bg-card-hover); }
.mini-btn:disabled { opacity: 0.5; cursor: default; }
.mini-btn.ghost { background: transparent; color: var(--text-muted); }
.push-error { color: var(--danger); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

@media (max-width: 820px) {
  .settings-card { grid-template-columns: 1fr; gap: 10px; }
  .settings-card > h3, .settings-card > :not(h3) { grid-column: 1; }
}
@media (max-width: 640px) {
  .settings-view { padding: 14px; }
  .shortcut-grid { grid-template-columns: 1fr; }
  .answer-row { grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; }
  .answer-name { grid-column: 1; }
  .answer-values { grid-column: 1 / -1; grid-row: 2; }
  .answer-row .theme-toggle { grid-column: 2; grid-row: 1; }
}
</style>
