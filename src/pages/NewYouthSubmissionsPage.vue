<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import NewYouthChargingVideos from '../components/NewYouthChargingVideos.vue'
import PodcastTitleRelease from '../components/task-flow/PodcastTitleRelease.vue'
import { loadPendingPodcastTitleReleases, loadPendingNewYouthUploads, loadScheduledNewYouthUploads, releaseNewYouthUpload, scheduleNewYouthUpload, cancelNewYouthUploadSchedule, saveNewYouthChargingVideo } from '../api/newYouth'
import { normalizeResourceUrl } from '../utils/media'

const props = defineProps({ topic: { type: String, required: true } })
const loading = ref(false)

function draftExpiryLabel(expiresAt) {
  const remaining = Date.parse(expiresAt) - clockNow.value
  if (!Number.isFinite(remaining)) return ''
  if (remaining <= 0) return '草稿已过期'
  const days = Math.floor(remaining / 86400000)
  return days ? `还有 ${days} 天过期` : '不到 1 天过期'
}

const pendingTitleReviews = ref([])
const titleReviewsError = ref('')
const titleReleaseStatus = ref('')
const manualSubmissionStatus = ref('')
let releasedDuringTitleRefresh = null
const pendingUploads = ref([])
const scheduledUploads = ref([])
const reviews = ref([])
const pendingReviews = computed(() => reviews.value.filter(item => !item.dispatchAtUtc))
const scheduledVideos = computed(() => [
  ...scheduledUploads.value.filter(item => !reviews.value.some(review => review.taskId === item.taskId)),
  ...reviews.value.filter(item => item.dispatchAtUtc).map(item => ({
    ...item, isReview: true, scheduleState: item.due ? 'waiting' : 'scheduled',
  })),
].sort((left, right) => Date.parse(left.dispatchAtUtc) - Date.parse(right.dispatchAtUtc)))
const uploadsError = ref('')
const publishingTaskId = ref('')
const editingTaskId = ref('')
const selectedSlot = ref('')
const chargingDialog = ref(null)
const chargingError = ref('')
const chargingTitle = ref('')
const chargingTaskId = ref('')
const chargingAmount = ref(18)

function editCharging(item) {
  chargingTaskId.value = item.taskId
  chargingTitle.value = item.title
  chargingAmount.value = item.chargingAmountYuan || 18
  chargingError.value = ''
  chargingDialog.value.showModal()
}

async function saveCharging() {
  if (!chargingTaskId.value || publishingTaskId.value) return
  publishingTaskId.value = chargingTaskId.value
  chargingError.value = ''
  try {
    const saved = await saveNewYouthChargingVideo(chargingTaskId.value, chargingAmount.value)
    for (const uploads of [pendingUploads, scheduledUploads]) {
      uploads.value = uploads.value.map(item => item.taskId === saved.taskId ? { ...item, ...saved } : item)
    }
    chargingDialog.value.close()
  } catch (err) {
    chargingError.value = err.message
  } finally {
    publishingTaskId.value = ''
  }
}

const clockNow = ref(Date.now())
let timer = null
let clockTimer = null

const shanghaiParts = date => Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric', day: 'numeric',
}).formatToParts(date).map(part => [part.type, Number(part.value)]))
const availableSlots = computed(() => {
  const { year, month, day } = shanghaiParts(new Date(clockNow.value))
  const slots = []
  for (let offset = 0; offset < 3; offset++) {
    const calendarDay = new Date(Date.UTC(year, month - 1, day + offset))
    const labelDay = `${calendarDay.getUTCFullYear()}-${String(calendarDay.getUTCMonth() + 1).padStart(2, '0')}-${String(calendarDay.getUTCDate()).padStart(2, '0')}`
    for (let hour = 0; hour < 24; hour++) {
      const utc = new Date(Date.UTC(year, month - 1, day + offset, hour - 8))
      if (utc.getTime() > clockNow.value) slots.push({ value: utc.toISOString(), label: `${labelDay} ${String(hour).padStart(2, '0')}:00` })
    }
  }
  return slots
})
const formatScheduled = value => value ? new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hour12: false,
}).format(new Date(value)) : '—'

