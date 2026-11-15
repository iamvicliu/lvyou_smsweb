import { api } from './client'

export function fetchKeepalive() { return api.get('/api/keepalive') }
export function saveKeepalive(deviceId, slot, payload) {
  return api.put(`/api/keepalive/${deviceId}/${slot}`, payload)
}

export async function loginApi(password) {
  const response = await api.post('/api/login', { username: 'admin', password })
  return response.data || {}
}

export function logoutApi() {
  return api.post('/api/logout')
}

export function healthApi() {
  return api.get('/api/health')
}

// FIX(P1#7): /api/devices and /api/numbers now always return a paginated
// {items, total, page, page_size, pages} envelope. The Array.isArray
// branches keep the SPA forward-compatible with older bundled backends.
//
// FIX(P2#7): real server-side pagination + filter. Callers pass page,
// pageSize, q, group; the backend (PR #8) applies the same field
// matching the old client-side filter did and returns just one page.
export async function fetchDevicesPage({ page = 1, pageSize = 100, q = '', group = '' } = {}) {
  const params = { page, page_size: pageSize }
  if (q) params.q = q
  if (group && group !== 'all') params.group = group
  const resp = await api.get('/api/devices', { params })
  const data = resp.data
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page: 1, pageSize: data.length, pages: 1 }
  }
  return {
    items: data.items || [],
    total: data.total || 0,
    onlineCount: data.online_count || 0,
    offlineCount: data.offline_count || 0,
    page: data.page || page,
    pageSize: data.page_size || pageSize,
    pages: data.pages || 0,
    latestFirmware: data.latest_firmware || '',
    unread: data.unread || { sms: 0, missed: 0 }
  }
}

export async function fetchNumbersPage({ page = 1, pageSize = 100, q = '', group = '' } = {}) {
  const params = { page, page_size: pageSize }
  if (q) params.q = q
  // FIX(P2#7, Devin Review #8): pass through the group filter so the
  // dashboard SIM count stays consistent with the (group-filtered)
  // device counts. Empty / "all" means no filter.
  if (group && group !== 'all') params.group = group
  const resp = await api.get('/api/numbers', { params })
  const data = resp.data
  if (Array.isArray(data)) {
    return { items: data, total: data.length, page: 1, pageSize: data.length, pages: 1 }
  }
  return {
    items: data.items || [],
    total: data.total || 0,
    page: data.page || page,
    pageSize: data.page_size || pageSize,
    pages: data.pages || 0
  }
}

export async function fetchDeviceGroups() {
  // /api/devices/groups was added in P2#7 so the dropdown can stay
  // accurate even when the visible page only shows a subset of devices.
  // Fall back to an empty list if the backend is older.
  try {
    const resp = await api.get('/api/devices/groups')
    return (resp.data && resp.data.items) || []
  } catch {
    return []
  }
}

export function startScan(payload) {
  return api.post('/api/scan/start', payload)
}

export function getScanStatus(scanId) {
  return api.get('/api/scan/status/' + scanId)
}

export function sendSms(payload) {
  return api.post('/api/sms/send-direct', payload)
}

// The board answers sendsms asynchronously; this polls the job the backend
// opened for that command to learn the real outcome.
export function fetchSmsJob(tid) {
  return api.get('/api/sms/jobs/' + encodeURIComponent(tid))
}

export function dialDevice(payload) {
  return api.post('/api/tel/dial', payload)
}

export async function fetchSmsHistory({ page = 1, pageSize = 30, q = '', direction = '', deviceId = 0 } = {}) {
  const params = { page, page_size: pageSize }
  if (q) params.q = q
  if (direction) params.direction = direction
  if (deviceId) params.device_id = deviceId
  const resp = await api.get('/api/messages/sms', { params })
  return resp.data || {}
}

export async function fetchCallHistory({ page = 1, pageSize = 30, q = '', direction = '', deviceId = 0 } = {}) {
  const params = { page, page_size: pageSize }
  if (q) params.q = q
  if (direction) params.direction = direction
  if (deviceId) params.device_id = deviceId
  const resp = await api.get('/api/messages/calls', { params })
  return resp.data || {}
}

export function refreshMessages(deviceId) {
  return api.post('/api/messages/refresh/' + deviceId)
}

