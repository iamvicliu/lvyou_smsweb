<template>
  <div class="login-container">
    <div class="login-box">
      <img class="login-logo" src="/favicon.svg?v=20261207" alt="" aria-hidden="true" />
      <h1 class="login-title">绿邮群控</h1>
      <p class="login-subtitle">请输入密码登录系统</p>
      <div class="login-form">
        <input
          v-model="password"
          class="login-input"
          type="password"
          placeholder="请输入密码"
          autocomplete="current-password"
          @keyup.enter="handleLogin"
        />
        <button class="login-button" :disabled="loading" @click="handleLogin">
          <span v-if="loading" class="login-loading"><span class="spinner"></span> 验证中...</span>
          <span v-else>登 录</span>
        </button>
      </div>
      <div v-if="notice.text" class="login-notice" :class="'notice-' + notice.type">
        {{ notice.text }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore, useDevicesStore, useNoticeStore } from '../stores'
import { storeToRefs } from 'pinia'

const router = useRouter()
const authStore = useAuthStore()
const devicesStore = useDevicesStore()
const noticeStore = useNoticeStore()

const { uiPass } = storeToRefs(authStore)
const { text: noticeText, type: noticeType } = storeToRefs(noticeStore)

const password = ref('')
const loading = ref(false)

const notice = {
  get text() { return noticeText.value },
  get type() { return noticeType.value }
}

async function handleLogin() {
  loading.value = true
  try {
    uiPass.value = password.value
    const ok = await authStore.login()
    if (ok) {
      await devicesStore.refresh()
      router.push('/dashboard')
    }
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 20px;
  background: var(--bg-dark);
}
.login-box {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  padding: 40px 36px;
  width: 100%;
  max-width: 380px;
  text-align: center;
  animation: slideUp 0.25s ease-out;
}
@keyframes slideUp {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
}
.login-logo {
  display: block;
  width: 48px;
  height: 48px;
  margin: 0 auto 18px;
  border-radius: 12px;
}
.login-title { font-size: 20px; font-weight: 600; margin-bottom: 6px; letter-spacing: -0.02em; color: var(--text-primary); }
.login-subtitle { color: var(--text-muted); font-size: 13px; margin-bottom: 24px; }
.login-form { display: flex; flex-direction: column; gap: 12px; }
.login-input {
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: 11px 14px;
  font-size: 14px;
  color: var(--text-primary);
  outline: none;
  transition: border-color var(--transition), box-shadow var(--transition);
}
.login-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 2px var(--primary-glow);
}
.login-button {
  background: var(--primary);
  color: var(--primary-fg);
  border: none;
  border-radius: var(--radius-md);
  padding: 11px 14px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color var(--transition), opacity var(--transition);
}
.login-button:hover:not(:disabled) {
  background: var(--primary-dark);
}
.login-button:disabled { opacity: 0.45; cursor: not-allowed; }
.login-loading { display: inline-flex; align-items: center; gap: 8px; }
.login-notice { margin-top: 14px; padding: 9px 12px; border-radius: var(--radius-md); font-size: 13px; animation: fadeIn 0.2s ease-out; }
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
.notice-ok { background: var(--success-glow); color: var(--success); }
.notice-err { background: var(--danger-glow); color: var(--danger); }
.notice-info { background: var(--bg-surface); color: var(--text-primary); }
.notice-warn { background: var(--warning-glow); color: var(--warning); }
</style>
