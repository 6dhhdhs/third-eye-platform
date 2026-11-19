import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { pageResult } from '../utils/pagination.js'

function toCourse(row, stats) {
  const total = Number(stats?.total ?? row.lesson_count ?? 0)
  const completed = Number(stats?.completed ?? 0)
  const active = Number(stats?.active ?? 0)
  let status = 'not_started'
  if (total > 0 && completed >= total) status = 'completed'
  else if (completed > 0 || active > 0) status = 'in_progress'

  return {
    id: Number(row.id),
    title: row.title,
    subject: row.subject,
    category: row.category,
    summary: row.summary ?? null,
    coverUrl: row.cover_url ?? null,
    lessonCount: total,
    completedLessons: completed,
    progressPercent: total > 0 ? Math.round((completed / total) * 100) : 0,
    learningStatus: status,
    createdAt: row.created_at,
  }
}

async function statsByCourse(userId, courseIds) {
  if (courseIds.length === 0) return new Map()
  const placeholders = courseIds.map(() => '?').join(',')
  const [rows] = await pool.execute(
    `SELECT l.course_id,
            COUNT(*) AS total,
            SUM(CASE WHEN lp.status = 'completed' THEN 1 ELSE 0 END) AS completed,
            SUM(CASE WHEN lp.status = 'in_progress' THEN 1 ELSE 0 END) AS active
       FROM lessons l
       LEFT JOIN learning_progress lp
              ON lp.lesson_id = l.id AND lp.user_id = ?
      WHERE l.course_id IN (${placeholders})
      GROUP BY l.course_id`,
    [userId, ...courseIds],
  )
  return new Map(rows.map((row) => [Number(row.course_id), row]))
}

/** GET /api/courses */
export async function listCourses({ userId, q, subject, category, page, limit }) {
  const where = ["c.status = 'published'"]
  const params = []

  if (q) {
    where.push('(c.title LIKE ? OR c.summary LIKE ?)')
    params.push(`%${q}%`, `%${q}%`)
  }
  if (subject) {
    where.push('c.subject = ?')
    params.push(subject)
  }
  if (category) {
    where.push('c.category = ?')
    params.push(category)
  }

  const whereSql = `WHERE ${where.join(' AND ')}`

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM courses c ${whereSql}`,
    params,
  )
  const [rows] = await pool.execute(
    `SELECT c.*, (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count
       FROM courses c
       ${whereSql}
      ORDER BY c.id ASC
      LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit],
  )

  const stats = await statsByCourse(
    userId,
    rows.map((row) => Number(row.id)),
  )

  return pageResult(
    rows.map((row) => toCourse(row, stats.get(Number(row.id)))),
    countRows[0].total,
    { page, limit },
  )
}

function toLesson(row, progress) {
  return {
    id: Number(row.id),
    courseId: Number(row.course_id),
    title: row.title,
    sortOrder: Number(row.sort_order),
    durationSeconds: Number(row.duration_seconds),
    videoUrl: row.video_url ?? null,
    videoReady: Boolean(row.video_url),
    progress: progress
      ? {
          watchedSeconds: Number(progress.watched_seconds),
          lastPositionSeconds: Number(progress.last_position_seconds),
          status: progress.status,
        }
      : { watchedSeconds: 0, lastPositionSeconds: 0, status: 'not_started' },
  }
}

/** GET /api/courses/:id */
export async function getCourseDetail(userId, courseId) {
  const [courseRows] = await pool.execute(
    `SELECT * FROM courses WHERE id = ? AND status = 'published' LIMIT 1`,
    [courseId],
  )
  if (courseRows.length === 0) {
    throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '课程不存在或尚未发布。')
  }

  const [lessonRows] = await pool.execute(
    `SELECT l.*, lp.watched_seconds, lp.last_position_seconds, lp.status AS progress_status
       FROM lessons l
       LEFT JOIN learning_progress lp
              ON lp.lesson_id = l.id AND lp.user_id = ?
      WHERE l.course_id = ?
      ORDER BY l.sort_order ASC, l.id ASC`,
    [userId, courseId],
  )

  const lessons = lessonRows.map((row) =>
    toLesson(row, row.progress_status ? {
      watched_seconds: row.watched_seconds,
      last_position_seconds: row.last_position_seconds,
      status: row.progress_status,
    } : null),
  )

  const completed = lessons.filter((lesson) => lesson.progress.status === 'completed').length
  const active = lessons.filter((lesson) => lesson.progress.status === 'in_progress').length

  return {
    ...toCourse(courseRows[0], {
      total: lessons.length,
      completed,
      active,
    }),
    lessons,
  }
}

/** 供其他模块复用：确认课程已发布 */
export async function assertCoursePublished(courseId) {
  const [rows] = await pool.execute(
    `SELECT id FROM courses WHERE id = ? AND status = 'published' LIMIT 1`,
    [courseId],
  )
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '课程不存在或尚未发布。')
  }
}

/** 已完成课程 id 列表（首页推荐排除用） */
export async function completedCourseIds(userId) {
  const [rows] = await pool.execute(
    `SELECT l.course_id
       FROM lessons l
       JOIN learning_progress lp
         ON lp.lesson_id = l.id AND lp.user_id = ? AND lp.status = 'completed'
      GROUP BY l.course_id
     HAVING COUNT(*) = (SELECT COUNT(*) FROM lessons l2 WHERE l2.course_id = l.course_id)`,
    [userId],
  )
  return rows.map((row) => Number(row.course_id))
}
