import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

function getGitSha() {
  if (process.env.GIT_SHA) return String(process.env.GIT_SHA).slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}

function getBeijingBuildTime() {
  const now = new Date()
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(now)
  const pick = type => (parts.find(p => p.type === type) || {}).value || ''
  return `${pick('month')}-${pick('day')} ${pick('hour')}:${pick('minute')}`
}

const APP_VERSION = process.env.APP_VERSION || '6.0.0'
const BUILD_TIME = getBeijingBuildTime()
const GIT_SHA = getGitSha()

export default defineConfig({
  plugins: [vue()],
  base: '/static/',
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __BUILD_TIME__: JSON.stringify(BUILD_TIME),
    __GIT_SHA__: JSON.stringify(GIT_SHA)
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
})
