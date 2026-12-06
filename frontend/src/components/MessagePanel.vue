<template>
  <div :class="['sms-section', { 'is-stacked': stacked }]">
    <div class="section-header">
      <h2>消息发送</h2>
      <div class="mode-tabs">
        <button :class="['mode-tab', { active: mode === 'sms' }]" @click="emit('update:mode', 'sms')">短信</button>
        <button :class="['mode-tab', { active: mode === 'dial' }]" @click="emit('update:mode', 'dial')">拨号</button>
      </div>
    </div>

    <div v-show="mode === 'sms'" class="send-form">
      <div class="sender-cell">
        <SenderSelect :numbers="numbers" :value="sender" @update:value="emit('update:sender', $event)" />
      </div>
      <div class="number-cell">
        <PhoneInput
          :value="toPhone"
          :phones="savedPhones"
          :entries="contactEntries"
          list-id="saved-phone-list"
          placeholder="收件人号码，发过一次就会记住"
          @update:value="emit('update:toPhone', $event)"
        />
      </div>
      <button class="btn-send" :disabled="loading || !sender || !toPhone || !content" @click="emit('send')">发送</button>
      <textarea :value="content" class="form-textarea" placeholder="短信内容..." rows="2" @input="emit('update:content', $event.target.value)"></textarea>
    </div>

    <div v-show="mode === 'dial'" class="send-form">
      <div class="sender-cell">
        <SenderSelect :numbers="numbers" :value="sender" @update:value="emit('update:sender', $event)" />
      </div>
      <div class="number-cell">
        <PhoneInput
          :value="dialPhone"
          :phones="savedPhones"
          :entries="contactEntries"
          list-id="saved-phone-list"
          placeholder="拨打的号码"
          @update:value="emit('update:dialPhone', $event)"
        />
      </div>
      <button class="btn-send" :disabled="loading || !sender || !dialPhone" @click="emit('dial')">拨号</button>
      <textarea :value="ttsText" class="form-textarea" placeholder="TTS内容（可选）..." rows="2" @input="emit('update:ttsText', $event.target.value)"></textarea>
    </div>

    <datalist id="saved-phone-list">
      <option
        v-for="entry in contactEntries"
        :key="'c' + entry.phone"
        :value="entry.phone"
        :label="entry.name"
      ></option>
      <option v-for="phone in savedPhones" :key="phone" :value="phone"></option>
    </datalist>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import SenderSelect from './SenderSelect.vue'
import PhoneInput from './PhoneInput.vue'
import { usePhonebook } from '../composables/usePhonebook'
import { useContactsStore } from '../stores/contacts'

defineProps({
  mode: { type: String, default: 'sms' },
  numbers: { type: Array, default: () => [] },
  sender: { type: String, default: '' },
  toPhone: { type: String, default: '' },
  content: { type: String, default: '' },
  dialPhone: { type: String, default: '' },
  ttsText: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  // Right-column variant: the form stacks instead of running three across.
  stacked: { type: Boolean, default: false }
})

const emit = defineEmits([
  'update:mode',
  'update:sender',
  'update:toPhone',
  'update:content',
  'update:dialPhone',
  'update:ttsText',
  'send',
  'dial'
])

const { savedPhones } = usePhonebook()
const contactsStore = useContactsStore()
const contactEntries = computed(() => contactsStore.entries)
</script>

<style scoped>
/* Two rows: picker + recipient + send on top, message body underneath. */
.send-form {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) auto;
  gap: 8px;
  align-items: center;
}
.sms-section.is-stacked .send-form { grid-template-columns: minmax(0, 1fr); }
.sms-section.is-stacked .number-cell .phone-field { min-width: 0; }
.sms-section.is-stacked .number-cell { flex-direction: column; align-items: stretch; }
.sms-section.is-stacked .send-form .form-textarea { order: 3; }
.sms-section.is-stacked .btn-send { order: 4; width: 100%; }
/* The card field holds a number plus a free-text remark ("…电信抖音卡"), which
   never fits two-across in a 340px rail: one full-width row per card. */
.sms-section.is-stacked .sender-picker { flex-direction: column; align-items: stretch; gap: 8px; }
.sms-section.is-stacked :deep(.slot-chips) { width: 100%; flex-direction: column; gap: 6px; }
.sms-section.is-stacked :deep(.slot-chip) {
  width: 100%;
  flex: none;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
}
.sms-section.is-stacked :deep(.chip-name) { flex: none; }
.sms-section.is-stacked :deep(.chip-num) { flex: 1; min-width: 0; max-width: 100%; }
.sender-cell { min-width: 0; }
.number-cell { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.number-cell .phone-field { flex: 1; min-width: 170px; }
.number-cell .form-input { padding: 9px 12px; }
.btn-send {
  height: 36px;
  padding: 0 20px;
  border: none;
  border-radius: var(--radius-sm);
  background: var(--primary);
  color: var(--primary-fg);
  font-weight: 500;
  font-size: 13px;
  cursor: pointer;
  transition: background-color var(--transition), opacity var(--transition);
}
.btn-send:hover:not(:disabled) { background: var(--primary-dark); }
.btn-send:disabled { opacity: 0.4; cursor: not-allowed; }
.form-textarea {
  grid-column: 1 / -1;
  width: 100%;
  min-height: 52px;
  background: var(--bg-card);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 8px 12px;
  color: var(--text-primary);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.5;
  resize: vertical;
  outline: none;
  transition: border-color var(--transition), box-shadow var(--transition);
}
.form-textarea:focus { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-glow); }
@media (max-width: 720px) {
  .send-form { grid-template-columns: 1fr; }
  /* Single column: keep the button after the body text, not between the
     number field and the message. */
  .send-form .form-textarea { order: 3; }
  .btn-send { order: 4; width: 100%; }
}
</style>
