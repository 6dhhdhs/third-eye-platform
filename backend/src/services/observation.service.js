import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { recordLearningEvent, recordStatement } from '../utils/events.js'
import { evaluateObserverConsistency } from '../rules/kappa.js'
import { evaluateObservation } from './ai-evaluator.service.js'
import { generateObservationRecommendation } from './recommendation.service.js'

function toAnnotation(row) {
  return {
    id: Number(row.id),
    taskId: Number(row.task_id),
    videoSecond: Number(row.video_second),
    eventType: row.event_type,
    factText: row.fact_text,
    interpretation: row.interpretation ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function parseIds(raw) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw.map(Number)
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? value.map(Number) : []
  } catch {
    return []
  }
}

function toReview(row) {
  if (!row) return null
  return {
    id: Number(row.id),
    taskId: Number(row.task_id),
    factText: row.fact_text ?? '',
    analysisText: row.analysis_text ?? '',
    suggestionText: row.suggestion_text ?? '',
    annotationIds: parseIds(row.annotation_ids),
    status: row.status,
    submittedAt: row.submitted_at ?? null,
    updatedAt: row.updated_at,
  }
}

async function loadTask(db, taskId, { mustBePublished = true } = {}) {
  const [rows] = await db.execute(
    `SELECT t.*, l.title AS lesson_title, l.course_id, l.video_url,
            c.title AS course_title, c.subject
       FROM observation_tasks t
       JOIN lessons l ON l.id = t.lesson_id
       JOIN courses c ON c.id = l.course_id
      WHERE t.id = ?
      LIMIT 1`,
    [taskId],
  )
  const row = rows[0]
  if (!row || (mustBePublished && row.status !== 'published')) {
    throw new AppError(404, ErrorCodes.TASK_NOT_FOUND, '观察任务不存在或未发布。')
  }
  return row
}

function toTask(row) {
  return {
    id: Number(row.id),
    title: row.title,
    instructions: row.instructions ?? null,
    durationSeconds: Number(row.duration_seconds),
    status: row.status,
    lessonId: Number(row.lesson_id),
    lessonTitle: row.lesson_title,
    courseId: Number(row.course_id),
    courseTitle: row.course_title,
    subject: row.subject,
    videoUrl: row.video_url ?? null,
    videoReady: Boolean(row.video_url),
    annotationCount: Number(row.annotation_count ?? 0),
    reviewStatus: row.review_status ?? 'none',
  }
}

/** GET /api/observation-tasks */
export async function listTasks(userId) {
  const [rows] = await pool.execute(
    `SELECT t.*, l.title AS lesson_title, l.course_id, l.video_url,
            c.title AS course_title, c.subject,
            (SELECT COUNT(*) FROM observation_annotations a
              WHERE a.task_id = t.id AND a.user_id = ?) AS annotation_count,
            (SELECT r.status FROM observation_reviews r
              WHERE r.task_id = t.id AND r.user_id = ?
              ORDER BY r.id DESC LIMIT 1) AS review_status
       FROM observation_tasks t
       JOIN lessons l ON l.id = t.lesson_id
       JOIN courses c ON c.id = l.course_id
      WHERE t.status = 'published' AND c.status = 'published'
      ORDER BY t.id ASC`,
    [userId, userId],
  )
  return rows.map(toTask)
}

/** GET /api/observation-tasks/:id */
export async function getTaskDetail(userId, taskId) {
  const task = await loadTask(pool, taskId)

  const [annotationRows] = await pool.execute(
    `SELECT * FROM observation_annotations
      WHERE task_id = ? AND user_id = ?
      ORDER BY video_second ASC, id ASC`,
    [taskId, userId],
  )
  const [reviewRows] = await pool.execute(
    `SELECT * FROM observation_reviews
      WHERE task_id = ? AND user_id = ?
      ORDER BY id DESC LIMIT 1`,
    [taskId, userId],
  )

  return {
    task: toTask(task),
    annotations: annotationRows.map(toAnnotation),
    review: toReview(reviewRows[0]),
  }
}

