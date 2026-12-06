<template>
  <header class="header">
    <div class="header-left">
      <img class="logo-img" src="/favicon.svg?v=20261207" alt="" aria-hidden="true" />
      <div class="header-title">
        <h1>绿邮群控</h1>
        <span class="ver-pill" :title="buildTooltip">v{{ appVersion }} · {{ buildTag }}</span>
      </div>
    </div>
    <nav class="header-nav" aria-label="主导航">
      <button :class="['nav-link', { active: route.path === '/dashboard' }]" @click="router.push('/dashboard')">设备</button>
      <button :class="['nav-link', { active: route.path === '/messages' }]" @click="router.push('/messages')">短信</button>
      <button :class="['nav-link', { active: route.path === '/calls' }]" @click="router.push('/calls')">通话</button>
      <button :class="['nav-link', { active: route.path === '/keepalive' }]" @click="router.push('/keepalive')">保号</button>
      <button :class="['nav-link', { active: route.path === '/settings' }]" @click="router.push('/settings')">设置</button>
    </nav>
    <div class="header-right">
      <div class="header-icons">
        <button
          class="header-btn icon-btn"
          :class="{ 'privacy-on': masked }"
          :title="masked ? '已遮挡号码，点一下恢复显示' : '遮挡号码和验证码，方便截图'"
          @click="toggle"
        >
          <svg v-if="masked" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16">
            <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
            <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
            <path d="M14.12 14.12a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/>
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
          </svg>
        </button>
        <button class="header-btn icon-btn" @click="emit('toggle-theme')" :title="isDark ? '切换到浅色模式' : '切换到深色模式'">
          <svg v-if="isDark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16">
            <circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="16" height="16">
            <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
          </svg>
        </button>
      </div>
      <div class="header-actions">
        <button
          class="header-btn primary"
          :disabled="scanning"
          title="在局域网里搜索还没加入面板的板子"
          @click="emit('scan')"
        >
          <span v-if="scanning" class="spinner" style="width:13px;height:13px;border-width:2px;margin-right:6px;"></span>
          {{ scanning ? '搜索中...' : '找板子' }}
        </button>
        <button
          class="header-btn"
          :disabled="loading"
          title="重新读取当前页面的数据"
          @click="emit('refresh')"
        >刷新数据</button>
        <button class="header-btn logout" @click="emit('logout')">退出</button>
      </div>
    </div>
  </header>
</template>

<script setup>
import { useRoute, useRouter } from 'vue-router'
import { usePrivacy } from '../stores/privacy'

defineProps({
  loading: { type: Boolean, default: false },
  scanning: { type: Boolean, default: false },
  isDark: { type: Boolean, default: false }
})

const emit = defineEmits(['scan', 'refresh', 'logout', 'toggle-theme', 'open-settings'])
const route = useRoute()
const router = useRouter()
const { masked, toggle } = usePrivacy()
const appVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '6.0.0'
const buildTime = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : ''
const gitSha = typeof __GIT_SHA__ !== 'undefined' ? __GIT_SHA__ : ''
const buildTag = gitSha || buildTime
const buildTooltip = `版本 v${appVersion}${buildTime ? ' · 构建于 ' + buildTime : ''}${gitSha ? ' · ' + gitSha : ''}`
</script>

<style scoped>
.header-icons,
.header-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.logo-img {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  flex-shrink: 0;
}
.header-title {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.ver-pill {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
  line-height: 1;
  color: var(--text-muted);
  background: var(--bg-track);
  padding: 3px 6px;
  border-radius: 5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.header-nav {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px;
  background: var(--bg-track);
  border-radius: 999px;
}
.nav-link {
  height: 26px;
  background: transparent;
  color: var(--text-muted);
  border: 0;
  border-radius: 999px;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 400;
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--transition), background-color var(--transition);
}
.nav-link:hover:not(.active) {
  color: var(--text-primary);
}
.nav-link.active {
  color: var(--text-primary);
  background: var(--bg-card);
  font-weight: 500;
}
:global(.dark-theme) .nav-link.active {
  background: #27272c;
  color: #ffffff;
}
.nav-link:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.header-btn.privacy-on {
  color: var(--warning);
  background: var(--warning-glow);
  border-color: color-mix(in srgb, var(--warning) 30%, transparent);
}
@media (max-width: 640px) {
  .header-nav {
    order: 2;
    flex: 1 0 100%;
    margin: 0;
    justify-content: space-between;
    overflow-x: auto;
  }
  .nav-link { flex: 1 0 auto; padding: 0 10px; }
}
</style>
