import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { recordLearningEvent } from '../utils/events.js'

const MAX_SINGLE_REPORT_SECONDS = 60

async function loadLesson(db, lessonId) {
  const [rows] = await db.execute(
    `SELECT l.*, c.status AS course_status
       FROM lessons l
       JOIN courses c ON c.id = l.course_id
      WHERE l.id = ?
      LIMIT 1`,
    [lessonId],
  )
  if (rows.length === 0 || rows[0].course_status !== 'published') {
    throw new AppError(404, ErrorCodes.LESSON_NOT_FOUND, '章节不存在或课程尚未发布。')
  }
  return rows[0]
}

function validateProgressInput(body, durationSeconds) {
  const errors = {}
  const position = Number(body.position ?? 0)
  const watchedSeconds = Number(body.watchedSeconds ?? 0)
  const clientEventId =
    typeof body.clientEventId === 'string' && body.clientEventId.trim()
      ? body.clientEventId.trim().slice(0, 36)
      : null

  if (!Number.isInteger(position) || position < 0) {
    errors.position = '播放位置必须是不小于 0 的整数秒。'
  } else if (position > durationSeconds) {
    errors.position = '播放位置不能超过视频时长。'
  }

  if (!Number.isInteger(watchedSeconds) || watchedSeconds < 0) {
    errors.watchedSeconds = '观看秒数必须是不小于 0 的整数。'
  } else if (watchedSeconds > MAX_SINGLE_REPORT_SECONDS) {
    errors.watchedSeconds = `单次上报不能超过 ${MAX_SINGLE_REPORT_SECONDS} 秒。`
  }

  if (clientEventId && clientEventId.length < 8) {
    errors.clientEventId = '幂等键长度至少 8 个字符。'
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '请检查上报参数。', errors)
  }

  return { position, watchedSeconds, clientEventId }
}

/** POST /api/lessons/:id/progress */
export async function reportProgress(userId, lessonId, body) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const lesson = await loadLesson(conn, lessonId)
    const durationSeconds = Number(lesson.duration_seconds)
    const input = validateProgressInput(body, durationSeconds)

    // 先落事件：幂等键命中时整条上报视为重复，不重复累加观看时长
    const event = await recordLearningEvent(conn, {
      userId,
      kind: 'course_watch',
      refType: 'lesson',
      refId: Number(lessonId),
      detail: { watchedSeconds: input.watchedSeconds, position: input.position },
      clientEventId: input.clientEventId,
      xapi: {
        verb: 'experienced',
        objectType: 'lesson',
        objectId: lessonId,
        result: { durationSeconds: input.watchedSeconds },
        context: { courseId: Number(lesson.course_id), position: input.position },
      },
    })

    const [existingRows] = await conn.execute(
      `SELECT watched_seconds, last_position_seconds, status
         FROM learning_progress
        WHERE user_id = ? AND lesson_id = ?
        FOR UPDATE`,
      [userId, lessonId],
    )
    const existing = existingRows[0]

    if (event.duplicate) {
      await conn.commit()
      return {
        duplicate: true,
        progress: {
          lessonId: Number(lessonId),
          watchedSeconds: Number(existing?.watched_seconds ?? 0),
          lastPositionSeconds: Number(existing?.last_position_seconds ?? 0),
          status: existing?.status ?? 'not_started',
        },
      }
    }

    const previousWatched = Number(existing?.watched_seconds ?? 0)
    const nextWatched = Math.min(durationSeconds, previousWatched + input.watchedSeconds)
    const nextStatus = existing?.status === 'completed' ? 'completed' : 'in_progress'

    await conn.execute(
      `INSERT INTO learning_progress
         (user_id, lesson_id, watched_seconds, last_position_seconds, status)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         watched_seconds = ?,
         last_position_seconds = ?,
         status = IF(status = 'completed', 'completed', 'in_progress')`,
      [
        userId,
        lessonId,
        nextWatched,
        input.position,
        nextStatus,
        nextWatched,
        input.position,
      ],
    )

    await conn.commit()

    return {
      duplicate: false,
      progress: {
        lessonId: Number(lessonId),
        watchedSeconds: nextWatched,
        lastPositionSeconds: input.position,
        status: nextStatus,
      },
    }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}

/** POST /api/lessons/:id/complete */
export async function completeLesson(userId, lessonId, body = {}) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const lesson = await loadLesson(conn, lessonId)
    const clientEventId =
      typeof body.clientEventId === 'string' && body.clientEventId.trim()
        ? body.clientEventId.trim().slice(0, 36)
        : null
    const position = Math.min(
      Math.max(Number(body.position ?? lesson.duration_seconds) || 0, 0),
      Number(lesson.duration_seconds),
    )

    await conn.execute(
      `INSERT INTO learning_progress
         (user_id, lesson_id, watched_seconds, last_position_seconds, status)
       VALUES (?, ?, 0, ?, 'completed')
       ON DUPLICATE KEY UPDATE
         last_position_seconds = GREATEST(last_position_seconds, VALUES(last_position_seconds)),
         status = 'completed'`,
      [userId, lessonId, position],
    )

    const event = await recordLearningEvent(conn, {
      userId,
      kind: 'course_watch',
      refType: 'lesson',
      refId: Number(lessonId),
      detail: { completed: true },
      clientEventId,
      xapi: {
        verb: 'completed',
        objectType: 'lesson',
        objectId: lessonId,
        result: { completion: true },
        context: { courseId: Number(lesson.course_id) },
      },
    })

    await conn.commit()

    return {
      duplicate: event.duplicate,
      progress: {
        lessonId: Number(lessonId),
        lastPositionSeconds: position,
        status: 'completed',
      },
    }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}

/** 首页"继续学习"用：最近一条 in_progress 的章节 */
export async function latestInProgress(userId) {
  const [rows] = await pool.execute(
    `SELECT lp.*, l.title AS lesson_title, l.course_id, l.duration_seconds,
            c.title AS course_title
       FROM learning_progress lp
       JOIN lessons l ON l.id = lp.lesson_id
       JOIN courses c ON c.id = l.course_id
      WHERE lp.user_id = ? AND lp.status = 'in_progress' AND c.status = 'published'
      ORDER BY lp.updated_at DESC
      LIMIT 1`,
    [userId],
  )
  const row = rows[0]
  if (!row) return null
  return {
    courseId: Number(row.course_id),
    courseTitle: row.course_title,
    lessonId: Number(row.lesson_id),
    title: row.lesson_title,
    lastPositionSeconds: Number(row.last_position_seconds),
    durationSeconds: Number(row.duration_seconds),
  }
}
