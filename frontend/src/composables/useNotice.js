import { formatApiError } from '../api/client'
import { useNoticeStore } from '../stores'

// Thin adapter over the notice Pinia store plus the error-message extractor
// that converts axios / backend errors into user-friendly Chinese messages.
export function useNotice() {
  const noticeStore = useNoticeStore()
  const setNotice = (text, type = 'info') => noticeStore.set(text, type)
  const clearNotice = () => noticeStore.clear()
  const errText = (e, fallback) => formatApiError(e, fallback)
  return { setNotice, clearNotice, errText }
}
