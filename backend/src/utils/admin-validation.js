import { COURSE_CATEGORIES } from './content-validation.js'
import { normalizeEmail } from './validation.js'

export const USER_ROLES = Object.freeze(['student', 'teacher', 'admin'])
export const USER_STATUSES = Object.freeze(['active', 'disabled'])
export const PUBLISH_STATUSES = Object.freeze(['draft', 'published', 'archived'])

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function result(errors, value) {
  return { ok: Object.keys(errors).length === 0, errors, value }
}

/** POST /api/admin/users */
export function validateAdminCreateUser(body = {}) {
  const nickname = text(body.nickname)
  const email = normalizeEmail(body.email)
  const password = typeof body.password === 'string' ? body.password : ''
  const role = text(body.role) || 'student'
  const status = text(body.status) || 'active'
  const errors = {}

  if (!nickname || [...nickname].length < 2 || [...nickname].length > 20) {
    errors.nickname = '昵称需为 2—20 个字符。'
  }
  if (!email || !EMAIL_PATTERN.test(email) || email.length > 120) {
    errors.email = '请输入有效的邮箱地址。'
  }
  if (!password || [...password].length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    errors.password = '初始密码需为 8—72 字节字符。'
  }
  if (!USER_ROLES.includes(role)) {
    errors.role = '角色仅支持 student、teacher、admin。'
  }
  if (!USER_STATUSES.includes(status)) {
    errors.status = '状态仅支持 active、disabled。'
  }

  return result(errors, { nickname, email, password, role, status })
}

/** PATCH /api/admin/users/:id */
export function validateAdminUpdateUser(body = {}) {
  const errors = {}
  const value = {}

  if (body.nickname !== undefined) {
    const nickname = text(body.nickname)
    if (!nickname || [...nickname].length < 2 || [...nickname].length > 20) {
      errors.nickname = '昵称需为 2—20 个字符。'
    } else {
      value.nickname = nickname
    }
  }
  if (body.role !== undefined) {
    const role = text(body.role)
    if (!USER_ROLES.includes(role)) {
      errors.role = '角色仅支持 student、teacher、admin。'
    } else {
      value.role = role
    }
  }
  if (body.status !== undefined) {
    const status = text(body.status)
    if (!USER_STATUSES.includes(status)) {
      errors.status = '状态仅支持 active、disabled。'
    } else {
      value.status = status
    }
  }

  if (Object.keys(value).length === 0 && Object.keys(errors).length === 0) {
    errors.body = '请至少提供一个需要更新的字段。'
  }

  return result(errors, value)
}

/** POST /api/admin/users/:id/reset-password */
export function validateAdminResetPassword(body = {}) {
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
  const errors = {}
  if (!newPassword || [...newPassword].length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72) {
    errors.newPassword = '新密码需为 8—72 字节字符。'
  }
  return result(errors, { newPassword })
}

/** POST / PATCH /api/admin/courses */
export function validateAdminCourse(body = {}) {
  const title = text(body.title)
  const subject = text(body.subject)
  const category = text(body.category) || '必修'
  const summary = text(body.summary)
  const status = text(body.status) || 'published'
  const coverUrl = text(body.coverUrl)
  const errors = {}

  if (!title || [...title].length > 150) errors.title = '课程名称必填且不超过 150 字。'
  if (!subject || [...subject].length > 30) errors.subject = '学科必填且不超过 30 字。'
  if (!COURSE_CATEGORIES.includes(category)) {
    errors.category = `课程类型只能是：${COURSE_CATEGORIES.join('、')}。`
  }
  if (!PUBLISH_STATUSES.includes(status)) {
    errors.status = '发布状态仅支持 draft、published、archived。'
  }
  if ([...summary].length > 2000) errors.summary = '课程简介不能超过 2000 字。'
  if ([...coverUrl].length > 255) errors.coverUrl = '封面地址不能超过 255 字符。'

  return result(errors, {
    title,
    subject,
    category,
    summary: summary || null,
    status,
    coverUrl: coverUrl || null,
  })
}

