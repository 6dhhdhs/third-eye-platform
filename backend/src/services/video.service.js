import { promises as fs } from 'node:fs'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { pool } from '../db.js'
import { config } from '../config.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { pageResult } from '../utils/pagination.js'
import { detectVideoExtension } from '../utils/file-signature.js'
import { recordLearningEvent, recordStatement } from '../utils/events.js'

const execFileAsync = promisify(execFile)
const VIDEO_DIR = path.join(config.uploadsDir, 'videos')
const POSTER_DIR = path.join(VIDEO_DIR, 'posters')

function toVideoAsset(row) {
  return {
    id: Number(row.id),
    title: row.title,
    subject: row.subject,
    gradeLevel: row.grade_level,
    category: row.category,
    description: row.description ?? '',
    videoUrl: row.video_url,
    posterUrl: row.poster_url ?? null,
    durationSeconds: Number(row.duration_seconds || 0),
    fileSizeBytes: Number(row.file_size_bytes || 0),
    sourceType: row.source_type,
    sourceCredit: row.source_credit ?? '',
    status: row.status,
    uploadedBy: row.uploaded_by ? Number(row.uploaded_by) : null,
    uploaderName: row.uploader_name ?? null,
    courseId: row.linked_course_id ? Number(row.linked_course_id) : null,
    lessonId: row.linked_lesson_id ? Number(row.linked_lesson_id) : null,
    courseTitle: row.linked_course_title ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function readMagicBytes(filePath, length = 32) {
  const fh = await fs.open(filePath, 'r')
  try {
    const buf = Buffer.alloc(length)
    const { bytesRead } = await fh.read(buf, 0, length, 0)
    return buf.subarray(0, bytesRead)
  } finally {
    await fh.close()
  }
}

async function probeDurationSeconds(filePath) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        filePath,
      ],
      { timeout: 15000 },
    )
    const sec = Math.round(Number.parseFloat(stdout.trim()))
    return Number.isFinite(sec) && sec > 0 ? sec : 0
  } catch {
    return 0
  }
}

async function generatePoster(filePath, baseName) {
  try {
    await fs.mkdir(POSTER_DIR, { recursive: true })
    const posterFile = `${baseName}.jpg`
    const posterPath = path.join(POSTER_DIR, posterFile)
    await execFileAsync(
      'ffmpeg',
      [
        '-y', '-loglevel', 'error',
        '-ss', '3',
        '-i', filePath,
        '-frames:v', '1',
        '-vf', 'scale=720:-2',
        '-q:v', '4',
        posterPath,
      ],
      { timeout: 25000 },
    )
    const stat = await fs.stat(posterPath)
    if (stat.size > 500) {
      return `/uploads/videos/posters/${posterFile}`
    }
    return null
  } catch {
    return null
  }
}

/* =========================================================
 * 学习端：浏览、筛选、播放教学视频素材库
 * ========================================================= */