async function refreshTitleReviews() {
  releasedDuringTitleRefresh = new Set()
  try {
    const payload = await loadPendingPodcastTitleReleases(props.topic)
    pendingTitleReviews.value = (payload.items || []).filter(item => !releasedDuringTitleRefresh.has(item.taskId))
    titleReviewsError.value = ''
  } catch (err) {
    titleReviewsError.value = err?.message || String(err)
  } finally {
    releasedDuringTitleRefresh = null
  }
}

function removeReleasedTitleReview(item, podcastId) {
  releasedDuringTitleRefresh?.add(item.taskId)
  pendingTitleReviews.value = pendingTitleReviews.value.filter(review => review.taskId !== item.taskId)
  titleReleaseStatus.value = item.inPlace ? `已确认，开始制作 · ${item.taskId}` : `已提交准入 · podcast-${podcastId}`
}

async function refresh() {
  if (loading.value) return
  loading.value = true
  try {
    const [uploads, scheduled] = await Promise.allSettled([
      loadPendingNewYouthUploads(props.topic),
      loadScheduledNewYouthUploads(props.topic),
      refreshTitleReviews(),
    ])
    if (uploads.status === 'fulfilled') {
      clockNow.value = Date.now()
      pendingUploads.value = uploads.value?.items || []
      reviews.value = (uploads.value?.reviews || []).filter(item => item.step === 'release' && !item.blockedReason)
      uploadsError.value = ''
    } else uploadsError.value = uploads.reason?.message || String(uploads.reason)
    if (scheduled.status === 'fulfilled') scheduledUploads.value = scheduled.value?.items || []
    else uploadsError.value = scheduled.reason?.message || String(scheduled.reason)
  } finally {
    loading.value = false
  }
}

function editSchedule(item) {
  clockNow.value = Date.now()
  editingTaskId.value = item.taskId
  selectedSlot.value = availableSlots.value.find(slot => Date.parse(slot.value) === Date.parse(item.dispatchAtUtc))?.value
    || availableSlots.value[0]?.value || ''
}

async function saveSchedule(taskId) {
  if (publishingTaskId.value || !selectedSlot.value) return
  publishingTaskId.value = taskId
  uploadsError.value = ''
  try {
    await scheduleNewYouthUpload(taskId, selectedSlot.value)
    editingTaskId.value = ''
    await refresh()
  } catch (err) {
    uploadsError.value = err?.message || String(err)
  } finally {
    publishingTaskId.value = ''
  }
}

async function cancelSchedule(taskId) {
  if (publishingTaskId.value) return
  publishingTaskId.value = taskId
  uploadsError.value = ''
  try {
    await cancelNewYouthUploadSchedule(taskId)
    editingTaskId.value = ''
    await refresh()
  } catch (err) {
    uploadsError.value = err?.message || String(err)
  } finally {
    publishingTaskId.value = ''
  }
}

async function publishUpload(taskId) {
  clockNow.value = Date.now()
  if (publishingTaskId.value) return
  publishingTaskId.value = taskId
  uploadsError.value = ''
  try {
    await releaseNewYouthUpload(taskId)
    await refresh()
  } catch (err) {
    uploadsError.value = err?.message || String(err)
  } finally {
    publishingTaskId.value = ''
  }
}

function refreshWhenVisible() {
  if (document.visibilityState === 'visible') void refresh()
}

onMounted(() => {
  void refresh()
  timer = window.setInterval(refreshWhenVisible, 5 * 60 * 1000)
  clockTimer = window.setInterval(() => { clockNow.value = Date.now() }, 30 * 1000)
  document.addEventListener('visibilitychange', refreshWhenVisible)
})
onUnmounted(() => {
  if (timer) window.clearInterval(timer)
  if (clockTimer) window.clearInterval(clockTimer)
  document.removeEventListener('visibilitychange', refreshWhenVisible)
})
</script>

