/**
 * 时区与自然日工具。
 *
 * 约定：数据库 DATETIME 一律按 UTC 写入与比较（写入用 UTC_TIMESTAMP()，
 * 查询用 JS 计算好的 UTC 边界字符串），因此这里不依赖 MySQL 会话时区。
 * 业务展示按 users.timezone（默认 Asia/Shanghai）换算自然日。
 */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const MONTH_ONLY = /^\d{4}-\d{2}$/

/** Date → 'YYYY-MM-DD HH:mm:ss'（UTC） */
export function toUtcString(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ')
}

/** 某时区下某时刻的本地自然日 'YYYY-MM-DD' */
export function localDateOf(date, timeZone = 'Asia/Shanghai') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type) => parts.find((p) => p.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** 某时区在某时刻的 UTC 偏移（分钟），用于把"本地零点"换算回 UTC */
export function timeZoneOffsetMinutes(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date)
  const get = (type) => Number(parts.find((p) => p.type === type)?.value)
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') % 24,
    get('minute'),
    get('second'),
  )
  return Math.round((asUtc - date.getTime()) / 60000)
}

/** 本地自然日 'YYYY-MM-DD' 的 [00:00, 次日 00:00) 对应的 UTC 字符串区间 */
export function dayRangeUtc(dateString, timeZone = 'Asia/Shanghai') {
  assertDate(dateString)
  const [year, month, day] = dateString.split('-').map(Number)
  // 先按 UTC 猜测，再用该时刻的时区偏移修正（两次迭代可覆盖夏令时）
  let start = Date.UTC(year, month - 1, day, 0, 0, 0)
  for (let i = 0; i < 2; i += 1) {
    const offset = timeZoneOffsetMinutes(new Date(start), timeZone)
    start = Date.UTC(year, month - 1, day, 0, 0, 0) - offset * 60000
  }
  const end = start + 24 * 60 * 60 * 1000
  return { start: toUtcString(new Date(start)), end: toUtcString(new Date(end)) }
}

/** 最近 n 个自然日（含今天），从早到晚 */
export function lastNDates(today, n) {
  assertDate(today)
  const [year, month, day] = today.split('-').map(Number)
  const base = Date.UTC(year, month - 1, day)
  const dates = []
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(base - i * 86400000)
    dates.push(d.toISOString().slice(0, 10))
  }
  return dates
}

/** 上一个自然日 */
export function previousDate(dateString) {
  assertDate(dateString)
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day) - 86400000)
    .toISOString()
    .slice(0, 10)
}

export function isValidDate(value) {
  return typeof value === 'string' && DATE_ONLY.test(value) && !Number.isNaN(Date.parse(value))
}

export function isValidMonth(value) {
  if (typeof value !== 'string' || !MONTH_ONLY.test(value)) return false
  const month = Number(value.slice(5, 7))
  return month >= 1 && month <= 12
}

/** 'YYYY-MM' → 该月所有自然日 */
export function monthDates(monthString) {
  const [year, month] = monthString.split('-').map(Number)
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return Array.from({ length: days }, (_, i) => {
    const day = String(i + 1).padStart(2, '0')
    return `${monthString}-${day}`
  })
}

/** 当前 UTC 时间字符串 */
export function nowUtcString() {
  return toUtcString(new Date())
}

function assertDate(value) {
  if (!isValidDate(value)) {
    throw new Error(`无效日期：${value}，应为 YYYY-MM-DD`)
  }
}