/** POST / PATCH /api/admin/lessons */
export function validateAdminLesson(body = {}) {
  const title = text(body.title)
  const videoUrl = text(body.videoUrl)
  const durationSeconds = Number(body.durationSeconds ?? 1800)
  const sortOrder = Number(body.sortOrder ?? 1)
  const errors = {}

  if (!title || [...title].length > 150) errors.title = '章节名称必填且不超过 150 字。'
  if ([...videoUrl].length > 500) errors.videoUrl = '视频地址过长。'
  if (!Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > 86400) {
    errors.durationSeconds = '视频时长需为 0—86400 之间的整数秒。'
  }
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    errors.sortOrder = '排序序号需为非负整数。'
  }

  return result(errors, {
    title,
    videoUrl: videoUrl || null,
    durationSeconds,
    sortOrder,
  })
}

/** POST / PATCH /api/admin/observation-tasks */
export function validateAdminObservationTask(body = {}) {
  const lessonId = Number(body.lessonId)
  const title = text(body.title)
  const instructions = text(body.instructions)
  const durationSeconds = Number(body.durationSeconds ?? 1800)
  const status = text(body.status) || 'published'
  const errors = {}

  if (!Number.isSafeInteger(lessonId) || lessonId <= 0) {
    errors.lessonId = '请选择有效的关联章节。'
  }
  if (!title || [...title].length > 150) errors.title = '任务名称必填且不超过 150 字。'
  if ([...instructions].length > 2000) errors.instructions = '任务说明不能超过 2000 字。'
  if (!Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > 86400) {
    errors.durationSeconds = '视频时长需为 0—86400 之间的整数秒。'
  }
  if (!PUBLISH_STATUSES.includes(status)) {
    errors.status = '发布状态仅支持 draft、published、archived。'
  }

  return result(errors, {
    lessonId,
    title,
    instructions: instructions || null,
    durationSeconds,
    status,
  })
}

export const VIDEO_CATEGORIES = Object.freeze([
  '课堂实录',
  '教学法微课',
  '学科示范课',
  '说课示范',
])

/** 上传或编辑视频素材元数据校验 */
export function validateVideoAssetMeta(body = {}) {
  const title = text(body.title)
  const subject = text(body.subject) || '教育通识'
  const gradeLevel = text(body.gradeLevel) || '中学'
  const category = text(body.category) || '课堂实录'
  const description = text(body.description)
  const sourceCredit = text(body.sourceCredit)
  const status = text(body.status) || 'published'
  const rawDuration = body.durationSeconds
  const durationSeconds =
    rawDuration === undefined || rawDuration === null || rawDuration === ''
      ? 0
      : Number(rawDuration)
  const errors = {}

  if (!title || [...title].length > 200) {
    errors.title = '视频标题必填且不超过 200 字。'
  }
  if ([...subject].length > 50) errors.subject = '学科名称不能超过 50 字。'
  if ([...gradeLevel].length > 50) errors.gradeLevel = '学段不能超过 50 字。'
  if (!VIDEO_CATEGORIES.includes(category)) {
    errors.category = `素材分类仅支持：${VIDEO_CATEGORIES.join('、')}。`
  }
  if (!PUBLISH_STATUSES.includes(status)) {
    errors.status = '发布状态仅支持 draft、published、archived。'
  }
  if ([...description].length > 2000) errors.description = '视频简介不能超过 2000 字。'
  if ([...sourceCredit].length > 255) errors.sourceCredit = '来源署名不能超过 255 字。'
  if (!Number.isInteger(durationSeconds) || durationSeconds < 0 || durationSeconds > 86400) {
    errors.durationSeconds = '视频时长需为 0—86400 之间的整数秒。'
  }

  return result(errors, {
    title,
    subject,
    gradeLevel,
    category,
    description,
    sourceCredit,
    status,
    durationSeconds,
  })
}

/** 登记外部视频素材链接校验 */
export function validateExternalVideoAsset(body = {}) {
  const base = validateVideoAssetMeta(body)
  const videoUrl = text(body.videoUrl)
  const posterUrl = text(body.posterUrl)
  const errors = { ...base.errors }

  if (!videoUrl || [...videoUrl].length > 500) {
    errors.videoUrl = '视频地址必填且不超过 500 字符。'
  } else if (
    !/^https?:\/\/.+/i.test(videoUrl) &&
    !videoUrl.startsWith('/uploads/videos/')
  ) {
    errors.videoUrl = '视频地址须以 http://、https:// 或 /uploads/videos/ 开头。'
  }

  if (posterUrl && [...posterUrl].length > 500) {
    errors.posterUrl = '封面地址不能超过 500 字符。'
  }

  return result(errors, {
    ...base.value,
    videoUrl,
    posterUrl: posterUrl || null,
  })
}