export async function fetchSmsThreads({ page = 1, pageSize = 20, q = '', deviceId = 0 } = {}) {
  const params = { page, page_size: pageSize }
  if (q) params.q = q
  if (deviceId) params.device_id = deviceId
  const resp = await api.get('/api/messages/threads', { params })
  return resp.data || {}
}

export async function fetchSmsThread({ phone, deviceId = 0 }) {
  const params = { phone }
  if (deviceId) params.device_id = deviceId
  const resp = await api.get('/api/messages/thread', { params })
  return resp.data || {}
}

// Advance the badge cursor for one record type. Called when the page opens
// and on every auto refresh, so a badge only counts what arrived since the
// operator last looked at that table.
export function markRecordsSeen(kind) {
  return api.post('/api/messages/seen', { kind })
}

export function fetchNotifySettings() {
  return api.get('/api/messages/notify')
}

export function saveNotifySettings(payload) {
  return api.post('/api/messages/notify', payload)
}

export function setDeviceAlias(deviceId, alias) {
  return api.post('/api/devices/' + deviceId + '/alias', { alias })
}

export function setDeviceGroup(deviceId, group) {
  return api.post('/api/devices/' + deviceId + '/group', { group })
}

export function moveDevice(deviceId, payload) {
  return api.post('/api/devices/' + deviceId + '/move', payload)
}

export function reorderDevices(ids) {
  return api.post('/api/devices/reorder', { ids })
}

export function deleteDeviceById(deviceId) {
  return api.delete('/api/devices/' + deviceId)
}

// Point the boards at this panel's /webhook and turn on the 402/5xx/6xx
// report codes, so SMS results and call events actually reach the dashboard.
export function setupDevicePush(deviceIds) {
  return api.post('/api/devices/push/setup', { device_ids: deviceIds })
}

export function checkOtaBatch(deviceIds) {
  return api.post('/api/devices/batch/ota/check', { device_ids: deviceIds })
}

export function upgradeOtaBatch(deviceIds) {
  return api.post('/api/devices/batch/ota/upgrade', { device_ids: deviceIds })
}

export function readDeviceConfigs(deviceIds) {
  return api.post('/api/devices/batch/config/read', { device_ids: deviceIds })
}

export function previewDeviceConfig(payload) {
  return api.post('/api/devices/batch/config/preview', payload)
}

export function previewConfigPreset(deviceIds, preset) {
  return api.post('/api/devices/batch/config/preset/preview', { device_ids: deviceIds, preset })
}

export function writeDeviceConfig(payload) {
  return api.post('/api/devices/batch/config/write', payload)
}

export function writeConfigPreset(deviceIds, preset) {
  return api.post('/api/devices/batch/config/preset/write', { device_ids: deviceIds, preset })
}

export function previewWifiBatch(payload) {
  return api.post('/api/devices/batch/wifi/preview', payload)
}

export function applyWifiBatch(payload) {
  return api.post('/api/devices/batch/wifi', payload)
}

export function batchDeleteDevices(deviceIds) {
  return api.post('/api/devices/batch/delete', { device_ids: deviceIds })
}

export function fetchDeviceDetail(deviceId) {
  return api.get('/api/devices/' + deviceId + '/detail')
}

export function saveDeviceSim(deviceId, payload) {
  return api.post('/api/devices/' + deviceId + '/sim', payload)
}

// Batch per-slot controls. Networking on/off for several boards at once; the
// backend keeps going when one board fails and reports each slot separately.
export function batchControlSlots(payload) {
  return api.post('/api/devices/slot-control/batch', payload)
}

// Rotate the board admin password on several boards; the panel's stored copy
// is updated in the same request so the boards stay reachable.
export function batchBoardPassword(deviceIds, newPassword) {
  return api.post('/api/devices/passwords/batch', {
    device_ids: deviceIds,
    new_password: newPassword
  })
}

// Per-slot auto-answer policy. Reading it tells the operator whether the board
// will pick up a ringing call before they can; writing mode 0 hands the call to
// the panel and remembers the previous mode for a one-click restore.
export function fetchAnswerMode(deviceId) {
  return api.get('/api/devices/' + deviceId + '/answer-mode')
}