export async function listPublishedVideos({ q, subject, category, page = 1, limit = 24 }) {
  const where = ["v.status = 'published'"]
  const params = []

  if (q) {
    where.push('(v.title LIKE ? OR v.description LIKE ? OR v.subject LIKE ?)')
    params.push(`%${q}%`, `%${q}%`, `%${q}%`)
  }
  if (subject) {
    where.push('v.subject = ?')
    params.push(subject)
  }
  if (category) {
    where.push('v.category = ?')
    params.push(category)
  }

  const whereSql = `WHERE ${where.join(' AND ')}`
  const [[countRow]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM video_assets v ${whereSql}`,
    params,
  )
  const [rows] = await pool.execute(
    `SELECT v.*,
            u.nickname AS uploader_name,
            (SELECT l.id FROM lessons l JOIN courses c ON c.id = l.course_id
              WHERE l.video_url = v.video_url AND c.status = 'published'
              ORDER BY l.id ASC LIMIT 1) AS linked_lesson_id,
            (SELECT l.course_id FROM lessons l JOIN courses c ON c.id = l.course_id
              WHERE l.video_url = v.video_url AND c.status = 'published'
              ORDER BY l.id ASC LIMIT 1) AS linked_course_id,
            (SELECT c.title FROM lessons l JOIN courses c ON c.id = l.course_id
              WHERE l.video_url = v.video_url AND c.status = 'published'
              ORDER BY l.id ASC LIMIT 1) AS linked_course_title
       FROM video_assets v
       LEFT JOIN users u ON u.id = v.uploaded_by
       ${whereSql}
      ORDER BY v.id ASC
      LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit],
  )

  const [facetRows] = await pool.execute(
    `SELECT subject, category, COUNT(*) AS cnt
       FROM video_assets
      WHERE status = 'published'
      GROUP BY subject, category`,
  )
  const subjects = [...new Set(facetRows.map((r) => r.subject))]
  const categories = [...new Set(facetRows.map((r) => r.category))]

  return {
    ...pageResult(rows.map(toVideoAsset), countRow.total, { page, limit }),
    facets: { subjects, categories },
  }
}

export async function getPublishedVideo(videoId) {
  const [rows] = await pool.execute(
    `SELECT v.*, u.nickname AS uploader_name
       FROM video_assets v
       LEFT JOIN users u ON u.id = v.uploaded_by
      WHERE v.id = ? AND v.status = 'published'
      LIMIT 1`,
    [videoId],
  )
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '该视频素材不存在或已下架。')
  }
  return toVideoAsset(rows[0])
}

export async function recordVideoWatch(userId, videoId) {
  const video = await getPublishedVideo(videoId)
  const conn = await pool.getConnection()
  try {
    await recordLearningEvent(conn, {
      userId,
      kind: 'course_watch',
      refType: 'video_asset',
      refId: video.id,
      detail: { title: video.title, subject: video.subject, category: video.category },
      xapi: {
        verb: 'experienced',
        objectType: 'video_asset',
        objectId: video.id,
        context: { title: video.title, subject: video.subject, category: video.category },
      },
    })
  } finally {
    conn.release()
  }
  return { recorded: true, videoId: video.id }
}

/* =========================================================
 * 管理端：视频素材库 CRUD 与本地视频上传
 * ========================================================= */

export async function listAdminVideos({ q, subject, category, status } = {}) {
  const where = ['1 = 1']
  const params = []

  if (q) {
    where.push('(v.title LIKE ? OR v.description LIKE ? OR v.source_credit LIKE ?)')
    params.push(`%${q}%`, `%${q}%`, `%${q}%`)
  }
  if (subject) {
    where.push('v.subject = ?')
    params.push(subject)
  }
  if (category) {
    where.push('v.category = ?')
    params.push(category)
  }
  if (status) {
    where.push('v.status = ?')
    params.push(status)
  }

  const [rows] = await pool.execute(
    `SELECT v.*, u.nickname AS uploader_name
       FROM video_assets v
       LEFT JOIN users u ON u.id = v.uploaded_by
      WHERE ${where.join(' AND ')}
      ORDER BY v.id DESC`,
    params,
  )
  return rows.map(toVideoAsset)
}