async function assertAnnotationsOwned(db, userId, taskId, ids) {
  if (ids.length === 0) return
  const placeholders = ids.map(() => '?').join(',')
  const [rows] = await db.execute(
    `SELECT id FROM observation_annotations
      WHERE user_id = ? AND task_id = ? AND id IN (${placeholders})`,
    [userId, taskId, ...ids],
  )
  if (rows.length !== ids.length) {
    throw new AppError(404, ErrorCodes.ANNOTATION_NOT_FOUND, '引用的标注不存在。')
  }
}

/** POST /api/observation-tasks/:id/annotations */
export async function createAnnotation(userId, taskId, input) {
  const task = await loadTask(pool, taskId)
  if (input.videoSecond > Number(task.duration_seconds)) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '标注时间点超出视频时长。', {
      videoSecond: `时间点不能超过 ${task.duration_seconds} 秒。`,
    })
  }

  const [result] = await pool.execute(
    `INSERT INTO observation_annotations
       (task_id, user_id, video_second, event_type, fact_text, interpretation)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [taskId, userId, input.videoSecond, input.eventType, input.factText, input.interpretation || null],
  )
  const annotationId = Number(result.insertId)

  // 标注只写 xAPI，不写 learning_events：后者只记录"计入打卡资格"的三类行为
  await recordStatement(pool, {
    actorId: userId,
    verb: 'answered',
    objectType: 'observation_task',
    objectId: taskId,
    result: { eventType: input.eventType },
    context: { videoSecond: input.videoSecond, annotationId },
  })

  const [rows] = await pool.execute('SELECT * FROM observation_annotations WHERE id = ?', [
    annotationId,
  ])
  return toAnnotation(rows[0])
}

/** PATCH /api/annotations/:id */
export async function updateAnnotation(userId, annotationId, input) {
  const [rows] = await pool.execute(
    `SELECT a.*, t.duration_seconds
       FROM observation_annotations a
       JOIN observation_tasks t ON t.id = a.task_id
      WHERE a.id = ? AND a.user_id = ?
      LIMIT 1`,
    [annotationId, userId],
  )
  const row = rows[0]
  if (!row) {
    throw new AppError(404, ErrorCodes.ANNOTATION_NOT_FOUND, '标注不存在。')
  }
  if (input.videoSecond > Number(row.duration_seconds)) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '标注时间点超出视频时长。', {
      videoSecond: `时间点不能超过 ${row.duration_seconds} 秒。`,
    })
  }

  await pool.execute(
    `UPDATE observation_annotations
        SET video_second = ?, event_type = ?, fact_text = ?, interpretation = ?
      WHERE id = ? AND user_id = ?`,
    [input.videoSecond, input.eventType, input.factText, input.interpretation || null, annotationId, userId],
  )
  const [updated] = await pool.execute('SELECT * FROM observation_annotations WHERE id = ?', [
    annotationId,
  ])
  return toAnnotation(updated[0])
}

/** DELETE /api/annotations/:id */
export async function deleteAnnotation(userId, annotationId) {
  const [result] = await pool.execute(
    'DELETE FROM observation_annotations WHERE id = ? AND user_id = ?',
    [annotationId, userId],
  )
  if (result.affectedRows === 0) {
    throw new AppError(404, ErrorCodes.ANNOTATION_NOT_FOUND, '标注不存在。')
  }

  // 评课草稿里若引用过这条标注，同步剔除，避免留下悬空证据
  const [reviews] = await pool.execute(
    'SELECT id, annotation_ids FROM observation_reviews WHERE user_id = ? AND annotation_ids IS NOT NULL',
    [userId],
  )
  for (const review of reviews) {
    const ids = parseIds(review.annotation_ids)
    if (!ids.includes(Number(annotationId))) continue
    const next = ids.filter((id) => id !== Number(annotationId))
    await pool.execute('UPDATE observation_reviews SET annotation_ids = ? WHERE id = ?', [
      JSON.stringify(next),
      review.id,
    ])
  }

  return { id: Number(annotationId), deleted: true }
}

async function upsertReview(db, userId, taskId, { factText, analysisText, suggestionText, annotationIds, status }) {
  const [existingRows] = await db.execute(
    `SELECT id, status FROM observation_reviews
      WHERE task_id = ? AND user_id = ?
      ORDER BY id DESC LIMIT 1`,
    [taskId, userId],
  )
  const existing = existingRows[0]
  // 已提交过的评课再保存草稿时不降级：否则报告会因 status 变回 draft 而查不到。
  const nextStatus =
    status === 'draft' && existing?.status === 'submitted' ? 'submitted' : status
  const submittedSql =
    nextStatus === 'submitted' ? 'COALESCE(submitted_at, UTC_TIMESTAMP())' : 'NULL'

  if (existing) {
    const reviewId = Number(existing.id)
    await db.execute(
      `UPDATE observation_reviews
          SET fact_text = ?, analysis_text = ?, suggestion_text = ?,
              annotation_ids = ?, status = ?,
              submitted_at = ${submittedSql}
        WHERE id = ?`,
      [
        factText,
        analysisText,
        suggestionText,
        JSON.stringify(annotationIds),
        nextStatus,
        reviewId,
      ],
    )
    return reviewId
  }

  const [result] = await db.execute(
    `INSERT INTO observation_reviews
       (task_id, user_id, fact_text, analysis_text, suggestion_text,
        annotation_ids, status, submitted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ${submittedSql})`,
    [
      taskId,
      userId,
      factText,
      analysisText,
      suggestionText,
      JSON.stringify(annotationIds),
      nextStatus,
    ],
  )
  return Number(result.insertId)
}

/** PUT /api/observation-tasks/:id/review */
export async function saveReviewDraft(userId, taskId, input) {
  await loadTask(pool, taskId)
  await assertAnnotationsOwned(pool, userId, taskId, input.annotationIds)
  const reviewId = await upsertReview(pool, userId, taskId, {
    ...input,
    status: 'draft',
  })
  const [rows] = await pool.execute('SELECT * FROM observation_reviews WHERE id = ?', [reviewId])
  return toReview(rows[0])
}

function toReport(row) {
  if (!row) return null
  const parse = (value, fallback) => {
    if (value == null) return fallback
    if (typeof value === 'object') return value
    try {
      return JSON.parse(value)
    } catch {
      return fallback
    }
  }
  return {
    id: row.id == null ? null : Number(row.id),
    reviewId: row.review_id == null ? null : Number(row.review_id),
    noticingScore: row.noticing_score == null ? null : Number(row.noticing_score),
    reasoningScore: row.reasoning_score == null ? null : Number(row.reasoning_score),
    expressingScore: row.expressing_score == null ? null : Number(row.expressing_score),
    strengths: parse(row.strengths, []),
    improvements: parse(row.improvements, []),
    evidence: parse(row.evidence, {}),
    generatedFrom: row.generated_from ?? 'rule',
    rubricVersion: row.rubric_version ?? null,
    generatedAt: row.generated_at,
    simulated: (row.generated_from ?? 'rule') === 'rule',
  }
}

/** POST /api/observation-tasks/:id/review/submit */
export async function submitReview(userId, taskId, input) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const task = await loadTask(conn, taskId)
    await assertAnnotationsOwned(conn, userId, taskId, input.annotationIds)

    const reviewId = await upsertReview(conn, userId, taskId, {
      ...input,
      status: 'submitted',
    })

    const [annotationRows] = await conn.execute(
      'SELECT * FROM observation_annotations WHERE user_id = ? AND task_id = ? ORDER BY video_second',
      [userId, taskId],
    )
    const report = await evaluateObservation({
      ...input,
      annotations: annotationRows,
    })

    await conn.execute(
      `INSERT INTO observation_reports
         (review_id, noticing_score, reasoning_score, expressing_score,
          strengths, improvements, evidence, generated_from, rubric_version, generated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE
         noticing_score = VALUES(noticing_score),
         reasoning_score = VALUES(reasoning_score),
         expressing_score = VALUES(expressing_score),
         strengths = VALUES(strengths),
         improvements = VALUES(improvements),
         evidence = VALUES(evidence),
         generated_from = VALUES(generated_from),
         rubric_version = VALUES(rubric_version),
         generated_at = UTC_TIMESTAMP()`,
      [
        reviewId,
        report.noticingScore,
        report.reasoningScore,
        report.expressingScore,
        JSON.stringify(report.strengths),
        JSON.stringify(report.improvements),
        JSON.stringify(report.evidence),
        report.generatedFrom || 'rule',
        report.rubricVersion,
      ],
    )

    await generateObservationRecommendation(conn, {
      userId,
      reviewId,
      report,
    })

    await recordLearningEvent(conn, {
      userId,
      kind: 'observation_submit',
      refType: 'observation_task',
      refId: Number(taskId),
      detail: { reviewId, annotationCount: annotationRows.length },
      xapi: {
        verb: 'submitted',
        objectType: 'observation_task',
        objectId: taskId,
        result: {
          noticing: report.noticingScore,
          reasoning: report.reasoningScore,
          expressing: report.expressingScore,
        },
        context: { courseId: Number(task.course_id) },
      },
    })

    await conn.commit()

    const [reportRows] = await pool.execute(
      'SELECT * FROM observation_reports WHERE review_id = ? LIMIT 1',
      [reviewId],
    )
    return {
      taskId: Number(taskId),
      reviewId,
      report: toReport(reportRows[0]),
      annotations: annotationRows.map(toAnnotation),
      simulated: true,
    }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}

/** GET /api/observation-tasks/:id/consistency —— 多观察者一致性（Cohen's Kappa） */
export async function getConsistency(userId, taskId) {
  await loadTask(pool, taskId)
  const [allRows] = await pool.execute(
    `SELECT user_id, video_second, event_type
       FROM observation_annotations
      WHERE task_id = ?
      ORDER BY user_id ASC, video_second ASC`,
    [taskId],
  )
  const userAnnotations = []
  const byPeer = new Map()
  for (const row of allRows) {
    const uid = Number(row.user_id)
    if (uid === Number(userId)) {
      userAnnotations.push(row)
    } else {
      if (!byPeer.has(uid)) byPeer.set(uid, [])
      byPeer.get(uid).push(row)
    }
  }
  const peerGroups = [...byPeer.entries()].map(([peerUserId, annotations]) => ({
    peerUserId,
    annotations,
  }))
  return evaluateObserverConsistency({
    userAnnotations,
    peerGroups,
    windowSeconds: 15,
  })
}

/** GET /api/observation-tasks/:id/report */
export async function getReport(userId, taskId) {
  await loadTask(pool, taskId)
  const [rows] = await pool.execute(
    `SELECT rp.*, r.status, r.submitted_at, r.annotation_ids, r.id AS review_id_ref
       FROM observation_reviews r
       LEFT JOIN observation_reports rp ON rp.review_id = r.id
      WHERE r.task_id = ? AND r.user_id = ? AND r.status = 'submitted'
      ORDER BY r.id DESC LIMIT 1`,
    [taskId, userId],
  )
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '还没有提交过评课，暂无报告。')
  }
  const [annotationRows] = await pool.execute(
    'SELECT * FROM observation_annotations WHERE user_id = ? AND task_id = ? ORDER BY video_second',
    [userId, taskId],
  )
  const consistency = await getConsistency(userId, taskId)
  return {
    taskId: Number(taskId),
    report: toReport(rows[0]),
    annotationIds: parseIds(rows[0].annotation_ids),
    annotations: annotationRows.map(toAnnotation),
    consistency,
    simulated: (rows[0].generated_from ?? 'rule') === 'rule',
  }
}
