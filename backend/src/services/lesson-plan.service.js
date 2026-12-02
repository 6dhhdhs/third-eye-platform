import { promises as fs } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { pageResult } from '../utils/pagination.js'
import { config } from '../config.js'
import { recordLearningEvent } from '../utils/events.js'
import {
  PLAN_DISCLAIMER,
  LESSON_PLAN_RUBRIC_VERSION,
} from '../rules/lesson-plan-rule.js'
import { evaluateLessonPlan } from './ai-evaluator.service.js'
import { extractLessonPlanText } from '../utils/document-parser.js'

const PLAN_UPLOAD_DIR = path.join(config.uploadsDir, 'plans')

function toSubmission(row) {
  return {
    id: Number(row.id),
    grade: row.grade,
    subject: row.subject,
    planTitle: row.plan_title,
    lessonTitle: row.lesson_title,
    concern: row.concern ?? null,
    charCount: Number(row.char_count),
    version: Number(row.version),
    prevSubmissionId: row.prev_submission_id == null ? null : Number(row.prev_submission_id),
    status: row.status,
    fileName: row.file_name ?? null,
    hasText: Boolean(row.has_text ?? row.text_content),
    selfReflection: row.self_reflection ?? null,
    errorMessage: row.error_message ?? null,
    totalScore: row.total_score == null ? null : Number(row.total_score),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function parseJson(value, fallback) {
  if (value == null) return fallback
  if (typeof value === 'object') return value
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function toReport(row) {
  if (!row || row.report_id == null) return null
  return {
    id: Number(row.report_id),
    submissionId: Number(row.submission_id),
    status: row.report_status,
    totalScore: row.total_score == null ? null : Number(row.total_score),
    ntceScore35: row.total_score == null ? null : Math.round((Number(row.total_score) * 35) / 100 * 10) / 10,
    dimensionResults: parseJson(row.dimension_results, []),
    textEvidence: parseJson(row.text_evidence, []),
    missingItems: parseJson(row.missing_items, []),
    suggestions: parseJson(row.suggestions, []),
    disclaimer: row.disclaimer ?? PLAN_DISCLAIMER,
    rubricVersion: row.rubric_version,
    generatedAt: row.generated_at,
    simulated: !String(row.rubric_version || '').startsWith('ai-'),
  }
}

/** GET /api/lesson-plans */
export async function listPlans(userId, { page, limit }) {
  const [countRows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM lesson_plan_submissions WHERE user_id = ?',
    [userId],
  )
  const [rows] = await pool.execute(
    `SELECT s.*, (s.text_content IS NOT NULL AND CHAR_LENGTH(s.text_content) > 0) AS has_text,
            r.total_score
       FROM lesson_plan_submissions s
       LEFT JOIN lesson_plan_reports r ON r.submission_id = s.id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT ? OFFSET ?`,
    [userId, limit, (page - 1) * limit],
  )
  return pageResult(rows.map(toSubmission), countRows[0].total, { page, limit })
}

/** POST /api/lesson-plan-submissions */
export async function createSubmission(userId, input) {
  const textContent = input.textContent?.trim() || null
  const charCount = textContent ? [...textContent].length : 0

  let version = 1
  let prevSubmissionId = null
  if (input.prevSubmissionId) {
    const prev = await loadOwned(userId, input.prevSubmissionId)
    version = Number(prev.version || 1) + 1
    prevSubmissionId = Number(prev.id)
  }

  const [result] = await pool.execute(
    `INSERT INTO lesson_plan_submissions
       (user_id, grade, subject, plan_title, lesson_title, concern,
        text_content, char_count, version, prev_submission_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      userId,
      input.grade,
      input.subject,
      input.planTitle,
      input.lessonTitle,
      input.concern,
      textContent,
      charCount,
      version,
      prevSubmissionId,
    ],
  )
  return getSubmission(userId, result.insertId)
}

async function loadOwned(userId, submissionId) {
  const [rows] = await pool.execute(
    'SELECT * FROM lesson_plan_submissions WHERE id = ? AND user_id = ? LIMIT 1',
    [submissionId, userId],
  )
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.SUBMISSION_NOT_FOUND, '教案提交不存在。')
  }
  return rows[0]
}

/**
 * multipart 头里的文件名按 latin1 解析，中文会变成乱码。
 * 只有在「按 UTF-8 重新解码后没有替换字符」时才采用，避免把本来就是 UTF-8 的名字改坏。
 */
function decodeFileName(raw) {
  const name = raw || 'lesson-plan.txt'
  if (!/[\u0080-ÿ]/.test(name)) return name
  const fixed = Buffer.from(name, 'latin1').toString('utf8')
  return fixed.includes('�') ? name : fixed
}

/** PUT /api/lesson-plan-submissions/:id —— 保存草稿（仅未分析的提交可改） */
export async function updateSubmission(userId, submissionId, input) {
  const row = await loadOwned(userId, submissionId)
  if (row.status !== 'pending' && row.status !== 'failed') {
    throw new AppError(
      409,
      ErrorCodes.INVALID_STATE,
      '这份教案已经开始分析或已完成，不能再修改；请新建一次提交。',
    )
  }

  const textContent = input.textContent?.trim() || null
  const charCount = textContent ? [...textContent].length : 0
  await pool.execute(
    `UPDATE lesson_plan_submissions
        SET grade = ?, subject = ?, plan_title = ?, lesson_title = ?, concern = ?,
            text_content = ?, char_count = ?, status = 'pending', error_message = NULL
      WHERE id = ? AND user_id = ?`,
    [
      input.grade,
      input.subject,
      input.planTitle,
      input.lessonTitle,
      input.concern,
      textContent,
      charCount,
      submissionId,
      userId,
    ],
  )
  return getSubmission(userId, submissionId)
}

/** POST /api/lesson-plan-submissions/:id/file */
export async function attachFile(userId, submissionId, file) {
  const row = await loadOwned(userId, submissionId)
  if (row.status === 'analyzing') {
    throw new AppError(409, ErrorCodes.INVALID_STATE, '正在分析中，暂时不能替换文件。')
  }

  const originalName = decodeFileName(file.originalname)
  const { ext, textContent } = await extractLessonPlanText(file.buffer, originalName)

  await fs.mkdir(PLAN_UPLOAD_DIR, { recursive: true })
  const storedName = `${userId}-${Date.now()}-${randomUUID().slice(0, 8)}${ext}`
  const storedPath = path.join(PLAN_UPLOAD_DIR, storedName)
  await fs.writeFile(storedPath, file.buffer)

  await pool.execute(
    `UPDATE lesson_plan_submissions
        SET text_content = ?, char_count = ?, file_name = ?, file_path = ?,
            status = 'pending', error_message = NULL
      WHERE id = ? AND user_id = ?`,
    [
      textContent,
      [...textContent].length,
      originalName.slice(0, 255),
      path.relative(config.uploadsDir, storedPath),
      submissionId,
      userId,
    ],
  )

  // 替换文件后清理旧磁盘文件，避免孤儿文件堆积
  if (row.file_path) {
    const oldPath = path.resolve(config.uploadsDir, row.file_path)
    if (oldPath.startsWith(PLAN_UPLOAD_DIR + path.sep)) {
      await fs.unlink(oldPath).catch(() => {})
    }
  }

  return getSubmission(userId, submissionId)
}

/** POST /api/lesson-plan-submissions/:id/analyze */
export async function analyze(userId, submissionId) {
  const row = await loadOwned(userId, submissionId)

  if (row.status === 'analyzing') {
    throw new AppError(409, ErrorCodes.CONFLICT, '该教案正在分析中，请稍后查看。')
  }

  const text = String(row.text_content || '').trim()
  if ([...text].length < 10) {
    throw new AppError(400, ErrorCodes.INVALID_STATE, '请先提供教案正文（粘贴或上传）再发起分析。')
  }

  if (row.status === 'completed') {
    return getSubmission(userId, submissionId)
  }

  // 原子状态流转，防止并发请求同时进入分析事务
  const [claim] = await pool.execute(
    `UPDATE lesson_plan_submissions
        SET status = 'analyzing', error_message = NULL
      WHERE id = ? AND user_id = ? AND status IN ('pending', 'failed')`,
    [submissionId, userId],
  )
  if (claim.affectedRows === 0) {
    throw new AppError(409, ErrorCodes.CONFLICT, '该教案正在分析中或已完成，请刷新后查看。')
  }

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const report = await evaluateLessonPlan({ text })

    await conn.execute(
      `INSERT INTO lesson_plan_reports
         (submission_id, rubric_version, status, total_score, dimension_results,
          text_evidence, missing_items, suggestions, disclaimer, generated_at)
       VALUES (?, ?, 'completed', ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE
         rubric_version = VALUES(rubric_version),
         status = VALUES(status),
         total_score = VALUES(total_score),
         dimension_results = VALUES(dimension_results),
         text_evidence = VALUES(text_evidence),
         missing_items = VALUES(missing_items),
         suggestions = VALUES(suggestions),
         disclaimer = VALUES(disclaimer),
         generated_at = UTC_TIMESTAMP()`,
      [
        submissionId,
        report.rubricVersion,
        report.totalScore,
        JSON.stringify(report.dimensionResults),
        JSON.stringify(report.textEvidence),
        JSON.stringify(report.missingItems),
        JSON.stringify(report.suggestions),
        report.disclaimer,
      ],
    )

    await conn.execute(
      `UPDATE lesson_plan_submissions
          SET status = 'completed', error_message = NULL
        WHERE id = ? AND user_id = ?`,
      [submissionId, userId],
    )

    await recordLearningEvent(conn, {
      userId,
      kind: 'plan_review_submit',
      refType: 'plan_submission',
      refId: Number(submissionId),
      detail: { totalScore: report.totalScore, rubricVersion: report.rubricVersion || LESSON_PLAN_RUBRIC_VERSION },
      xapi: {
        verb: 'completed',
        objectType: 'lesson_plan',
        objectId: submissionId,
        result: { score: report.totalScore, rubric: report.rubricVersion || LESSON_PLAN_RUBRIC_VERSION },
        context: { grade: row.grade, subject: row.subject },
      },
    })

    await conn.commit()
  } catch (error) {
    await conn.rollback()
    await pool.execute(
      `UPDATE lesson_plan_submissions
          SET status = 'failed', error_message = ?
        WHERE id = ? AND user_id = ?`,
      [String(error.message || '分析失败').slice(0, 500), submissionId, userId],
    )
    throw new AppError(500, ErrorCodes.INTERNAL_ERROR, '分析失败，请稍后重试。')
  } finally {
    conn.release()
  }

  return getSubmission(userId, submissionId)
}

/** POST /api/lesson-plan-submissions/:id/reflection */
export async function saveReflection(userId, submissionId, text) {
  const row = await loadOwned(userId, submissionId)
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    await conn.execute(
      `UPDATE lesson_plan_submissions
          SET self_reflection = ?
        WHERE id = ? AND user_id = ?`,
      [text, submissionId, userId],
    )
    // 已完成评价且反思 ≥ 10 字时写入 UTC 学习事件，供打卡资格精确判定
    if (row.status === 'completed' && [...String(text || '')].length >= 10) {
      await recordLearningEvent(conn, {
        userId,
        kind: 'plan_review_submit',
        refType: 'plan_submission',
        refId: Number(submissionId),
        detail: { reflection: true, charCount: [...String(text)].length },
        xapi: {
          verb: 'responded',
          objectType: 'lesson_plan_reflection',
          objectId: submissionId,
          result: { charCount: [...String(text)].length },
          context: { grade: row.grade, subject: row.subject },
        },
      })
    }
    await conn.commit()
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
  return getSubmission(userId, submissionId)
}

/** GET /api/lesson-plan-submissions/:id */
export async function getSubmission(userId, submissionId) {
  const [rows] = await pool.execute(
    `SELECT s.*, (s.text_content IS NOT NULL AND CHAR_LENGTH(s.text_content) > 0) AS has_text,
            r.id AS report_id, r.status AS report_status, r.total_score,
            r.dimension_results, r.text_evidence, r.missing_items, r.suggestions,
            r.disclaimer, r.rubric_version, r.generated_at
       FROM lesson_plan_submissions s
       LEFT JOIN lesson_plan_reports r ON r.submission_id = s.id
      WHERE s.id = ? AND s.user_id = ?
      LIMIT 1`,
    [submissionId, userId],
  )
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.SUBMISSION_NOT_FOUND, '教案提交不存在。')
  }
  const row = rows[0]
  const submission = toSubmission(row)
  // 只有尚未分析的提交才回传正文，供草稿恢复；已完成/分析中的正文不随详情下发。
  if (row.status === 'pending' || row.status === 'failed') {
    submission.draftText = row.text_content ?? ''
  }
  const report = toReport(row)
  const [fbRows] = await pool.execute(
    `SELECT tf.score, tf.comment, tf.updated_at, u.nickname AS teacher_name
       FROM teacher_feedbacks tf
       JOIN users u ON u.id = tf.teacher_id
      WHERE tf.target_type = 'lesson_plan' AND tf.target_id = ?
      LIMIT 1`,
    [submissionId],
  )
  const teacherFeedback = fbRows[0]
    ? {
        score: fbRows[0].score == null ? null : Number(fbRows[0].score),
        comment: fbRows[0].comment,
        teacherName: fbRows[0].teacher_name,
        updatedAt: fbRows[0].updated_at,
      }
    : null
  return {
    submission,
    report,
    teacherFeedback,
    simulated: report ? report.simulated : true,
  }
}

/** GET /api/lesson-plan-submissions/:id/report */
export async function getReport(userId, submissionId) {
  const detail = await getSubmission(userId, submissionId)
  if (!detail.report) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '该教案还没有生成评价报告。')
  }
  return {
    submission: detail.submission,
    report: detail.report,
    teacherFeedback: detail.teacherFeedback,
    simulated: detail.report.simulated,
  }
}

/** 个人中心与首页用：最近记录 */
export async function recentPlans(userId, limit = 5) {
  const [rows] = await pool.execute(
    `SELECT s.*, (s.text_content IS NOT NULL AND CHAR_LENGTH(s.text_content) > 0) AS has_text,
            r.total_score
       FROM lesson_plan_submissions s
       LEFT JOIN lesson_plan_reports r ON r.submission_id = s.id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC
      LIMIT ?`,
    [userId, limit],
  )
  return rows.map(toSubmission)
}