export async function uploadLocalVideo(adminId, file, meta) {
  if (!file || !file.path) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '请选择要上传的视频文件（MP4 或 WebM）。')
  }

  const header = await readMagicBytes(file.path, 32)
  const realExt = detectVideoExtension(header)
  if (!realExt) {
    await fs.unlink(file.path).catch(() => {})
    throw new AppError(
      415,
      ErrorCodes.UNSUPPORTED_FILE,
      '视频文件格式校验失败，仅支持真实的 MP4 或 WebM 视频文件。',
    )
  }

  // 确保最终扩展名与真实文件头一致
  const baseName = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const finalName = `${baseName}${realExt}`
  const finalPath = path.join(VIDEO_DIR, finalName)
  await fs.rename(file.path, finalPath)

  const stat = await fs.stat(finalPath)
  const probedDuration = await probeDurationSeconds(finalPath)
  const durationSeconds = probedDuration || meta.durationSeconds || 0
  const posterUrl = await generatePoster(finalPath, baseName)
  const videoUrl = `/uploads/videos/${finalName}`

  const [res] = await pool.execute(
    `INSERT INTO video_assets
      (title, subject, grade_level, category, description, video_url, poster_url,
       duration_seconds, file_size_bytes, source_type, source_credit, status, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'upload', ?, ?, ?)`,
    [
      meta.title,
      meta.subject,
      meta.gradeLevel,
      meta.category,
      meta.description || null,
      videoUrl,
      posterUrl,
      durationSeconds,
      stat.size,
      meta.sourceCredit || '教研组本地上传',
      meta.status || 'published',
      adminId,
    ],
  )

  const [rows] = await pool.execute(
    `SELECT v.*, u.nickname AS uploader_name
       FROM video_assets v LEFT JOIN users u ON u.id = v.uploaded_by
      WHERE v.id = ? LIMIT 1`,
    [res.insertId],
  )
  return toVideoAsset(rows[0])
}

export async function createExternalVideo(adminId, input) {
  const [res] = await pool.execute(
    `INSERT INTO video_assets
      (title, subject, grade_level, category, description, video_url, poster_url,
       duration_seconds, file_size_bytes, source_type, source_credit, status, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'external', ?, ?, ?)`,
    [
      input.title,
      input.subject,
      input.gradeLevel,
      input.category,
      input.description || null,
      input.videoUrl,
      input.posterUrl || null,
      input.durationSeconds || 0,
      input.sourceCredit || '外部教学资源',
      input.status || 'published',
      adminId,
    ],
  )
  const [rows] = await pool.execute(
    `SELECT v.*, u.nickname AS uploader_name
       FROM video_assets v LEFT JOIN users u ON u.id = v.uploaded_by
      WHERE v.id = ? LIMIT 1`,
    [res.insertId],
  )
  return toVideoAsset(rows[0])
}

export async function updateVideoAsset(videoId, input) {
  const [existing] = await pool.execute('SELECT id FROM video_assets WHERE id = ? LIMIT 1', [videoId])
  if (existing.length === 0) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '视频素材不存在。')
  }

  await pool.execute(
    `UPDATE video_assets
        SET title = ?, subject = ?, grade_level = ?, category = ?,
            description = ?, duration_seconds = ?, source_credit = ?, status = ?
      WHERE id = ?`,
    [
      input.title,
      input.subject,
      input.gradeLevel,
      input.category,
      input.description || null,
      input.durationSeconds || 0,
      input.sourceCredit || null,
      input.status || 'published',
      videoId,
    ],
  )
  const [rows] = await pool.execute(
    `SELECT v.*, u.nickname AS uploader_name
       FROM video_assets v LEFT JOIN users u ON u.id = v.uploaded_by
      WHERE v.id = ? LIMIT 1`,
    [videoId],
  )
  return toVideoAsset(rows[0])
}

export async function deleteVideoAsset(videoId) {
  const [rows] = await pool.execute(
    'SELECT id, video_url, poster_url, source_type FROM video_assets WHERE id = ? LIMIT 1',
    [videoId],
  )
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '视频素材不存在。')
  }
  const asset = rows[0]
  await pool.execute('DELETE FROM video_assets WHERE id = ?', [videoId])

  if (asset.source_type === 'upload') {
    if (asset.video_url?.startsWith('/uploads/videos/')) {
      await fs.unlink(path.join(VIDEO_DIR, path.basename(asset.video_url))).catch(() => {})
    }
    if (asset.poster_url?.startsWith('/uploads/videos/posters/')) {
      await fs.unlink(path.join(POSTER_DIR, path.basename(asset.poster_url))).catch(() => {})
    }
  }
  return { deleted: true, id: Number(videoId) }
}
