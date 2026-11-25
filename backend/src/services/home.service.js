import { pool } from '../db.js'
import { getUserById } from './auth.service.js'
import { latestInProgress } from './lesson.service.js'
import { completedCourseIds } from './course.service.js'
import { getToday } from './checkin.service.js'
import { listActiveRecommendations } from './recommendation.service.js'

/** GET /api/home —— 首页一次聚合，避免前端并发 6 个请求 */
export async function getHome(userId) {
  const user = await getUserById(userId)
  const timezone = user.timezone || 'Asia/Shanghai'

  const [continueLearning, completed, checkin, personalizedRecs] = await Promise.all([
    latestInProgress(userId),
    completedCourseIds(userId),
    getToday(userId, timezone),
    listActiveRecommendations(userId, 3),
  ])

  const personalizedCourses = []
  const seenIds = new Set(completed)
  for (const item of personalizedRecs) {
    if (!seenIds.has(item.course.id)) {
      seenIds.add(item.course.id)
      personalizedCourses.push(item.course)
    }
  }

  const excludeList = [...seenIds]
  const excludeSql =
    excludeList.length > 0
      ? `AND id NOT IN (${excludeList.map(() => '?').join(',')})`
      : ''

  const needMore = Math.max(0, 3 - personalizedCourses.length)
  let fallbackCourses = []
  if (needMore > 0) {
    const [recommended] = await pool.execute(
      `SELECT id, title, subject, category, summary, cover_url
         FROM courses
        WHERE status = 'published' ${excludeSql}
        ORDER BY id ASC
        LIMIT ?`,
      [...excludeList, needMore],
    )
    fallbackCourses = recommended.map((row) => ({
      id: Number(row.id),
      title: row.title,
      subject: row.subject,
      category: row.category,
      summary: row.summary ?? null,
      coverUrl: row.cover_url ?? null,
      recommendReason: null,
      targetAbility: null,
      recommendationId: null,
    }))
  }

  return {
    user,
    today: checkin.today,
    continueLearning,
    recommendations: personalizedRecs,
    recommendedCourses: [...personalizedCourses, ...fallbackCourses],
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
