import { promises as fs } from 'node:fs'
import path from 'node:path'
import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { getUserById } from './auth.service.js'
import { hashPassword, verifyPassword } from '../utils/password.js'
import { config } from '../config.js'
import { detectAvatarExtension } from '../utils/file-signature.js'

const AVATAR_DIR = path.join(config.uploadsDir, 'avatars')
const AVATAR_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

/** PATCH /api/users/me */
export async function updateProfile(userId, { nickname, gender, age, bio, examStage, examDate }) {
  const fields = []
  const params = []
  if (nickname !== undefined) { fields.push('nickname = ?'); params.push(nickname) }
  if (gender !== undefined) { fields.push('gender = ?'); params.push(gender || 'undisclosed') }
  if (age !== undefined) { fields.push('age = ?'); params.push(age ?? null) }
  if (bio !== undefined) { fields.push('bio = ?'); params.push(bio || null) }
  if (examStage !== undefined) { fields.push('exam_stage = ?'); params.push(examStage || '高中') }
  if (examDate !== undefined) { fields.push('exam_date = ?'); params.push(examDate || null) }
  if (fields.length > 0) {
    params.push(userId)
    await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params)
  }
  return getUserById(userId)
}

/** PUT /api/users/me/password */
export async function changePassword(userId, { oldPassword, newPassword }) {
  const [rows] = await pool.execute(
    'SELECT password_hash FROM users WHERE id = ? LIMIT 1',
    [userId],
  )
  if (rows.length === 0) {
    throw new AppError(401, ErrorCodes.UNAUTHORIZED, '账号不存在，请重新登录。')
  }
  const ok = await verifyPassword(oldPassword, rows[0].password_hash)
  if (!ok) {
    throw new AppError(401, ErrorCodes.INVALID_CREDENTIALS, '当前密码不正确。', {
      oldPassword: '当前密码不正确。',
    })
  }
  const hash = await hashPassword(newPassword)
  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, userId])
}

/** POST /api/users/me/avatar */
export async function updateAvatar(userId, file) {
  const claimedExt = AVATAR_TYPES[file.mimetype]
  const realExt = detectAvatarExtension(file.buffer)
  if (!claimedExt || !realExt) {
    throw new AppError(415, ErrorCodes.UNSUPPORTED_FILE, '头像仅支持真实的 jpg、png、webp 图片。')
  }
  const ext = realExt

  await fs.mkdir(AVATAR_DIR, { recursive: true })
  const fileName = `u${userId}-${Date.now()}${ext}`
  const filePath = path.join(AVATAR_DIR, fileName)
  await fs.writeFile(filePath, file.buffer)

  const [rows] = await pool.execute('SELECT avatar_url FROM users WHERE id = ?', [userId])
  const previous = rows[0]?.avatar_url
  const url = `/uploads/avatars/${fileName}`

  await pool.execute('UPDATE users SET avatar_url = ? WHERE id = ?', [url, userId])
  await removeAvatarFile(previous)

  return { avatarUrl: url, user: await getUserById(userId) }
}

/** DELETE /api/users/me/avatar */
export async function removeAvatar(userId) {
  const [rows] = await pool.execute('SELECT avatar_url FROM users WHERE id = ?', [userId])
  await pool.execute('UPDATE users SET avatar_url = NULL WHERE id = ?', [userId])
  await removeAvatarFile(rows[0]?.avatar_url)
  return { avatarUrl: null, user: await getUserById(userId) }
}

async function removeAvatarFile(url) {
  if (!url || !url.startsWith('/uploads/avatars/')) return
  const fileName = path.basename(url)
  try {
    await fs.unlink(path.join(AVATAR_DIR, fileName))
  } catch {
    /* 文件已不存在时忽略 */
  }
}
