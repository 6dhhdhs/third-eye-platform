import { pool } from '../db.js'
import { getUserById } from './auth.service.js'
import { summary as checkinSummary } from './checkin.service.js'
import { recentPlans } from './lesson-plan.service.js'
import { listSubmissions as listSpeaking } from './speaking.service.js'
import { getQuizStats } from './quiz.service.js'

/** GET /api/profile —— 信师通个人备考成长档案 */
export async function getProfile(userId) {
  const user = await getUserById(userId)
  const timezone = user.timezone || 'Asia/Shanghai'

  const [[courseRows], [planRows], [speakingRows], checkins, plans, speakingList, quizStats] = await Promise.all([
    pool.execute(
      `SELECT c.id, c.title, c.subject, c.category,
              COUNT(l.id) AS lesson_count,
              SUM(CASE WHEN lp.status = 'completed' THEN 1 ELSE 0 END) AS completed_lessons,
              SUM(CASE WHEN lp.status = 'in_progress' THEN 1 ELSE 0 END) AS active_lessons,
              MAX(lp.updated_at) AS last_studied_at
         FROM courses c
         JOIN lessons l ON l.course_id = c.id
         LEFT JOIN learning_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
        WHERE c.status = 'published'
        GROUP BY c.id, c.title, c.subject, c.category
       HAVING completed_lessons > 0 OR active_lessons > 0
        ORDER BY last_studied_at DESC`,
      [userId],
    ),
    pool.execute(
      `SELECT s.id, s.plan_title, s.created_at, r.total_score
         FROM lesson_plan_submissions s
         JOIN lesson_plan_reports r ON r.submission_id = s.id
        WHERE s.user_id = ? AND s.status = 'completed' AND r.total_score IS NOT NULL
        ORDER BY s.created_at ASC LIMIT 12`,
      [userId],
    ),
    pool.execute(
      `SELECT s.id, s.topic, s.created_at, r.total_score
         FROM speaking_submissions s
         JOIN speaking_reports r ON r.submission_id = s.id
        WHERE s.user_id = ? AND r.total_score IS NOT NULL
        ORDER BY s.created_at ASC LIMIT 12`,
      [userId],
    ),
    checkinSummary(userId, timezone),
    recentPlans(userId, 6),
    listSpeaking(userId, 6),
    getQuizStats(userId),
  ])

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

  const planAvg = planRows.length
    ? Math.round(planRows.reduce((s, r) => s + Number(r.total_score), 0) / planRows.length)
    : null
  const speakingAvg = speakingRows.length
    ? Math.round(speakingRows.reduce((s, r) => s + Number(r.total_score), 0) / speakingRows.length)
    : null

  // 合并近期能力趋势点（教案 / 试讲 / 刷题）
  const trendPoints = [
    ...planRows.map((r) => ({ label: r.plan_title.slice(0, 10), type: '教案', score: Math.round(Number(r.total_score)), at: r.created_at })),
    ...speakingRows.map((r) => ({ label: r.topic.slice(0, 10), type: '试讲', score: Math.round(Number(r.total_score)), at: r.created_at })),
  ].sort((a, b) => new Date(a.at) - new Date(b.at))

  return {
    user,
    courses,
    checkins,
    quizStats,
    plans: {
      total: plans.length,
      avgScore: planAvg,
      recent: plans,
    },
    speaking: {
      total: speakingList.length,
      avgScore: speakingAvg,
      recent: speakingList,
    },
    trendPoints,
  }
}
