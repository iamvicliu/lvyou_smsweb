import axios from 'axios'

// FIX(P2#1): withCredentials lets the browser attach our httpOnly auth
// cookie on cross-origin requests when BMALLOWORIGINS is configured.
// Same-origin (localhost-served-SPA) calls work either way, but having
// the flag set unconditionally keeps the dev/prod CORS shape identical.
export const api = axios.create({ baseURL: '', withCredentials: true })

// FIX(P2#1): kept exported for backwards-compat with any code that still
// imports these names. The cookie migration drops sessionStorage as the
// auth boundary -- the constants are now only used to clean up legacy
// keys left over from older builds.
export const TOKEN_KEY = 'board_mgr_token'
export const TOKEN_EXPIRES_KEY = 'board_mgr_token_expires'
export const CSRF_COOKIE_NAME = 'board_mgr_csrf'
export const CSRF_HEADER_NAME = 'X-CSRF-Token'

export function setToken(_token) {
  // No-op after the cookie migration. The browser handles Set-Cookie on
  // /api/login and we never see the auth token in JS again.
}

export function clearToken() {
  // No-op after the cookie migration. Logout clears cookies server-side.
}

function _readCookie(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const m = document.cookie.match(new RegExp('(?:^|; )' + escaped + '=([^;]*)'))
  return m ? decodeURIComponent(m[1]) : ''
}

const _CSRF_SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

const _TECH_ERROR_RE = /(?:Traceback|Exception|Error:|status code|ref:\s*[0-9a-f]+|<!DOCTYPE|<html|ECONN|ETIMEDOUT|ENOTFOUND|Network Error)/i
const _ZH_CHAR_RE = /[\u4e00-\u9fa5]/

function _isReadableChinese(text) {
  if (typeof text !== 'string') return false
  const trimmed = text.trim()
  if (!trimmed || trimmed.length > 200) return false
  return _ZH_CHAR_RE.test(trimmed) && !_TECH_ERROR_RE.test(trimmed)
}

/**
 * 将 Axios / 后端异常转换为普通人可读的中文提示，屏蔽 5xx、Network Error 与技术堆栈。
 */
export function formatApiError(error, fallback = '操作失败，请稍后重试') {
  if (!error) return fallback
  if (typeof error === 'string') {
    return _isReadableChinese(error) ? error.trim() : fallback
  }

  const response = error.response
  if (!response) {
    const rawMsg = String(error.message || '')
    if (error.code === 'ECONNABORTED' || /timeout/i.test(rawMsg)) {
      return '请求超时，请稍后重试'
    }
    return '网络连接失败，请检查服务是否正常运行'
  }

  const status = response.status
  const data = response.data
  const rawDetail = data && typeof data === 'object' ? data.detail : null

  if (status >= 500) {
    if (status === 502 || status === 503) return '服务暂时不可用，请稍后重试'
    if (status === 504) return '服务响应超时，请稍后重试'
    return '服务暂时异常，请稍后重试'
  }

  if (status === 401) {
    return _isReadableChinese(rawDetail) ? rawDetail.trim() : '登录已失效，请重新登录'
  }
  if (status === 403) {
    return _isReadableChinese(rawDetail) ? rawDetail.trim() : '没有操作权限，请刷新页面重试'
  }
  if (status === 404) {
    return _isReadableChinese(rawDetail) ? rawDetail.trim() : '请求的内容不存在'
  }
  if (status === 429) {
    return _isReadableChinese(rawDetail) ? rawDetail.trim() : '操作过于频繁，请稍后再试'
  }

  if (Array.isArray(rawDetail)) {
    return '输入内容格式有误，请检查后重试'
  }
  if (_isReadableChinese(rawDetail)) {
    return rawDetail.trim()
  }
  if (_isReadableChinese(error.friendlyMessage)) {
    return error.friendlyMessage.trim()
  }
  return fallback
}

api.interceptors.request.use((config) => {
  const method = (config.method || 'get').toUpperCase()
  if (_CSRF_SAFE_METHODS.has(method)) return config
  const csrf = _readCookie(CSRF_COOKIE_NAME)
  if (csrf) {
    config.headers = config.headers || {}
    config.headers[CSRF_HEADER_NAME] = csrf
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error && error.response && error.response.status
    const rawDetail = error && error.response && error.response.data && error.response.data.detail
    const url = error && error.config && error.config.url
    const method = error && error.config && error.config.method
    // 原始错误详情仅输出到控制台供排查，不直接展示给用户
    console.warn('[API Error]', {
      method: method ? String(method).toUpperCase() : undefined,
      url,
      status,
      detail: rawDetail,
      message: error && error.message
    })

    const friendly = formatApiError(error)
    if (error && typeof error === 'object') {
      error.friendlyMessage = friendly
      error.message = friendly
      if (error.response && error.response.data && typeof error.response.data === 'object') {
        if (status >= 500 || !_isReadableChinese(error.response.data.detail)) {
          error.response.data.detail = friendly
        }
      }
    }
    return Promise.reject(error)
  }
)
