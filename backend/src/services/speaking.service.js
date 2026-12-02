import { promises as fs } from 'node:fs'
import path from 'node:path'
import { pool } from '../db.js'
import { config } from '../config.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { recordLearningEvent } from '../utils/events.js'
import { detectVideoExtension } from '../utils/file-signature.js'
import { buildSpeakingReport, SPEAKING_DISCLAIMER } from '../rules/speaking-rule.js'

const SPEAKING_VIDEO_DIR = path.join(config.uploadsDir, 'videos', 'speaking')

async function readMagic(filePath) {
  const fh = await fs.open(filePath, 'r')
  try {
    const buf = Buffer.alloc(32)
    const { bytesRead } = await fh.read(buf, 0, 32, 0)
    return buf.subarray(0, bytesRead)
  } finally {
    await fh.close()
  }
}

async function persistSpeakingVideo(userId, file) {
  if (!file || !file.path) return null
  const magic = await readMagic(file.path)
  const realExt = detectVideoExtension(magic)
  if (!realExt) {
    await fs.unlink(file.path).catch(() => {})
    throw new AppError(415, ErrorCodes.UNSUPPORTED_FILE, '试讲视频仅支持真实的 MP4 或 WebM 格式。')
  }
  await fs.mkdir(SPEAKING_VIDEO_DIR, { recursive: true })
  const finalName = `spk-u${userId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}${realExt}`
  const finalPath = path.join(SPEAKING_VIDEO_DIR, finalName)
  await fs.rename(file.path, finalPath)
  const stat = await fs.stat(finalPath)
  return {
    videoUrl: `/uploads/videos/speaking/${finalName}`,
    videoName: (file.originalname || finalName).slice(0, 255),
    videoSizeBytes: stat.size,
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

function toSubmission(row) {
  return {
    id: Number(row.id),
    mode: row.mode || 'trial',
    topic: row.topic,
    subject: row.subject,
    mentor: row.mentor ?? null,
    transcriptText: row.transcript_text ?? '',
    videoName: row.video_name ?? null,
    videoSizeBytes: Number(row.video_size_bytes || 0),
    videoUrl: row.video_url ?? null,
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

export async function createSubmission(userId, input, uploadedFile = null) {
  const savedVideo = uploadedFile ? await persistSpeakingVideo(userId, uploadedFile) : null
  const finalVideoName = savedVideo ? savedVideo.videoName : input.videoName || null
  const finalVideoSize = savedVideo ? savedVideo.videoSizeBytes : input.videoSizeBytes || 0
  const finalVideoUrl = savedVideo ? savedVideo.videoUrl : null
  const mode = input.mode === 'structured' ? 'structured' : 'trial'

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [result] = await conn.execute(
      `INSERT INTO speaking_submissions
         (user_id, mode, topic, subject, mentor, transcript_text,
          video_name, video_size_bytes, video_url, duration_seconds, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')`,
      [
        userId,
        mode,
        input.topic,
        input.subject,
        input.mentor || null,
        input.transcriptText || null,
        finalVideoName,
        finalVideoSize,
        finalVideoUrl,
        input.durationSeconds || 0,
      ],
    )
    const submissionId = Number(result.insertId)
    const report = buildSpeakingReport({ ...input, mode })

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

    await recordLearningEvent(conn, {
      userId,
      kind: 'speaking_submit',
      refType: 'speaking',
      refId: submissionId,
      detail: { mode, durationSeconds: input.durationSeconds || 0, totalScore: report.totalScore },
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
    throw new AppError(404, ErrorCodes.NOT_FOUND, '模拟试讲记录不存在。')
  }
  const [fbRows] = await pool.execute(
    `SELECT tf.score, tf.comment, tf.updated_at, u.nickname AS teacher_name
       FROM teacher_feedbacks tf
       JOIN users u ON u.id = tf.teacher_id
      WHERE tf.target_type = 'speaking' AND tf.target_id = ?
      LIMIT 1`,
    [submissionId],
  )
  const row = rows[0]
  return {
    submission: toSubmission(row),
    report: toReport(row),
    teacherFeedback: fbRows[0]
      ? {
          score: fbRows[0].score == null ? null : Number(fbRows[0].score),
          comment: fbRows[0].comment,
          teacherName: fbRows[0].teacher_name,
          updatedAt: fbRows[0].updated_at,
        }
      : null,
    simulated: true,
  }
}
