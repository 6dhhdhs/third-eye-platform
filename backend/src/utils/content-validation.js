import { isValidMonth, localDateOf } from './datetime.js'
import { AppError, ErrorCodes } from './AppError.js'

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/
const PASSWORD_MAX_BYTES = 72

export const EVENT_TYPES = Object.freeze([
  '教师提问',
  '学生回应',
  '师生互动',
  '小组合作',
  '教师反馈',
  '课堂组织',
  '其他',
])

export const COURSE_CATEGORIES = Object.freeze(['必修', '专项', '示范课', '竞赛'])

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function result(errors, value) {
  return { ok: Object.keys(errors).length === 0, errors, value }
}

/** PATCH /api/users/me —— 昵称 2—20 字 */
export function validateNickname(body = {}) {
  const nickname = text(body.nickname)
  const errors = {}
  if (!nickname) errors.nickname = '请填写昵称。'
  else if ([...nickname].length < 2 || [...nickname].length > 20) {
    errors.nickname = '昵称需为 2—20 个字符。'
  } else if (CONTROL_CHARS.test(nickname)) {
    errors.nickname = '昵称包含不可见控制字符。'
  }
  return result(errors, { nickname })
}

/** PATCH /api/users/me —— 昵称、性别、年龄、个人简介 */
export function validateProfile(body = {}) {
  const nickname = text(body.nickname)
  const errors = {}
  if (!nickname) errors.nickname = '请填写昵称。'
  else if ([...nickname].length < 2 || [...nickname].length > 20) {
    errors.nickname = '昵称需为 2—20 个字符。'
  } else if (CONTROL_CHARS.test(nickname)) {
    errors.nickname = '昵称包含不可见控制字符。'
  }

  const genders = ['female', 'male', 'other', 'undisclosed']
  const gender = body.gender === undefined ? 'undisclosed' : String(body.gender)
  if (!genders.includes(gender)) {
    errors.gender = '请选择有效的性别选项。'
  }

  let age = null
  if (body.age !== undefined && body.age !== null && body.age !== '') {
    age = Number(body.age)
    if (!Number.isInteger(age) || age < 6 || age > 100) {
      errors.age = '年龄需为 6—100 之间的整数。'
    }
  }

  const bio = text(body.bio || '')
  if ([...bio].length > 200) {
    errors.bio = '个人简介不能超过 200 字。'
  }

  let examStage
  if (body.examStage !== undefined) {
    const stageVal = text(body.examStage)
    if (stageVal && stageVal !== '高中') {
      errors.examStage = '本平台专注高中信息技术教师资格证备考，学段固定为高中。'
    } else {
      examStage = '高中'
    }
  }

  let examDate
  if (body.examDate !== undefined) {
    const rawDate = text(body.examDate)
    if (!rawDate) {
      examDate = null
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
      errors.examDate = '考试日期格式需为 YYYY-MM-DD。'
    } else {
      examDate = rawDate
    }
  }

  // 支持首页快速更新报考目标（只传 examStage/examDate 时放行 nickname 校验）
  if (body.nickname === undefined && (body.examStage !== undefined || body.examDate !== undefined)) {
    delete errors.nickname
    return result(errors, { examStage, examDate })
  }

  return result(errors, { nickname, gender, age, bio, examStage, examDate })
}

/** PUT /api/users/me/password */
export function validatePasswordChange(body = {}) {
  const oldPassword = typeof body.oldPassword === 'string' ? body.oldPassword : ''
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
  const errors = {}
  if (!oldPassword) errors.oldPassword = '请输入当前密码。'
  if (!newPassword) errors.newPassword = '请输入新密码。'
  else if ([...newPassword].length < 8) errors.newPassword = '新密码至少需要 8 位字符。'
  else if (Buffer.byteLength(newPassword, 'utf8') > PASSWORD_MAX_BYTES) {
    errors.newPassword = '密码过长，请控制在 72 字节以内。'
  } else if (oldPassword && newPassword === oldPassword) {
    errors.newPassword = '新密码不能与当前密码相同。'
  }
  return result(errors, { oldPassword, newPassword })
}

/** GET /api/courses 查询参数 */
export function validateCourseQuery(query = {}) {
  const q = text(query.q)
  const subject = text(query.subject)
  const category = text(query.category)
  const errors = {}
  if (q.length > 50) errors.q = '搜索关键词不能超过 50 个字符。'
  if (subject.length > 30) errors.subject = '学科筛选条件过长。'
  if (category && !COURSE_CATEGORIES.includes(category)) {
    errors.category = '课程类型只能是：必修、专项、竞赛。'
  }
  return result(errors, {
    q,
    subject,
    category,
    page: query.page,
    limit: query.limit,
  })
}

