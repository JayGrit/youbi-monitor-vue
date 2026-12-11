<script setup>
import { computed, ref, watch } from 'vue'
import { normalizeResourceUrl } from '../../../utils/media'

const props = defineProps({
  context: { type: Object, required: true },
})

const nodes = computed(() => props.context.selectedTaskProgress?.routeNodes || [])
const status = computed(() => nodes.value.find(
  node => node.stage === 'publisher' && node.subStage === props.context.subStage,
)?.status)
const metadataSucceeded = computed(() => nodes.value.some(
  node => node.stage === 'downloader' && node.subStage === 'metadata' && node.status === 'success',
))
const platformSubtitles = computed(() => {
  if (!metadataSucceeded.value) return []
  const rows = props.context.stageTableRows(props.context.stage, 'product_literature_preview_subtitle')
  return rows.filter(row => row.txt_url).map(row => ({
    language: row.language,
    label: row.language === 'zh' ? '中文' : '英文',
    url: normalizeResourceUrl(row.txt_url),
  })).sort((left, right) => right.language.localeCompare(left.language))
})
const selectedLanguage = ref('')
const selectedSubtitle = computed(() =>
  platformSubtitles.value.find(row => row.language === selectedLanguage.value) || platformSubtitles.value[0],
)
const transcriptUrl = computed(() => {
  if (selectedSubtitle.value) return selectedSubtitle.value.url
  if (status.value !== 'success') return ''
  return normalizeResourceUrl(props.context.flow?.taskInfo?.source_transcript_txt_url)
})
const downloadName = computed(() =>
  selectedSubtitle.value ? `source_subtitle_${selectedSubtitle.value.language}.txt` : 'source_transcription.txt',
)
const text = ref('')
const loading = ref(false)
const error = ref('')
const retry = ref(0)

watch([transcriptUrl, retry], async ([url], _previous, onCleanup) => {
  text.value = ''
  error.value = ''
  loading.value = Boolean(url)
  if (!url) return
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-store' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const transcript = await response.text()
    if (!controller.signal.aborted) text.value = transcript
  } catch (cause) {
    if (!controller.signal.aborted) error.value = `转写文本加载失败（${cause.message}）`
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}, { immediate: true })
</script>

<template>
  <section class="literature-preview-text" aria-label="转写文本">
    <label v-if="platformSubtitles.length > 1">
      字幕语言
      <select :value="selectedSubtitle?.language" @change="selectedLanguage = $event.target.value">
        <option v-for="item in platformSubtitles" :key="item.language" :value="item.language">{{ item.label }}</option>
      </select>
    </label>
    <p v-if="selectedSubtitle">平台字幕 · {{ selectedSubtitle.label }}</p>
    <a v-if="transcriptUrl" :href="transcriptUrl" :download="downloadName">下载 TXT</a>
    <p v-if="loading" role="status">正在加载转写文本…</p>
    <template v-else-if="error">
      <p role="alert">{{ error }}</p>
      <button type="button" @click="retry += 1">重新加载</button>
    </template>
    <pre v-else-if="text">{{ text }}</pre>
    <p v-else-if="status === 'failed'">转写失败</p>
    <p v-else>暂无转写文本</p>
  </section>
</template>

<style scoped>
.literature-preview-text pre {
  max-height: 60vh;
  overflow: auto;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
  font: inherit;
}
</style>