export function setAnswerMode(deviceId, slot, mode) {
  return api.post('/api/devices/' + deviceId + '/answer-mode', { slot, mode })
}

// ── panel-wide settings ──────────────────────────────────────────────────────
export function getDeviceCredentialSetting() {
  return api.get('/api/settings/device')
}

export function saveDeviceCredentialSetting(payload) {
  return api.post('/api/settings/device', payload)
}

export function probeDeviceCredential(payload) {
  return api.post('/api/settings/device/probe', payload)
}

// ── 209 SIM guard ───────────────────────────────────────────────────────────
export function fetchSimGuard() {
  return api.get('/api/settings/sim-guard')
}

export function saveSimGuard(enabled) {
  return api.post('/api/settings/sim-guard', { enabled })
}

export function saveSimGuardMute(devId, muted) {
  return api.post('/api/settings/sim-guard/mute', { devId, muted })
}

// ── call recordings ─────────────────────────────────────────────────────────
export function fetchRecordingConfig() {
  return api.get('/api/recordings/config')
}

export function setupRecordings(deviceIds) {
  return api.post('/api/recordings/setup', { device_ids: deviceIds })
}

export function rotateRecordingToken() {
  return api.post('/api/recordings/token')
}

export function fetchRecordingsPage({ page = 1, pageSize = 30, q = '', deviceId = 0 } = {}) {
  return api.get('/api/recordings', {
    params: { page, page_size: pageSize, q, device_id: deviceId }
  })
}

export function deleteRecording(id) {
  return api.delete('/api/recordings/' + id)
}

export function recordingAudioUrl(id) {
  return '/api/recordings/' + id + '/audio'
}

export function recordingDownloadUrl(id) {
  return '/api/recordings/' + id + '/download'
}

export function fetchAnswerConfig() {
  return api.get('/api/recordings/answer')
}

export function saveAnswerConfig(payload) {
  return api.post('/api/recordings/answer', payload)
}

export function fetchAutoRecord() {
  return api.get('/api/settings/auto-record')
}

export function saveAutoRecord(payload) {
  return api.post('/api/settings/auto-record', payload)
}

// ── board health / operational controls ─────────────────────────────────────
export function fetchDeviceHealth(deviceId) {
  return api.get('/api/devices/' + deviceId + '/health').then(r => r.data)
}

export function rebootDevice(deviceId, delay = 5) {
  return api.post('/api/devices/' + deviceId + '/reboot', { delay }).then(r => r.data)
}

export function saveDailyRestart(deviceId, enabled, hour) {
  return api.post('/api/devices/' + deviceId + '/daily-restart', { enabled, hour }).then(r => r.data)
}

export function controlSimSlot(deviceId, slot, action, enabled = null) {
  return api.post('/api/devices/' + deviceId + '/slot-control', { slot, action, enabled }).then(r => r.data)
}

// ── live call takeover ──────────────────────────────────────────────────────
export function fetchLiveCalls() {
  return api.get('/api/tel/live').then(r => r.data)
}

export function controlPhone(payload) {
  return api.post('/api/tel/control', payload).then(r => r.data)
}

// ── fleet overview / push health ────────────────────────────────────────────
export function fetchOverview() {
  return api.get('/api/overview').then(r => r.data)
}

export function fetchNotifyHealth(hours = 24) {
  return api.get('/api/notify/health', { params: { hours } }).then(r => r.data)
}

export function retryNotify() {
  return api.post('/api/notify/retry').then(r => r.data)
}

// ── address book ────────────────────────────────────────────────────────────
// Stored server-side (contacts / contact_phones) so a number typed on one
// browser is still there on another one, and so SMS/call rows can resolve a
// name instead of showing a bare number.
export function fetchContacts(q = '') {
  return api.get('/api/contacts', { params: q ? { q } : {} })
}

export function createContact(payload) {
  return api.post('/api/contacts', payload)
}

export function updateContact(id, payload) {
  return api.put('/api/contacts/' + id, payload)
}

export function deleteContact(id) {
  return api.delete('/api/contacts/' + id)
}

export function setContactFavorite(id, favorite) {
  return api.post('/api/contacts/' + id + '/favorite', { favorite })
}
