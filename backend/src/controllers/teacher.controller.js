import * as teacherService from '../services/teacher.service.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'

export async function overview(req, res) {
  const data = await teacherService.getTeacherOverview(req.auth.userId)
  res.json({ ok: true, data })
}

export async function listSubmissions(req, res) {
  const type = typeof req.query.type === 'string' ? req.query.type.trim() : 'plans'
  const items = await teacherService.listStudentSubmissions(type)
  res.json({ ok: true, data: { type, items, total: items.length } })
}

export async function submitFeedback(req, res) {
  const targetType = typeof req.body?.targetType === 'string' ? req.body.targetType.trim() : ''
  const targetId = Number(req.body?.targetId)
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : ''
  const rawScore = req.body?.score
  const score =
    rawScore === '' || rawScore === null || rawScore === undefined
      ? null
      : Number(rawScore)

  const errors = {}
  if (!['lesson_plan', 'observation_review', 'speaking'].includes(targetType)) {
    errors.targetType = '点评类型无效。'
  }
  if (!Number.isSafeInteger(targetId) || targetId <= 0) {
    errors.targetId = '目标记录 ID 无效。'
  }
  if (!comment || [...comment].length < 4 || [...comment].length > 2000) {
    errors.comment = '教师评语需在 4—2000 字之间。'
  }
  if (score !== null && (!Number.isInteger(score) || score < 0 || score > 100)) {
    errors.score = '复核得分需为 0—100 之间的整数。'
  }
  if (Object.keys(errors).length > 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '请检查教师评语与分数格式。', errors)
  }

  const data = await teacherService.saveTeacherFeedback(req.teacherUser, {
    targetType,
    targetId,
    score,
    comment,
  })
  res.status(201).json({ ok: true, data })
}