/** POST /api/observation-tasks/:id/annotations */
export function validateAnnotation(body = {}) {
  const videoSecond = Number(body.videoSecond)
  const eventType = text(body.eventType)
  const factText = text(body.factText)
  const interpretation = text(body.interpretation)
  const errors = {}

  if (!Number.isInteger(videoSecond) || videoSecond < 0) {
    errors.videoSecond = '时间点必须是不小于 0 的整数秒。'
  }
  if (!EVENT_TYPES.includes(eventType)) {
    errors.eventType = `事件类型必须是：${EVENT_TYPES.join('、')}。`
  }
  if ([...factText].length < 10 || [...factText].length > 300) {
    errors.factText = '观察事实需为 10—300 个字符。'
  }
  if ([...interpretation].length > 1000) {
    errors.interpretation = '初步解释不能超过 1000 个字符。'
  }

  return result(errors, { videoSecond, eventType, factText, interpretation })
}

function parseAnnotationIds(raw) {
  if (!Array.isArray(raw)) return []
  const ids = raw
    .map((item) => Number(item))
    .filter((item) => Number.isSafeInteger(item) && item > 0)
  return [...new Set(ids)]
}

/** PUT review —— 草稿允许三段未写满，但不能是垃圾数据 */
export function validateReviewDraft(body = {}) {
  const factText = text(body.factText)
  const analysisText = text(body.analysisText)
  const suggestionText = text(body.suggestionText)
  const annotationIds = parseAnnotationIds(body.annotationIds)
  const errors = {}
  for (const [key, value] of Object.entries({ factText, analysisText, suggestionText })) {
    if ([...value].length > 4000) errors[key] = '单个段落不能超过 4000 个字符。'
  }
  if (annotationIds.length > 200) errors.annotationIds = '引用标注数量过多。'
  return result(errors, { factText, analysisText, suggestionText, annotationIds })
}

/** POST review/submit —— 三段各 ≥20 字，至少引用 1 条标注 */
export function validateReviewSubmit(body = {}) {
  const draft = validateReviewDraft(body)
  const { factText, analysisText, suggestionText, annotationIds } = draft.value
  const errors = { ...draft.errors }

  const sections = [
    ['factText', '观察事实', factText],
    ['analysisText', '教育学解释', analysisText],
    ['suggestionText', '改进建议', suggestionText],
  ]
  for (const [key, label, value] of sections) {
    if ([...value].length < 20) errors[key] = `${label}至少需要 20 个字符。`
  }
  if (annotationIds.length < 1) {
    errors.annotationIds = '请至少引用一条本人标注作为证据。'
  }
  return result(errors, { factText, analysisText, suggestionText, annotationIds })
}

/** POST /api/lesson-plan-submissions */
export function validateLessonPlan(body = {}) {
  const grade = text(body.grade)
  const subject = text(body.subject)
  const planTitle = text(body.planTitle)
  const lessonTitle = text(body.lessonTitle)
  const concern = text(body.concern)
  const textContent = typeof body.textContent === 'string' ? body.textContent : ''
  const errors = {}

  if (!grade) errors.grade = '请填写学段。'
  else if ([...grade].length > 20) errors.grade = '学段不能超过 20 个字符。'
  if (!subject) errors.subject = '请填写学科。'
  else if ([...subject].length > 30) errors.subject = '学科不能超过 30 个字符。'
  if (!planTitle) errors.planTitle = '请填写教案主题。'
  else if ([...planTitle].length > 100) errors.planTitle = '教案主题不能超过 100 个字符。'
  if (!lessonTitle) errors.lessonTitle = '请填写教学课题。'
  else if ([...lessonTitle].length > 100) errors.lessonTitle = '教学课题不能超过 100 个字符。'
  if ([...concern].length > 255) errors.concern = '关注点不能超过 255 个字符。'
  if (textContent && [...textContent].length > 50000) {
    errors.textContent = '教案正文不能超过 50000 个字符。'
  }
  if (textContent && [...textContent.trim()].length > 0 && [...textContent.trim()].length < 10) {
    errors.textContent = '教案正文至少需要 10 个字符。'
  }

  let prevSubmissionId = null
  if (
    body.prevSubmissionId !== undefined &&
    body.prevSubmissionId !== null &&
    body.prevSubmissionId !== ''
  ) {
    const parsedPrev = Number(body.prevSubmissionId)
    if (!Number.isSafeInteger(parsedPrev) || parsedPrev <= 0) {
      errors.prevSubmissionId = '上一版本教案 ID 无效。'
    } else {
      prevSubmissionId = parsedPrev
    }
  }

  return result(errors, {
    grade,
    subject,
    planTitle,
    lessonTitle,
    concern: concern || null,
    textContent,
    prevSubmissionId,
  })
}

/** POST /:id/reflection */
export function validateReflection(body = {}) {
  const content = text(body.text)
  const errors = {}
  if ([...content].length < 10) errors.text = '自我反思至少需要 10 个字符。'
  else if ([...content].length > 2000) errors.text = '自我反思不能超过 2000 个字符。'
  return result(errors, { text: content })
}

/** 路径参数 :id 必须是正整数，避免 NaN 带进 SQL */
export function assertId(raw, label = 'ID') {
  const value = Number(raw)
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, `${label} 无效。`)
  }
  return value
}

/** GET /api/checkins/calendar?month=YYYY-MM */
export function validateMonth(raw, timeZone = 'Asia/Shanghai', now = new Date()) {
  if (raw === undefined || raw === '') {
    return localDateOf(now, timeZone).slice(0, 7)
  }
  return isValidMonth(raw) ? raw : null
}
