<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { requestJson } from '../../api/http'
import { submitNewYouthPodcast } from '../../api/newYouth'
import { normalizeResourceUrl } from '../../utils/media'

const props = defineProps({
  taskId: { type: String, default: '' },
  manual: { type: Boolean, default: false },
  taskStatus: { type: String, default: '' },
  gateStatus: { type: String, default: '' },
  review: { type: Object, default: null },
})
const emit = defineEmits(['released'])
const record = ref(null)
const lines = ref(['', '', ''])
const error = ref('')
const saving = ref(false)
const sourceUrl = ref('')
const editing = ref(false)
const coverFailed = ref(false)
const headings = ['开头', '中段', '结尾']
const outline = ref({})
const activeSection = ref(null)
const outlineEditor = ref(null)

async function editSection(heading) {
  activeSection.value = heading
  await nextTick()
  outlineEditor.value?.[0]?.focus()
}
const argumentSections = computed(() => headings.map(heading => ({
  heading,
  text: outline.value[heading],
})))
const titleLines = computed(() => lines.value.map(line => line.trim()).filter(Boolean))
const titleLineDifference = computed(() => {
  if (titleLines.value.length < 2) return 0
  const lengths = titleLines.value.map(line => Array.from(line).length)
  return Math.max(...lengths) - Math.min(...lengths)
})
const titleLengthError = computed(() =>
  (!props.manual || !sourceUrl.value) && titleLineDifference.value > 4
    ? '标题最长行与最短行最多相差 4 个字符（含标点）'
    : '')
const filledSections = computed(() => headings.filter(heading => outline.value[heading]?.trim()).length)
const canEdit = computed(() => !saving.value
  && (props.manual || (record.value?.status === 'pending' && !record.value.podcastId)))
const canSubmit = computed(() => {
  if (!canEdit.value || titleLengthError.value) return false
  if (props.manual) {
    return Boolean(sourceUrl.value) || (titleLines.value.length >= 2
      && (filledSections.value === 0 || filledSections.value === headings.length))
  }
  return titleLines.value.length >= 2 && (!record.value?.inPlace || filledSections.value === headings.length)
})
const cover = computed(() => normalizeResourceUrl(record.value?.originalCover || ''))
const endpoint = `${import.meta.env.BASE_URL}distributor-api/tasks/${encodeURIComponent(props.taskId)}/podcast-title-release`

function applyRecord(row) {
  if (record.value?.podcastId && !row.podcastId) return
  if (record.value?.originalCover !== row.originalCover) coverFailed.value = false
  record.value = row
  if (!editing.value || row.podcastId) {
    outline.value = { ...row.argumentStructure }
    const result = (row.approvedTitle || row.generatedTitle || '').split(/\r?\n|\\n/)
    lines.value = [result[0] || '', result[1] || '', result[2] || '']
  }
}

async function load() {
  try {
    applyRecord(await requestJson(endpoint))
    error.value = ''
  } catch (err) {
    error.value = err.message
  }
}

