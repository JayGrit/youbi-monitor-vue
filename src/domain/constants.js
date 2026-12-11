export const SUBMITTER_PAGE_SIZE = 50
export const MONITOR_PAGE_SIZE = 20
export const SPEECH_STAGE_KEY = 'speech'
export const SPEECH_STAGE_KEYS = ['translator', 'speaker']

export const SUBMITTER_FIXED_FIELDS = new Set(['thumbnail', 'title', 'duration', 'view_count'])

export const SUBMITTER_PREFERRED_FIELDS = [
  '__detail', 'import_status', 'import_error', 'import_author', 'import_index',
  'uploader', 'channel', 'channel_id', 'duration', 'view_count', 'like_count',
  'comment_count', 'webpage_url', 'id', 'upload_date', 'release_timestamp',
  'timestamp', 'language', 'fps', 'categories', 'tags', 'description',
  'automatic_captions', 'subtitles', 'formats', 'requested_formats',
]

export const SUBMITTER_COMMON_FIELDS = new Set([
  'import_status', 'import_error', 'import_author', 'import_index',
  'uploader', 'duration', 'view_count', 'like_count', 'comment_count',
  'language', 'fps', 'categories', 'tags', 'description',
])

export const SUBMITTER_NUMERIC_FIELDS = new Set([
  'duration', 'view_count', 'like_count', 'comment_count', 'fps',
  'filesize', 'filesize_approx', 'timestamp', 'release_timestamp',
])

export const SUBMITTER_SORT_OPTIONS = [
  { value: 'published_desc', label: '最近发布' },
  { value: 'view_desc', label: '播放量从高到低' },
  { value: 'view_asc', label: '播放量从低到高' },
  { value: 'like_desc', label: '点赞量从高到低' },
  { value: 'like_asc', label: '点赞量从低到高' },
]

export const SUBMITTER_UPLOAD_FILTERS = [
  { value: 'unuploaded', label: '未投稿' },
  { value: 'pending', label: '待执行' },
  { value: 'uploaded', label: '已投稿' },
  { value: 'rejected', label: '拒稿' },
  { value: 'all', label: '全部' },
]

export const SUBMITTER_DURATION_FILTERS = [
  { value: 'all', label: '全部时长', min: null, max: null },
  { value: '0_2', label: '0–2 分钟', min: 0, max: 120 },
  { value: '2_5', label: '2–5 分钟', min: 121, max: 300 },
  { value: '5_10', label: '5–10 分钟', min: 301, max: 600 },
  { value: '10_15', label: '10–15 分钟', min: 601, max: 900 },
  { value: '15_20', label: '15–20 分钟', min: 901, max: 1200 },
  { value: '20_30', label: '20–30 分钟', min: 1201, max: 1800 },
  { value: '30_40', label: '30–40 分钟', min: 1801, max: 2400 },
  { value: '40_60', label: '40–60 分钟', min: 2401, max: 3600 },
  { value: '60_120', label: '60–120 分钟', min: 3601, max: 7200 },
  { value: '120_plus', label: '120 分钟以上', min: 7201, max: null },
]

export const SUBMITTER_PUBLISHED_FILTERS = [
  { value: 'all', label: '全部时间' },
  { value: 'week', label: '一周内' },
  { value: 'month', label: '一个月内' },
]

export const SUBMITTER_UPOWER_FILTERS = [
  { value: 'all', label: '全部' },
  { value: 'yes', label: '是' },
  { value: 'no', label: '否' },
]

export const SUBMITTER_BILIBILI_FILTERS = [
  { value: 'all', label: '全部B站状态' },
  { value: 'exists', label: 'B站有人发' },
  { value: 'missing', label: 'B站没人发' },
]

export const statusText = {
  pending: '未开始',
  ready: '排队中',
  running: '处理中',
  success: '成功',
  failed: '失败',
  skipped: '跳过',
}

export const taskStatusFilters = [
  { key: 'all', label: '全部' },
  { key: 'success', label: '成功' },
  { key: 'failed', label: '失败' },
  { key: 'running', label: '执行中' },
]

