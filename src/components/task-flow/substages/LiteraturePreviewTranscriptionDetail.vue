<script setup>
import { computed, ref, watch } from 'vue'
import { normalizeResourceUrl } from '../../../utils/media'

const props = defineProps({
  context: { type: Object, required: true },
})

const status = computed(() => props.context.selectedTaskProgress?.routeNodes?.find(
  node => node.stage === 'publisher' && node.subStage === props.context.subStage,
)?.status)
const transcriptUrl = computed(() => {
  if (status.value !== 'success') return ''
  return normalizeResourceUrl(props.context.flow?.taskInfo?.source_transcript_txt_url)
})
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
    <a v-if="transcriptUrl" :href="transcriptUrl" download="source_transcription.txt">下载 TXT</a>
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
