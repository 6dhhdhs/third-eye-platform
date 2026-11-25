import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { recordStatement } from '../utils/events.js'
import { buildSpeakingReport, SPEAKING_DISCLAIMER } from '../rules/speaking-rule.js'

function parseJson(value, fallback) {
  if (value == null) return fallback
  if (typeof value === 'object') return value
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function toSubmission(row) {
  return {
    id: Number(row.id),
    topic: row.topic,
    subject: row.subject,
    mentor: row.mentor ?? null,
    transcriptText: row.transcript_text ?? '',
    videoName: row.video_name ?? null,
    videoSizeBytes: Number(row.video_size_bytes || 0),
    durationSeconds: Number(row.duration_seconds || 0),
    status: row.status,
    totalScore: row.total_score == null ? null : Number(row.total_score),
    level: row.level ?? null,
    createdAt: row.created_at,
  }
}

function toReport(row) {
  if (!row || row.report_id == null) return null
  return {
    id: Number(row.report_id),
    submissionId: Number(row.id),
    rubricVersion: row.rubric_version,
    totalScore: row.total_score == null ? null : Number(row.total_score),
    level: row.level ?? null,
    dimensions: parseJson(row.dimensions, []),
    suggestions: parseJson(row.suggestions, []),
    disclaimer: row.disclaimer ?? SPEAKING_DISCLAIMER,
    generatedAt: row.generated_at,
    simulated: true,
  }
}

export async function listSubmissions(userId, limit = 20) {
  const [rows] = await pool.execute(
    `SELECT s.*, r.total_score, r.level
       FROM speaking_submissions s
       LEFT JOIN speaking_reports r ON r.submission_id = s.id
      WHERE s.user_id = ?
      ORDER BY s.created_at DESC, s.id DESC
      LIMIT ?`,
    [userId, limit],
  )
  return rows.map(toSubmission)
}

export async function createSubmission(userId, input) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [result] = await conn.execute(
      `INSERT INTO speaking_submissions
         (user_id, topic, subject, mentor, transcript_text,
          video_name, video_size_bytes, duration_seconds, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed')`,
      [
        userId,
        input.topic,
        input.subject,
        input.mentor || null,
        input.transcriptText || null,
        input.videoName || null,
        input.videoSizeBytes || 0,
        input.durationSeconds || 0,
      ],
    )
    const submissionId = Number(result.insertId)
    const report = buildSpeakingReport(input)

    await conn.execute(
      `INSERT INTO speaking_reports
         (submission_id, rubric_version, total_score, level, dimensions, suggestions, disclaimer, generated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [
        submissionId,
        report.rubricVersion,
        report.totalScore,
        report.level,
        JSON.stringify(report.dimensions),
        JSON.stringify(report.suggestions),
        report.disclaimer,
      ],
    )

    await recordStatement(conn, {
      actorId: userId,
      verb: 'submitted',
      objectType: 'speaking',
      objectId: submissionId,
      result: { score: report.totalScore, level: report.level },
      context: { subject: input.subject, durationSeconds: input.durationSeconds || 0 },
    })

    await conn.commit()
    return getSubmissionDetail(userId, submissionId)
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}

export async function getSubmissionDetail(userId, submissionId) {
  const [rows] = await pool.execute(
    `SELECT s.*, r.id AS report_id, r.rubric_version, r.total_score, r.level,
            r.dimensions, r.suggestions, r.disclaimer, r.generated_at
       FROM speaking_submissions s
       LEFT JOIN speaking_reports r ON r.submission_id = s.id
      WHERE s.id = ? AND s.user_id = ?
      LIMIT 1`,
    [submissionId, userId],
  )
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '说课实训记录不存在。')
  }
  const row = rows[0]
  return {
    submission: toSubmission(row),
    report: toReport(row),
    simulated: true,
  }
}
