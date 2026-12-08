<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { loadNewYouthOverview } from '../api/newYouth'
import GrowthPieChart from '../components/new-youth/GrowthPieChart.vue'
import FollowerBarChart from '../components/new-youth/FollowerBarChart.vue'

const props = defineProps({ topic: { type: String, required: true } })
const data = ref(null)
const loading = ref(false)
const error = ref('')
let timer = null

const formatCount = new Intl.NumberFormat('zh-CN')
const displayCount = value => value == null ? '—' : formatCount.format(value)
const formatNetGrowth = new Intl.NumberFormat('zh-CN', { signDisplay: 'exceptZero' })
const followerGoal = computed(() => {
  if (props.topic !== 'newyouth') return null
  const date = data.value?.generatedAt?.slice(0, 10)
  if (!date) return null

  // The overview timestamps and hourly slots use Asia/Shanghai.
  const weekday = new Date(date + 'T00:00:00Z').getUTCDay()
  const target = weekday === 0 || weekday === 6 ? 750 : 300
  const midnight = data.value.followers?.find(point => point.hour === '00:00')?.followers
  const current = data.value.followerCount
  const growth = midnight == null || current == null ? null : current - midnight
  const percent = growth == null ? null : Math.floor(Math.max(0, growth) * 100 / target)
  return { target, growth, percent }
})
const formatRevenue = new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' })
const displayRevenue = value => value == null ? '—' : formatRevenue.format(value)
const revenueGoal = computed(() => {
  if (props.topic !== 'newyouth') return null
  const date = data.value?.generatedAt?.slice(0, 10)
  if (!date?.startsWith('2026-12-')) return null
  const day = Number(date.slice(-2))
  if (day > 30) return null

  const target = day <= 10 ? 80 : day <= 20 ? 100 : 120
  const revenue = data.value.todayRevenue ?? null
  const percent = revenue == null ? null : Math.floor(Math.max(0, revenue) * 100 / target)
  return { target, revenue, percent }
})
const formatSlot = value => value ? String(value).replace('T', ' ').slice(5, 16) : '—'
const previousPeriod = computed(() => data.value?.previousHour
  ? `${formatSlot(data.value.previousHour.startSlot)} → ${formatSlot(data.value.previousHour.endSlot)}` : '')
const todayPeriod = computed(() => data.value?.today
  ? `${formatSlot(data.value.today.startSlot)} → ${formatSlot(data.value.today.endSlot)}` : '')

async function refresh() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    data.value = await loadNewYouthOverview(props.topic)
  } catch (err) {
    error.value = err?.message || String(err)
  } finally {
    loading.value = false
  }
}

function refreshWhenVisible() {
  if (document.visibilityState === 'visible') void refresh()
}

onMounted(() => {
  void refresh()
  timer = window.setInterval(refreshWhenVisible, 5 * 60 * 1000)
  document.addEventListener('visibilitychange', refreshWhenVisible)
})
onUnmounted(() => {
  if (timer) window.clearInterval(timer)
  document.removeEventListener('visibilitychange', refreshWhenVisible)
})
</script>

<template>
  <div class="ny-page">
    <section class="ny-hero">
      <slot name="topic-switch" />
      <div>
        <span class="ny-hero-kicker">BILIBILI · {{ topic === 'newyouthpod' ? '播客' : '电台' }}</span>
        <h1>新青年</h1>
        <dl v-if="data" class="ny-account-counts">
          <div><dt>当前粉丝量</dt><dd>{{ displayCount(data.followerCount) }}</dd></div>
          <div><dt>充电人数</dt><dd>{{ displayCount(data.chargeCount) }}</dd></div>
          <div><dt>今日收益</dt><dd>{{ displayRevenue(data.todayRevenue) }}</dd></div>
        </dl>
      </div>
      <div class="ny-hero-actions">
        <div v-if="revenueGoal" class="ny-follower-goal">
          <div class="ny-follower-goal-heading">
            <span id="ny-revenue-goal-label">今日收益目标</span>
            <span><strong v-if="revenueGoal.revenue !== null">{{ displayRevenue(revenueGoal.revenue) }}</strong><span v-else>—</span> / {{ displayRevenue(revenueGoal.target) }}</span>
          </div>
          <progress
            v-if="revenueGoal.revenue !== null"
            :value="Math.min(revenueGoal.target, Math.max(0, revenueGoal.revenue))"
            :max="revenueGoal.target"
            aria-labelledby="ny-revenue-goal-label"
            :aria-valuetext="`收益 ${displayRevenue(revenueGoal.revenue)}，完成 ${revenueGoal.percent}%`"
          />
          <div v-if="revenueGoal.percent !== null" class="ny-follower-goal-caption">
            {{ revenueGoal.percent }}%
          </div>
        </div>
        <div v-if="followerGoal" class="ny-follower-goal">
          <div class="ny-follower-goal-heading">
            <span id="ny-follower-goal-label">今日涨粉目标</span>
            <span><strong v-if="followerGoal.growth !== null">{{ formatNetGrowth.format(followerGoal.growth) }}</strong><span v-else>—</span> / {{ displayCount(followerGoal.target) }} 人</span>
          </div>
          <progress
            v-if="followerGoal.growth !== null"
            :value="Math.min(followerGoal.target, Math.max(0, followerGoal.growth))"
            :max="followerGoal.target"
            aria-labelledby="ny-follower-goal-label"
            :aria-valuetext="`净增 ${formatNetGrowth.format(followerGoal.growth)} 人，完成 ${followerGoal.percent}%`"
          />
          <div v-if="followerGoal.percent !== null" class="ny-follower-goal-caption">
            {{ followerGoal.percent }}%
          </div>
        </div>
        <button type="button" class="ny-refresh" :disabled="loading" @click="refresh">{{ loading ? '更新中…' : '刷新数据' }}</button>
      </div>
    </section>

    <p v-if="error" class="ny-error" role="alert">加载失败：{{ error }}</p>
    <p v-if="loading && !data" class="ny-loading">正在读取采集快照…</p>
    <template v-if="data">
      <div class="ny-pies">
        <GrowthPieChart heading="上一个小时" :period="previousPeriod" :data="data.previousHour" />
        <GrowthPieChart heading="今日 00:00 至今" :period="todayPeriod" :data="data.today" />
      </div>
      <FollowerBarChart :points="data.followers || []" />
    </template>
  </div>
</template>
