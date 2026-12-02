import { pool } from '../db.js'
import { getUserById } from './auth.service.js'
import { latestInProgress } from './lesson.service.js'
import { getToday } from './checkin.service.js'
import { getQuizStats } from './quiz.service.js'

/** GET /api/home —— 信师通备考驾驶舱一次聚合 */
export async function getHome(userId) {
  const user = await getUserById(userId)
  const timezone = user.timezone || 'Asia/Shanghai'

  const [continueLearning, checkin, quizStats, [planRow], [speakingRow], [courseRows]] = await Promise.all([
    latestInProgress(userId),
    getToday(userId, timezone),
    getQuizStats(userId),
    pool.execute("SELECT COUNT(*) AS cnt FROM lesson_plan_submissions WHERE user_id = ? AND status = 'completed'", [userId]),
    pool.execute('SELECT COUNT(*) AS cnt FROM speaking_submissions WHERE user_id = ?', [userId]),
    pool.execute("SELECT id, title, subject, category, summary, cover_url FROM courses WHERE status = 'published' ORDER BY id ASC LIMIT 4"),
  ])

  // 计算距目标考期倒计时天数
  let daysUntilExam = null
  if (user.examDate) {
    const todayMs = new Date(`${checkin.today}T00:00:00Z`).getTime()
    const examMs = new Date(`${user.examDate}T00:00:00Z`).getTime()
    if (Number.isFinite(examMs)) {
      daysUntilExam = Math.ceil((examMs - todayMs) / 86400000)
    }
  }

  // 基于全科（科一/科二/科三）刷题薄弱模块给出轻量直达推荐
  const focusSuggestion = quizStats.weakestModule
    ? {
        title: `优先突破${quizStats.weakestModule.subject}「${quizStats.weakestModule.module}」`,
        reason: `当前正确率 ${quizStats.weakestModule.accuracy}%（已练 ${quizStats.weakestModule.answered} 题），建议立刻刷一组专项题巩固。`,
        actionLabel: `去刷${quizStats.weakestModule.subject}「${quizStats.weakestModule.module}」`,
        actionHref: `quiz.html?subject=${encodeURIComponent(quizStats.weakestModule.subject)}&module=${encodeURIComponent(quizStats.weakestModule.module)}`,
      }
    : {
        title: '从第一套高中教资全科真题摸底开始',
        reason: '5 分钟完成 5 道科一 / 科二 / 科三高频真题，系统自动定位薄弱模块并解锁今日打卡。',
        actionLabel: '开始 5 题全科自测',
        actionHref: 'quiz.html',
      }

  return {
    user,
    today: checkin.today,
    examTarget: {
      stage: '高中',
      examDate: user.examDate || null,
      daysUntilExam,
    },
    continueLearning,
    focusSuggestion,
    quizStats,
    counts: {
      plansCompleted: Number(planRow[0]?.cnt || 0),
      speakingCount: Number(speakingRow[0]?.cnt || 0),
      quizAnswered: quizStats.totalAnswered,
      wrongCount: quizStats.wrongCount,
    },
    recommendedCourses: courseRows.map((row) => ({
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
