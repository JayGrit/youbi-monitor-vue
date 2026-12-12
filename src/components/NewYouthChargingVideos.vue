<script setup>
import { onMounted, ref, watch } from 'vue'
import { requestJson } from '../api/http'

const base = import.meta.env.BASE_URL
const decision = ref('pending')
const page = ref(0)
const items = ref([])
const selected = ref('')
const subtitles = ref(null)
const amount = ref(18)
const tiers = ref([])
const error = ref('')
const loading = ref(false)

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    items.value = await requestJson(`${base}api/newyouth/charging-videos?${new URLSearchParams({ decision: decision.value, page: page.value })}`)
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function inspect(item) {
  selected.value = item.taskId
  subtitles.value = null
  tiers.value = []
  error.value = ''
  try {
    const result = await requestJson(`${base}api/newyouth/charging-videos/${encodeURIComponent(item.taskId)}/subtitles`)
    if (selected.value !== item.taskId) return
    subtitles.value = result
    const query = new URLSearchParams({ taskId: item.taskId })
    const response = await requestJson(`${base}distributor-api/podcasts/charging-conversion/tiers?${query}`)
    if (selected.value !== item.taskId) return
    tiers.value = response.tiers || []
    if (tiers.value.length) amount.value = tiers.value[0]
  } catch (err) {
    error.value = err.message
  }
}

async function act(item, action) {
  const convert = action === 'charging-conversion'
  if (action !== 'retry' && !window.confirm(convert
    ? `将「${item.title}」转为 ${amount.value} 元充电视频，并更换文稿动态？`
    : `确认「${item.title}」以后保持免费？确认后无法改为充电。`)) return
  loading.value = true
  error.value = ''
  const path = action === 'retry' ? `tasks/${encodeURIComponent(item.conversionId)}/retry`
    : `podcasts/${encodeURIComponent(item.taskId)}/${action}`
  try {
    await requestJson(`${base}distributor-api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(convert ? { amountYuan: amount.value } : {}),
    })
    await refresh()
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

function time(ms) {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

watch(decision, () => {
  page.value = 0
  selected.value = ''
  refresh()
})
onMounted(refresh)
</script>

<template>
  <section class="ny-card">
    <header>
      <h2>已发表视频充电处理</h2>
      <select v-model="decision" aria-label="充电决策" :disabled="loading">
        <option value="pending">待处理</option>
        <option value="free">明确不充电</option>
        <option value="charged">已充电</option>
      </select>
      <button type="button" :disabled="loading" @click="refresh">刷新</button>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="!loading && !items.length">当前没有稿件</p>
    <ul>
      <li v-for="item in items" :key="item.taskId">
        <button type="button" :aria-expanded="selected === item.taskId" @click="inspect(item)">{{ item.title }}</button>
        <span v-if="item.amountYuan && decision === 'charged'">{{ item.amountYuan }} 元</span>
        <span v-if="item.status === 'ready' || item.status === 'pending'">排队中</span>
        <span v-else-if="item.status === 'running'">转换中</span>
        <span v-else-if="item.status === 'failed'">{{ decision === 'charged' ? '旧动态待清理' : '转换失败' }} {{ item.error }}</span>
        <span v-if="item.blocked">{{ item.blocked }}</span>
        <button v-if="item.status === 'failed'" type="button" :disabled="loading" @click="act(item, 'retry')">重试</button>
        <div v-if="selected === item.taskId">
          <p v-if="subtitles === null">读取中文字幕</p>
          <p v-else-if="!subtitles.length || subtitles.some(cue => !cue.text.trim())">中文字幕缺失或不完整</p>
          <div v-if="subtitles?.length" class="charging-subtitles">
            <p v-for="(cue, index) in subtitles" :key="index">{{ time(cue.startMs) }} {{ cue.text }}</p>
          </div>
          <div v-if="decision === 'pending' && !item.conversionId && !item.blocked">
            <button type="button" :disabled="loading" @click="act(item, 'keep-free')">明确不充电</button>
            <select v-if="tiers.length" v-model.number="amount" aria-label="充电档位" :disabled="loading">
              <option v-for="tier in tiers" :key="tier" :value="tier">{{ tier }} 元</option>
            </select>
            <button v-if="tiers.length" type="button" :disabled="loading" @click="act(item, 'charging-conversion')">转为充电</button>
          </div>
        </div>
      </li>
    </ul>
    <button type="button" :disabled="loading || page === 0" @click="page--; refresh()">上一页</button>
    <button type="button" :disabled="loading || items.length < 20" @click="page++; refresh()">下一页</button>
  </section>
</template>

<style scoped>
.charging-subtitles {
  max-height: 22rem;
  overflow: auto;
}
</style>