<template>
  <div class="ny-page">
    <section class="ny-hero">
      <slot name="topic-switch" />
      <h1>新青年投稿</h1>
      <button type="button" class="ny-refresh" :disabled="loading" @click="refresh">{{ loading ? '更新中…' : '刷新数据' }}</button>
    </section>

    <section class="ny-card ny-pending-uploads">
      <div class="ny-card-heading">
        <div><h2>待发表视频</h2></div>
        <span class="ny-card-count">{{ pendingUploads.length }} 条</span>
      </div>
      <p v-if="uploadsError" class="ny-error" role="alert">{{ uploadsError }}</p>
      <p v-if="loading && !pendingUploads.length" class="ny-loading">正在读取投稿队列…</p>
      <p v-else-if="!pendingUploads.length" class="ny-pending-empty">暂无待放行视频</p>
      <ul v-else class="ny-pending-list">
        <li v-for="item in pendingUploads" :key="item.taskId" class="ny-pending-row">
          <img v-if="item.coverUrl" class="ny-pending-cover" :src="normalizeResourceUrl(item.coverUrl)" alt="" loading="lazy" />
          <div v-else class="ny-pending-cover ny-pending-cover-empty">无封面</div>
          <div class="ny-pending-title" :title="item.title">{{ item.title }} <small v-if="props.topic !== 'newyouth' && item.isChargingVideo">充电 · {{ item.chargingAmountYuan }} 元</small><small v-if="item.draftExpiresAtUtc" class="ny-draft-expiry">{{ draftExpiryLabel(item.draftExpiresAtUtc) }}</small></div>
          <div class="ny-pending-actions">
            <button type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="publishUpload(item.taskId)">
              {{ publishingTaskId === item.taskId ? '提交中…' : '放行发表' }}
            </button>
            <button v-if="props.topic !== 'newyouth' && item.supportsCharging" type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="editCharging(item)">{{ item.isChargingVideo ? '修改充电设置' : '设为充电视频' }}</button>
            <button type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="editSchedule(item)">定时发表</button>
          </div>
          <div v-if="editingTaskId === item.taskId" class="ny-schedule-editor">
            <select v-model="selectedSlot" aria-label="定时发表时间"><option v-for="slot in availableSlots" :key="slot.value" :value="slot.value">{{ slot.label }}</option></select>
            <button type="button" :disabled="!selectedSlot || Boolean(publishingTaskId)" @click="saveSchedule(item.taskId)">确认</button>
            <button type="button" @click="editingTaskId = ''">返回</button>
          </div>
        </li>
      </ul>
      <div class="ny-card-heading"><h2>待重投视频</h2><span class="ny-card-count">{{ pendingReviews.length }} 条</span></div>
      <p v-if="!pendingReviews.length" class="ny-pending-empty">暂无待重投视频</p>
      <ul v-else class="ny-pending-list">
        <li v-for="item in pendingReviews" :key="item.taskId" class="ny-pending-row">
          <img v-if="item.coverUrl" class="ny-pending-cover" :src="normalizeResourceUrl(item.coverUrl)" alt="" loading="lazy" />
          <div v-else class="ny-pending-cover ny-pending-cover-empty">无封面</div>
          <div class="ny-pending-title" :title="item.title">{{ item.title }}</div>
          <div v-if="item.step === 'release' && !item.blockedReason" class="ny-pending-actions">
            <button type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="publishUpload(item.taskId)">立即投递</button>
            <button type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="editSchedule(item)">{{ item.dispatchAtUtc ? '改期' : '定时投递' }}</button>
            <button v-if="item.dispatchAtUtc" type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="cancelSchedule(item.taskId)">取消</button>
          </div>
          <div v-if="editingTaskId === item.taskId && item.step === 'release'" class="ny-schedule-editor">
            <select v-model="selectedSlot" aria-label="定时投递时间"><option v-for="slot in availableSlots" :key="slot.value" :value="slot.value">{{ slot.label }}</option></select>
            <button type="button" :disabled="!selectedSlot || Boolean(publishingTaskId)" @click="saveSchedule(item.taskId)">确认</button>
            <button type="button" @click="editingTaskId = ''">返回</button>
          </div>
        </li>
      </ul>
      <div v-if="scheduledVideos.length" class="ny-card-heading"><div><h2>已定时视频</h2></div><span class="ny-card-count">{{ scheduledVideos.length }} 条</span></div>
      <ul v-if="scheduledVideos.length" class="ny-pending-list">
        <li v-for="item in scheduledVideos" :key="item.taskId" class="ny-pending-row">
          <img v-if="item.coverUrl" class="ny-pending-cover" :src="normalizeResourceUrl(item.coverUrl)" alt="" loading="lazy" />
          <div v-else class="ny-pending-cover ny-pending-cover-empty">无封面</div>
          <div class="ny-pending-title" :title="item.title">{{ item.title }} <small v-if="props.topic !== 'newyouth' && item.isChargingVideo">充电 · {{ item.chargingAmountYuan }} 元</small><small v-if="item.draftExpiresAtUtc" class="ny-draft-expiry">{{ draftExpiryLabel(item.draftExpiresAtUtc) }}</small><small> {{ formatScheduled(item.dispatchAtUtc) }} · {{ item.scheduleState === 'missed' ? (item.errorMessage || '定时发表失败') : item.scheduleState === 'queued' ? '已进入投稿队列' : item.scheduleState === 'waiting' ? '到点等待接纳' : '等待定时发表' }}</small></div>
          <div v-if="item.scheduleState !== 'missed'" class="ny-pending-actions">
            <button v-if="props.topic !== 'newyouth' && item.supportsCharging && !item.isReview && item.scheduleState !== 'queued' && item.stageStatus !== 'running'" type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="editCharging(item)">{{ item.isChargingVideo ? '修改充电设置' : '设为充电视频' }}</button>
            <button v-if="item.isReview" type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="publishUpload(item.taskId)">立即投递</button>
            <button type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="editSchedule(item)">改期</button>
            <button type="button" class="ny-publish-button" :disabled="Boolean(publishingTaskId)" @click="cancelSchedule(item.taskId)">取消</button>
          </div>
          <div v-if="editingTaskId === item.taskId" class="ny-schedule-editor">
            <select v-model="selectedSlot" aria-label="改期时间"><option v-for="slot in availableSlots" :key="slot.value" :value="slot.value">{{ slot.label }}</option></select>
            <button type="button" :disabled="!selectedSlot || Boolean(publishingTaskId)" @click="saveSchedule(item.taskId)">确认</button>
            <button type="button" @click="editingTaskId = ''">返回</button>
          </div>
        </li>
      </ul>
    </section>
    <section class="ny-card ny-pending-uploads">
      <div class="ny-card-heading">
        <h2>话题准入</h2>
        <span class="ny-card-count">{{ pendingTitleReviews.length }} 条</span>
      </div>
      <p v-if="titleReleaseStatus" role="status">{{ titleReleaseStatus }}</p>
      <p v-if="titleReviewsError" class="ny-error" role="alert">{{ titleReviewsError }}</p>
      <p v-else-if="loading && !pendingTitleReviews.length" class="ny-loading">正在读取待准入话题…</p>
      <p v-else-if="!pendingTitleReviews.length" class="ny-pending-empty">暂无待准入话题</p>
      <ul v-if="pendingTitleReviews.length" class="ny-pending-list">
        <li v-for="item in pendingTitleReviews" :key="item.taskId">
          <PodcastTitleRelease
            :task-id="item.taskId"
            :review="item"
            @released="removeReleasedTitleReview(item, $event)"
          />
        </li>
      </ul>
    </section>
    <section v-if="topic === 'newyouth'" class="ny-card ny-pending-uploads" aria-label="新建电台投稿">
      <PodcastTitleRelease manual @released="manualSubmissionStatus = $event" />
      <p v-if="manualSubmissionStatus" role="status">{{ manualSubmissionStatus }}</p>
    </section>
    <dialog ref="chargingDialog" class="ny-card ny-charging-dialog" aria-labelledby="ny-charging-heading"
      @cancel="publishingTaskId && $event.preventDefault()" @close="chargingTaskId = ''">
      <form @submit.prevent="saveCharging">
        <h2 id="ny-charging-heading">充电设置</h2>
        <p class="ny-pending-title">{{ chargingTitle }}</p>
        <div class="ny-schedule-editor">
          <select v-model.number="chargingAmount" aria-label="充电档位" :disabled="Boolean(publishingTaskId)">
            <option :value="18">18 元</option>
            <option :value="30">30 元</option>
          </select>
        </div>
        <p v-if="chargingError" class="ny-error" role="alert">{{ chargingError }}</p>
        <div class="ny-schedule-editor ny-charging-actions">
          <button type="button" :disabled="Boolean(publishingTaskId)" @click="chargingDialog.close()">关闭</button>
          <button type="submit" class="ny-publish-button" :disabled="Boolean(publishingTaskId)">{{ publishingTaskId ? '保存中…' : '保存' }}</button>
        </div>
      </form>
    </dialog>
    <NewYouthChargingVideos v-if="props.topic === 'newyouth'" />
  </div>
</template>
