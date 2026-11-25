import { pool } from '../db.js'
import { getUserById } from './auth.service.js'
import { summary as checkinSummary } from './checkin.service.js'
import { recentPlans } from './lesson-plan.service.js'

/** GET /api/profile —— 个人中心聚合，口径必须与首页一致 */
export async function getProfile(userId) {
  const user = await getUserById(userId)
  const timezone = user.timezone || 'Asia/Shanghai'

  const [courseRows] = await pool.execute(
    `SELECT c.id, c.title, c.subject, c.category,
            COUNT(l.id) AS lesson_count,
            SUM(CASE WHEN lp.status = 'completed' THEN 1 ELSE 0 END) AS completed_lessons,
            SUM(CASE WHEN lp.status = 'in_progress' THEN 1 ELSE 0 END) AS active_lessons,
            MAX(lp.updated_at) AS last_studied_at
       FROM courses c
       JOIN lessons l ON l.course_id = c.id
       LEFT JOIN learning_progress lp
              ON lp.lesson_id = l.id AND lp.user_id = ?
      WHERE c.status = 'published'
      GROUP BY c.id, c.title, c.subject, c.category
     HAVING completed_lessons > 0 OR active_lessons > 0
      ORDER BY last_studied_at DESC`,
    [userId],
  )

  const [annotationRows] = await pool.execute(
    `SELECT COUNT(*) AS total, COUNT(DISTINCT task_id) AS tasks
       FROM observation_annotations WHERE user_id = ?`,
    [userId],
  )
  const [reviewRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM observation_reviews
      WHERE user_id = ? AND status = 'submitted'`,
    [userId],
  )
  const [latestReportRows] = await pool.execute(
    `SELECT rp.noticing_score, rp.reasoning_score, rp.expressing_score,
            rp.generated_at, r.task_id
       FROM observation_reports rp
       JOIN observation_reviews r ON r.id = rp.review_id
      WHERE r.user_id = ? AND r.status = 'submitted'
      ORDER BY rp.generated_at DESC LIMIT 1`,
    [userId],
  )

  const [planCountRows] = await pool.execute(
    `SELECT COUNT(*) AS total,
            SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN status = 'analyzing' THEN 1 ELSE 0 END) AS analyzing,
            SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed
       FROM lesson_plan_submissions WHERE user_id = ?`,
    [userId],
  )

  const [xapiRows] = await pool.execute(
    `SELECT verb, COUNT(*) AS cnt, MAX(stored_at) AS last_at
       FROM xapi_statements
      WHERE actor_id = ?
      GROUP BY verb
      ORDER BY cnt DESC`,
    [userId],
  )

  const checkins = await checkinSummary(userId, timezone)
  const plans = await recentPlans(userId, 5)

  const courses = courseRows.map((row) => {
    const total = Number(row.lesson_count)
    const completed = Number(row.completed_lessons)
    return {
      id: Number(row.id),
      title: row.title,
      subject: row.subject,
      category: row.category,
      lessonCount: total,
      completedLessons: completed,
      progressPercent: total > 0 ? Math.round((completed / total) * 100) : 0,
      lastStudiedAt: row.last_studied_at,
    }
  })

  const latest = latestReportRows[0]
  const planCount = planCountRows[0] || {}
  const xapiVerbs = xapiRows.map((row) => ({
    verb: row.verb,
    count: Number(row.cnt),
    lastAt: row.last_at,
  }))
  const xapiTotal = xapiVerbs.reduce((sum, item) => sum + item.count, 0)

  return {
    user,
    courses,
    checkins,
    xapi: {
      totalStatements: xapiTotal,
      verbs: xapiVerbs,
      lastStoredAt: xapiVerbs.length ? xapiVerbs[0].lastAt : null,
    },
    observations: {
      attemptedTasks: Number(annotationRows[0]?.tasks ?? 0),
      annotationCount: Number(annotationRows[0]?.total ?? 0),
      submittedReviews: Number(reviewRows[0]?.total ?? 0),
      latestReport: latest
        ? {
            taskId: Number(latest.task_id),
            noticing: latest.noticing_score == null ? null : Number(latest.noticing_score),
            reasoning: latest.reasoning_score == null ? null : Number(latest.reasoning_score),
            expressing: latest.expressing_score == null ? null : Number(latest.expressing_score),
            generatedAt: latest.generated_at,
          }
        : null,
    },
    plans: {
      total: Number(planCount.total ?? 0),
      completed: Number(planCount.completed ?? 0),
      analyzing: Number(planCount.analyzing ?? 0),
      failed: Number(planCount.failed ?? 0),
      recent: plans,
    },
    // 成长概览只给各模块计数，刻意不合并成单一能力分（PRD 5.9）
    growth: {
      checkinDays: checkins.totalDays,
      streak: checkins.streak,
      longestStreak: checkins.longestStreak,
      coursesStarted: courses.length,
      coursesCompleted: courses.filter((item) => item.progressPercent === 100).length,
      annotations: Number(annotationRows[0]?.total ?? 0),
      reviewsSubmitted: Number(reviewRows[0]?.total ?? 0),
      lessonPlans: Number(planCount.total ?? 0),
    },
  }
}