export const stageNameText = {
  downloader: 'Downloader',
  demucs: 'Demucs',
  whisper: 'Whisper',
  translator: 'Translator',
  speaker: 'Speaker',
  speech: 'Translator & Speaker',
  asseter: 'Asseter',
  combiner: 'Combiner',
  publisher: 'Publisher',
  uploader: 'Uploader',
}

export const subStageNameText = {
  literature_preview_transcription: 'Groq 音频转写',
  main: 'Main',
  metadata: 'Metadata',
  video: 'Video',
  audio: 'Audio',
  source_transcription: 'Source Transcription',
  dubbing_alignment: 'Dubbing Alignment',
  narration: 'Narration',
  dubbing_multi_segment: 'Dubbing Multi Segment',
  audio_visualization: 'Audio Visualization',
  image_composition: 'Image Composition',
  asmr: 'ASMR',
  audio_align: 'Audio Align',
  audio_merge: 'Audio Merge',
  blessing_video: 'Blessing Video',
  video_render: 'Video Render',
  segment_plan: 'Segment Plan',
  image_generation: 'Image Generation',
  script_generation: 'Script Generation',
  publish_metadata: 'Publish Metadata',
}

export const uploadPlatformText = {
  bilibili: 'B站',
  xiaohongshu: '小红书',
  douyin: '抖音',
  shipinhao: '视频号',
  kuaishou: '快手',
  jinritoutiao: '今日头条',
  x: 'X',
  youtube: 'YouTube',
  doubao: '豆包',
  notebooklm: 'NotebookLM',
  chatgpt: 'ChatGPT',
  baidupan: '百度网盘',
}

export function createPlatformIconUrls(baseUrl) {
  const assetBaseUrl = `${baseUrl}minio/youbi-assets/`
  return {
    douyin: `${assetBaseUrl}platform-icons/douyin-official-appstore-512.png`,
    xiaohongshu: `${assetBaseUrl}platform-icons/xiaohongshu-official-appstore-512.png`,
    bilibili: `${assetBaseUrl}platform-icons/bilibili-official-appstore-512.png`,
    shipinhao: `${assetBaseUrl}platform-icons/wechat_channels-official-appstore-512.png`,
    kuaishou: `${assetBaseUrl}platform-icons/kuaishou-official-appstore-512.png`,
    jinritoutiao: `${assetBaseUrl}platform-icons/jinritoutiao-official-appstore-512.png`,
    x: `${assetBaseUrl}platform-icons/x-official-appstore-512.png`,
    youtube: `${assetBaseUrl}platform-icons/youtube-official-appstore-512.png`,
    doubao: `${assetBaseUrl}platform-icons/doubao-official-appstore-512.png`,
    notebooklm: `${assetBaseUrl}platform-icons/notebooklm-official-appstore-512.png`,
    chatgpt: `${assetBaseUrl}platform-icons/chatgpt-official-appstore-512.png`,
    baidupan: `${assetBaseUrl}platform-icons/baidupan.webp`,
  }
}

export function createAccountPlatforms(platformIconUrls) {
  return [
    { type: 'douyin', label: '抖音', iconUrl: platformIconUrls.douyin },
    { type: 'xiaohongshu', label: '小红书', iconUrl: platformIconUrls.xiaohongshu },
    { type: 'bilibili', label: 'B站', iconUrl: platformIconUrls.bilibili },
    { type: 'shipinhao', label: '视频号', iconUrl: platformIconUrls.shipinhao },
    { type: 'kuaishou', label: '快手', iconUrl: platformIconUrls.kuaishou },
    { type: 'jinritoutiao', label: '今日头条', iconUrl: platformIconUrls.jinritoutiao },
    { type: 'x', label: 'X', iconUrl: platformIconUrls.x },
    { type: 'youtube', label: 'YouTube', iconUrl: platformIconUrls.youtube },
    { type: 'doubao', label: '豆包', iconUrl: platformIconUrls.doubao },
    { type: 'notebooklm', label: 'NotebookLM', iconUrl: platformIconUrls.notebooklm },
    { type: 'chatgpt', label: 'ChatGPT', iconUrl: platformIconUrls.chatgpt },
  ]
}