async function release() {
  if (!canSubmit.value) return
  saving.value = true
  error.value = ''
  try {
    if (props.manual) {
      if (sourceUrl.value) {
        const result = await submitNewYouthPodcast({ url: sourceUrl.value })
        sourceUrl.value = ''
        emit('released', '已提交原视频 · 投稿 #' + result.submission_id)
        return
      }
      const result = await submitNewYouthPodcast({
        titleLines: titleLines.value,
        argumentStructure: outline.value,
      })
      lines.value = ['', '', '']
      outline.value = {}
      activeSection.value = null
      emit('released', '已提交准入 · podcast-' + result.podcast_id)
      return
    }
    const approvedTitle = titleLines.value.join('\n')
    const payload = { titleLines: titleLines.value }
    if (record.value.inPlace) payload.argumentStructure = outline.value
    const result = await requestJson(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    record.value = {
      ...record.value,
      approvedTitle,
      podcastId: result.podcastId,
      argumentStructure: payload.argumentStructure || record.value.argumentStructure,
    }
    lines.value = [...approvedTitle.split('\n'), ''].slice(0, 3)
    editing.value = false
    emit('released', result.podcastId)
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}

watch(() => props.review, row => {
  if (row) applyRecord(row)
}, { immediate: true })

watch([() => props.taskStatus, () => props.gateStatus], () => {
  if (!props.manual && !props.review) void load()
}, { immediate: true })
</script>

<template>
  <form
    v-if="manual || record?.status === 'pending' || record?.generatedTitle || record?.podcastId || error"
    class="title-review"
    @submit.prevent="release"
  >
    <header class="review-header">
      <h3>{{ manual ? '新建播客投稿' : record?.originalTitle || '—' }}</h3>
      <span v-if="record?.podcastId" class="review-status" role="status">{{ record.inPlace ? '已确认，开始制作' : `已提交准入 · podcast-${record.podcastId}` }}</span>
      <button v-else type="submit" class="review-button" :disabled="!canSubmit">
        {{ saving ? '提交中…' : record?.inPlace ? '确认并开始制作' : '准入' }}
      </button>
    </header>

    <label v-if="manual" class="review-inputs">
      原视频链接（可选）
      <input v-model.trim="sourceUrl" type="text" inputmode="url"
        placeholder="粘贴原视频链接，或在下方填写标题" :disabled="saving" />
    </label>
    <div v-if="!manual || !sourceUrl" class="review-body" :class="{ 'manual-review-body': manual }">
      <img v-if="!manual && cover && !coverFailed" class="review-cover" :src="cover" alt="原视频封面" @error="coverFailed = true" />
      <div v-else-if="!manual" class="review-cover cover-placeholder">原视频封面不可用</div>

      <div class="review-outline" role="group" aria-label="三段论">
        <template v-for="section in argumentSections" :key="section.heading">
          <textarea
            v-if="activeSection === section.heading && canEdit"
            v-model="outline[section.heading]"
            rows="4"
            :aria-label="section.heading"
            :placeholder="manual ? section.heading : ''"
            ref="outlineEditor"
            @input="editing = true"
            @blur="activeSection = null"
          />
          <button
            v-else-if="manual || (record?.inPlace && canEdit)"
            type="button"
            class="review-outline-edit"
            :aria-label="`编辑${section.heading}`"
            :disabled="!canEdit"
            @click="editSection(section.heading)"
          ><code>{{ section.text || (manual ? section.heading : '—') }}</code></button>
          <pre v-else :aria-label="section.heading"><code>{{ section.text || '—' }}</code></pre>
        </template>
      </div>

      <div class="review-inputs" role="group" aria-label="输出标题">
        <input
          v-for="(_, index) in lines"
          :key="index"
          v-model="lines[index]"
          type="text"
          :aria-label="`输出标题第 ${index + 1} 行`"
          :placeholder="manual ? `标题第 ${index + 1} 行` : index === 2 ? '可选' : ''"
          :disabled="!canEdit"
          :aria-invalid="Boolean(titleLengthError)"
          @input="editing = true"
        />
      </div>
    </div>
    <small v-if="manual && sourceUrl">原视频投稿后会下载音频并转写，生成的选题将在「话题准入」中等待确认。</small>
    <small v-else-if="manual">标题填写两到三行。三段论留空时，准入后根据标题自动生成。</small>
    <p v-if="canEdit && titleLengthError" class="review-error" role="alert">{{ titleLengthError }}</p>
    <p v-if="error" class="review-error" role="alert">{{ error }}</p>
  </form>
</template>

<style scoped>
.title-review {
  display: grid;
  gap: 16px;
  margin: 12px 0;
  padding: 18px;
  background: white;
  border: 1px solid #dbe3ef;
  border-radius: 12px;
}
.review-header {
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 16px;
}
.review-header h3 {
  min-width: 0;
  margin: 0;
  font-size: 19px;
  font-weight: 600;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.review-button {
  flex: none;
  border: 0;
  border-radius: 7px;
  padding: 8px 13px;
  background: #245bae;
  color: white;
  cursor: pointer;
}
.review-button:disabled { opacity: .55; cursor: default; }
.review-status { flex: none; max-width: 45%; overflow-wrap: anywhere; }
.review-body {
  display: grid;
  grid-template-columns: minmax(0, 21fr) minmax(0, 60fr) minmax(0, 19fr);
  align-items: start;
  gap: 16px;
}
.manual-review-body { grid-template-columns: minmax(0, 60fr) minmax(0, 19fr); }
.review-cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  object-fit: cover;
}
.cover-placeholder {
  display: grid;
  place-items: center;
  background: #f3f6fa;
  color: #617189;
  font-size: 13px;
  text-align: center;
}
.review-outline, .review-inputs { display: grid; gap: 8px; min-width: 0; }
.review-outline pre, .review-outline-edit, .review-outline textarea {
  margin: 0;
  padding: 9px 12px;
  border: 1px solid #e1e7f0;
  border-radius: 7px;
  background: #f3f6fa;
  color: #253650;
  font-size: 13px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.review-outline code { font-family: ui-monospace, monospace; }
.review-outline-edit, .review-outline textarea { text-align: left; width: 100%; box-sizing: border-box; }
.review-outline-edit { cursor: text; }
.review-inputs input {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  border: 1px solid #becddd;
  border-radius: 6px;
  padding: 8px 10px;
  font: inherit;
  background: #fff;
  color: #16243b;
}
.review-inputs input:focus-visible { outline: 2px solid #3269b6; outline-offset: 1px; }
.review-error { margin: 0; color: #a42b31; }
@media (max-width: 760px) {
  .review-body { grid-template-columns: 1fr; }
  .review-cover, .review-inputs { max-width: 320px; }
}
</style>
