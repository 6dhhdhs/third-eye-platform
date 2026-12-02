import * as speakingService from '../services/speaking.service.js'
import { assertId } from '../utils/content-validation.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'

function validateSpeakingInput(body = {}) {
  const mode = body.mode === 'structured' ? 'structured' : 'trial'
  const topic = typeof body.topic === 'string' ? body.topic.trim() : ''
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '高中信息技术'
  const mentor = typeof body.mentor === 'string' ? body.mentor.trim() : ''
  const transcriptText =
    typeof body.transcriptText === 'string' ? body.transcriptText.trim() : ''
  const videoName = typeof body.videoName === 'string' ? body.videoName.trim() : ''
  const videoSizeBytes = Math.max(0, Math.round(Number(body.videoSizeBytes) || 0))
  const durationSeconds = Math.max(0, Math.round(Number(body.durationSeconds) || 0))

  const errors = {}
  if (!topic || [...topic].length > 150) errors.topic = '说课主题必填且不超过 150 字。'
  if (!subject || [...subject].length > 50) errors.subject = '学段学科必填且不超过 50 字。'
  if ([...mentor].length > 60) errors.mentor = '指导教师名称不能超过 60 字。'
  if ([...transcriptText].length > 20000) errors.transcriptText = '说课提纲不能超过 20000 字。'

  if (Object.keys(errors).length > 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '请检查说课提交信息。', errors)
  }

  return {
    mode,
    topic,
    subject,
    mentor,
    transcriptText,
    videoName: videoName.slice(0, 255),
    videoSizeBytes,
    durationSeconds,
  }
}

export async function list(req, res) {
  const items = await speakingService.listSubmissions(req.auth.userId)
  res.json({ ok: true, data: { items, total: items.length } })
}

export async function create(req, res) {
  const input = validateSpeakingInput(req.body)
  const data = await speakingService.createSubmission(req.auth.userId, input, req.file || null)
  res.status(201).json({ ok: true, data })
}

export async function detail(req, res) {
  const data = await speakingService.getSubmissionDetail(
    req.auth.userId,
    assertId(req.params.id, '说课记录 ID'),
  )
  res.json({ ok: true, data })
}
