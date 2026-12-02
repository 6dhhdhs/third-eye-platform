import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { dayRangeUtc, lastNDates, localDateOf, monthDates } from '../utils/datetime.js'

const WATCH_SECONDS_FOR_QUALIFY = 300
const QUIZ_COUNT_FOR_QUALIFY = 5

export async function getUserTimezone(userId) {
  const [rows] = await pool.execute('SELECT timezone FROM users WHERE id = ? LIMIT 1', [userId])
  return rows[0]?.timezone || 'Asia/Shanghai'
}

/**
 * 信师通今日打卡资格判定（四选一达标即可）：
 * 1. 考点微课有效观看累计 ≥ 300 秒
 * 2. 全科真题刷题（科一/科二/科三）当日累计 ≥ 5 题
 * 3. 完成 AI 教案批改并提交修改反思
 * 4. 完成一次 AI 模拟试讲提交
 */
export async function evaluateEligibility(userId, today, timezone) {
  const { start, end } = dayRangeUtc(today, timezone)

  // 1. 微课观看 ≥ 300s
  const [watchRows] = await pool.execute(
    `SELECT COALESCE(SUM(CAST(JSON_UNQUOTE(JSON_EXTRACT(detail, '$.watchedSeconds')) AS UNSIGNED)), 0) AS seconds,
            MAX(id) AS last_event_id
       FROM learning_events
      WHERE user_id = ? AND kind = 'course_watch'
        AND occurred_at >= ? AND occurred_at < ?`,
    [userId, start, end],
  )
  if (Number(watchRows[0]?.seconds ?? 0) >= WATCH_SECONDS_FOR_QUALIFY) {
    return { eligible: true, reason: 'course_watch', qualifyingEventId: Number(watchRows[0].last_event_id || 0) || null }
  }

  // 2. 刷题 ≥ 5 题
  const [quizRows] = await pool.execute(
    `SELECT COALESCE(SUM(CAST(JSON_UNQUOTE(JSON_EXTRACT(detail, '$.totalCount')) AS UNSIGNED)), 0) AS cnt,
            MAX(id) AS last_event_id
       FROM learning_events
      WHERE user_id = ? AND kind = 'quiz_submit'
        AND occurred_at >= ? AND occurred_at < ?`,
    [userId, start, end],
  )
  if (Number(quizRows[0]?.cnt ?? 0) >= QUIZ_COUNT_FOR_QUALIFY) {
    return { eligible: true, reason: 'quiz_submit', qualifyingEventId: Number(quizRows[0].last_event_id || 0) || null }
  }

  // 3. 教案评价 + 反思
  const [planRows] = await pool.execute(
    `SELECT id FROM learning_events
      WHERE user_id = ? AND kind = 'plan_review_submit'
        AND JSON_EXTRACT(detail, '$.reflection') = true
        AND occurred_at >= ? AND occurred_at < ?
      ORDER BY occurred_at DESC, id DESC LIMIT 1`,
    [userId, start, end],
  )
  if (planRows.length > 0) {
    return { eligible: true, reason: 'plan_review_submit', qualifyingEventId: Number(planRows[0].id) }
  }

  // 4. 模拟试讲提交
  const [spkRows] = await pool.execute(
    `SELECT id FROM learning_events
      WHERE user_id = ? AND kind = 'speaking_submit'
        AND occurred_at >= ? AND occurred_at < ?
      ORDER BY occurred_at DESC, id DESC LIMIT 1`,
    [userId, start, end],
  )
  if (spkRows.length > 0) {
    return { eligible: true, reason: 'speaking_submit', qualifyingEventId: Number(spkRows[0].id) }
  }

  return { eligible: false, reason: null, qualifyingEventId: null }
}

async function checkedDates(userId) {
  const [rows] = await pool.execute(
    'SELECT local_date FROM daily_checkins WHERE user_id = ? ORDER BY local_date DESC',
    [userId],
  )
  return rows.map((row) => String(row.local_date).slice(0, 10))
}

function shiftDate(dateString, days) {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day) + days * 86400000).toISOString().slice(0, 10)
}

function computeStreak(dates, today) {
  const set = new Set(dates)
  let cursor = set.has(today) ? today : shiftDate(today, -1)
  let streak = 0
  while (set.has(cursor)) {
    streak += 1
    cursor = shiftDate(cursor, -1)
  }
  return streak
}

export async function getToday(userId, timezone) {
  const today = localDateOf(new Date(), timezone)
  const [todayRows] = await pool.execute(
    'SELECT id, checked_at FROM daily_checkins WHERE user_id = ? AND local_date = ? LIMIT 1',
    [userId, today],
  )
  const dates = await checkedDates(userId)
  const eligibility = await evaluateEligibility(userId, today, timezone)
  const last7 = lastNDates(today, 7).map((date) => ({ date, checked: dates.includes(date) }))

  return {
    today,
    eligible: eligibility.eligible,
    reason: eligibility.reason,
    qualifyingEventId: eligibility.qualifyingEventId,
    checkedIn: todayRows.length > 0,
    checkedAt: todayRows[0]?.checked_at ?? null,
    streak: computeStreak(dates, today),
    totalDays: dates.length,
    last7,
  }
}

export async function checkIn(userId, timezone) {
  const today = localDateOf(new Date(), timezone)
  const eligibility = await evaluateEligibility(userId, today, timezone)
  if (!eligibility.eligible) {
    throw new AppError(
      403,
      ErrorCodes.NOT_QUALIFIED,
      '今日尚未达标：完成 5 道科一/科二/科三真题、看 5 分钟微课、提交教案反思或模拟试讲（四选一）即可打卡。',
    )
  }

  const [result] = await pool.execute(
    `INSERT IGNORE INTO daily_checkins (user_id, local_date, qualifying_event_id, checked_at)
     VALUES (?, ?, ?, UTC_TIMESTAMP())`,
    [userId, today, eligibility.qualifyingEventId],
  )
  const state = await getToday(userId, timezone)
  return { ...state, alreadyCheckedIn: result.affectedRows === 0 }
}

export async function calendar(userId, month, timezone) {
  const days = monthDates(month)
  const [rows] = await pool.execute(
    'SELECT local_date FROM daily_checkins WHERE user_id = ? AND local_date >= ? AND local_date <= ?',
    [userId, days[0], days[days.length - 1]],
  )
  const checkedSet = new Set(rows.map((row) => String(row.local_date).slice(0, 10)))
  const today = localDateOf(new Date(), timezone)
  return {
    month,
    today,
    days: days.map((date) => ({
      date,
      checked: checkedSet.has(date),
      isToday: date === today,
      isFuture: date > today,
    })),
    monthTotal: checkedSet.size,
  }
}

export async function summary(userId, timezone) {
  const dates = await checkedDates(userId)
  const today = localDateOf(new Date(), timezone)
  const set = new Set(dates)
  let longest = 0
  let run = 0
  const ascending = [...dates].sort()
  for (let i = 0; i < ascending.length; i += 1) {
    if (i === 0 || shiftDate(ascending[i - 1], 1) === ascending[i]) run += 1
    else run = 1
    longest = Math.max(longest, run)
  }
  return {
    totalDays: dates.length,
    streak: computeStreak(dates, today),
    longestStreak: longest,
    today,
    checkedToday: set.has(today),
  }
}
