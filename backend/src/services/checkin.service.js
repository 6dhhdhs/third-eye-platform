import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import {
  dayRangeUtc,
  lastNDates,
  localDateOf,
  monthDates,
} from '../utils/datetime.js'
import { recordStatement } from '../utils/events.js'

const WATCH_SECONDS_FOR_QUALIFY = 300

/** 用户时区，缺省 Asia/Shanghai */
export async function getUserTimezone(userId) {
  const [rows] = await pool.execute(
    'SELECT timezone FROM users WHERE id = ? LIMIT 1',
    [userId],
  )
  return rows[0]?.timezone || 'Asia/Shanghai'
}

/**
 * 今日资格判定：三种有效学习行为任一满足。
 * 返回 {eligible, reason, qualifyingEventId}
 */
export async function evaluateEligibility(userId, today, timezone) {
  const { start, end } = dayRangeUtc(today, timezone)

  const [watchRows] = await pool.execute(
    `SELECT COALESCE(SUM(CAST(JSON_UNQUOTE(JSON_EXTRACT(detail, '$.watchedSeconds')) AS UNSIGNED)), 0) AS seconds,
            MAX(id) AS last_event_id
       FROM learning_events
      WHERE user_id = ?
        AND kind = 'course_watch'
        AND occurred_at >= ? AND occurred_at < ?`,
    [userId, start, end],
  )
  const watchedSeconds = Number(watchRows[0]?.seconds ?? 0)
  if (watchedSeconds >= WATCH_SECONDS_FOR_QUALIFY) {
    return {
      eligible: true,
      reason: 'course_watch',
      qualifyingEventId: watchRows[0]?.last_event_id
        ? Number(watchRows[0].last_event_id)
        : null,
    }
  }

  const [obsEventRows] = await pool.execute(
    `SELECT id FROM learning_events
      WHERE user_id = ? AND kind = 'observation_submit'
        AND occurred_at >= ? AND occurred_at < ?
      ORDER BY occurred_at DESC, id DESC LIMIT 1`,
    [userId, start, end],
  )
  if (obsEventRows.length > 0) {
    return {
      eligible: true,
      reason: 'observation_submit',
      qualifyingEventId: Number(obsEventRows[0].id),
    }
  }

  const [reviewRows] = await pool.execute(
    `SELECT id FROM observation_reviews
      WHERE user_id = ? AND status = 'submitted'
        AND submitted_at >= ? AND submitted_at < ?
      ORDER BY submitted_at DESC LIMIT 1`,
    [userId, start, end],
  )
  if (reviewRows.length > 0) {
    return { eligible: true, reason: 'observation_submit', qualifyingEventId: null }
  }

  // 教案反思统一按 UTC 写入的 learning_events 判定，避免受非 UTC updated_at 影响
  const [planEventRows] = await pool.execute(
    `SELECT id FROM learning_events
      WHERE user_id = ? AND kind = 'plan_review_submit'
        AND JSON_EXTRACT(detail, '$.reflection') = true
        AND occurred_at >= ? AND occurred_at < ?
      ORDER BY occurred_at DESC, id DESC LIMIT 1`,
    [userId, start, end],
  )
  if (planEventRows.length > 0) {
    return {
      eligible: true,
      reason: 'plan_review_submit',
      qualifyingEventId: Number(planEventRows[0].id),
    }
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

function shiftDate(dateString, days) {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day) + days * 86400000)
    .toISOString()
    .slice(0, 10)
}

/** GET /api/checkins/today */
export async function getToday(userId, timezone) {
  const today = localDateOf(new Date(), timezone)

  const [todayRows] = await pool.execute(
    `SELECT id, checked_at FROM daily_checkins
      WHERE user_id = ? AND local_date = ? LIMIT 1`,
    [userId, today],
  )
  const dates = await checkedDates(userId)
  const eligibility = await evaluateEligibility(userId, today, timezone)
  const last7 = lastNDates(today, 7).map((date) => ({
    date,
    checked: dates.includes(date),
  }))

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

/** POST /api/checkins */
export async function checkIn(userId, timezone) {
  const today = localDateOf(new Date(), timezone)
  const eligibility = await evaluateEligibility(userId, today, timezone)
  if (!eligibility.eligible) {
    throw new AppError(
      403,
      ErrorCodes.NOT_QUALIFIED,
      '今日还没有有效学习记录，完成课程观看、评课或教案评价后再来打卡。',
    )
  }

  const [result] = await pool.execute(
    `INSERT IGNORE INTO daily_checkins
       (user_id, local_date, qualifying_event_id, checked_at)
     VALUES (?, ?, ?, UTC_TIMESTAMP())`,
    [userId, today, eligibility.qualifyingEventId],
  )
  const alreadyCheckedIn = result.affectedRows === 0

  if (!alreadyCheckedIn) {
    await recordStatement(pool, {
      actorId: userId,
      verb: 'completed',
      objectType: 'checkin',
      objectId: today,
      result: { completion: true },
      context: { localDate: today },
    })
  }

  const state = await getToday(userId, timezone)
  return { ...state, alreadyCheckedIn }
}

/** GET /api/checkins/calendar?month=YYYY-MM */
export async function calendar(userId, month, timezone) {
  const days = monthDates(month)
  const start = days[0]
  const end = days[days.length - 1]

  const [rows] = await pool.execute(
    `SELECT local_date FROM daily_checkins
      WHERE user_id = ? AND local_date >= ? AND local_date <= ?`,
    [userId, start, end],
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

/** 个人中心用：累计、当前连续、最长连续 */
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
