import { pool } from '../db.js'
import { getUserById } from './auth.service.js'
import { latestInProgress } from './lesson.service.js'
import { completedCourseIds } from './course.service.js'
import { getToday, getUserTimezone } from './checkin.service.js'

/** GET /api/home —— 首页一次聚合，避免前端并发 6 个请求 */
export async function getHome(userId) {
  const user = await getUserById(userId)
  const timezone = await getUserTimezone(userId)

  const [continueLearning, completed, checkin] = await Promise.all([
    latestInProgress(userId),
    completedCourseIds(userId),
    getToday(userId, timezone),
  ])

  const params = []
  const excludeSql =
    completed.length > 0
      ? `AND id NOT IN (${completed.map(() => '?').join(',')})`
      : ''
  params.push(...completed)

  const [recommended] = await pool.execute(
    `SELECT id, title, subject, category, summary, cover_url
       FROM courses
      WHERE status = 'published' ${excludeSql}
      ORDER BY id ASC
      LIMIT 3`,
    params,
  )

  return {
    user,
    today: checkin.today,
    continueLearning,
    recommendedCourses: recommended.map((row) => ({
      id: Number(row.id),
      title: row.title,
      subject: row.subject,
      category: row.category,
      summary: row.summary ?? null,
      coverUrl: row.cover_url ?? null,
    })),
    todayGoal: {
      done: checkin.eligible,
      reason: checkin.reason,
    },
    checkin: {
      eligible: checkin.eligible,
      checkedIn: checkin.checkedIn,
      streak: checkin.streak,
      totalDays: checkin.totalDays,
      last7: checkin.last7,
    },
  }
}
