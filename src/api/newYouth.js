import { requestJson } from './http'

export function loadNewYouthOverview() {
  return requestJson(`${import.meta.env.BASE_URL}api/newyouth/overview`, undefined, {
    service: 'monitor',
    summary: '查询新青年播客增长',
  })
}

async function loadNewYouthUploadLists(list, summary) {
  const results = await Promise.all(['podcast_new', 'podcast'].map(taskType =>
    requestJson(`${import.meta.env.BASE_URL}distributor-api/uploads/${list}?taskType=${taskType}`, undefined, {
      service: 'distributor',
      summary,
    })
  ))
  return {
    items: results.flatMap(result => result.items || []),
    reviews: results.flatMap(result => result.reviews || []),
    chargingVideoEnabled: results.some(result => result.chargingVideoEnabled),
  }
}

export function loadPendingNewYouthUploads() {
  return loadNewYouthUploadLists('pending', '查询待发表新青年视频')
}

export function releaseNewYouthUpload(taskId) {
  return requestJson(`${import.meta.env.BASE_URL}distributor-api/tasks/${encodeURIComponent(taskId)}/release-upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  }, { service: 'distributor', summary: '发表选中的新青年视频' })
}

export function loadScheduledNewYouthUploads() {
  return loadNewYouthUploadLists('scheduled', '查询定时发表视频')
}

export function scheduleNewYouthUpload(taskId, startAt) {
  return requestJson(`${import.meta.env.BASE_URL}distributor-api/tasks/${encodeURIComponent(taskId)}/upload-schedule`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ startAt }),
  }, { service: 'distributor', summary: '设置定时发表' })
}

export function cancelNewYouthUploadSchedule(taskId) {
  return requestJson(`${import.meta.env.BASE_URL}distributor-api/tasks/${encodeURIComponent(taskId)}/upload-schedule`, {
    method: 'DELETE',
  }, { service: 'distributor', summary: '取消定时发表' })
}

export function saveNewYouthChargingVideo(taskId, amount) {
  return requestJson(`${import.meta.env.BASE_URL}distributor-api/tasks/${encodeURIComponent(taskId)}/charging-video`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isChargingVideo: amount > 0, chargingAmountYuan: amount }),
  }, { service: 'distributor', summary: '保存充电视频配置' })
}

export function submitNewYouthPodcast(payload) {
  return requestJson(`${import.meta.env.BASE_URL}submitter-api/podcast/submissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, { service: 'submitter', summary: '提交新青年播客准入' })
}

export function loadPendingPodcastTitleReleases() {
  return requestJson(`${import.meta.env.BASE_URL}distributor-api/podcast-title-releases/pending`, undefined, {
    service: 'distributor', summary: '查询待放行播客选题',
  })
}
