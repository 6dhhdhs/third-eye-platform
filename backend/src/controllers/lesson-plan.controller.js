import * as planService from '../services/lesson-plan.service.js'
import {
  assertId,
  validateLessonPlan,
  validateReflection,
} from '../utils/content-validation.js'
import { assertValid } from '../utils/validation.js'
import { parsePagination } from '../utils/pagination.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'

/** GET /api/lesson-plans */
export async function list(req, res) {
  const data = await planService.listPlans(req.auth.userId, parsePagination(req.query))
  res.json({ ok: true, data })
}

/** POST /api/lesson-plan-submissions */
export async function create(req, res) {
  const input = assertValid(validateLessonPlan(req.body))
  const data = await planService.createSubmission(req.auth.userId, input)
  res.status(201).json({ ok: true, data })
}

/** PUT /api/lesson-plan-submissions/:id */
export async function update(req, res) {
  const input = assertValid(validateLessonPlan(req.body))
  const data = await planService.updateSubmission(
    req.auth.userId,
    assertId(req.params.id, '教案 ID'),
    input,
  )
  res.json({ ok: true, data })
}

/** POST /api/lesson-plan-submissions/:id/file */
export async function uploadFile(req, res) {
  if (!req.file) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '请选择要上传的教案文件。')
  }
  const data = await planService.attachFile(
    req.auth.userId,
    assertId(req.params.id, '教案 ID'),
    req.file,
  )
  res.json({ ok: true, data })
}

/** POST /api/lesson-plan-submissions/:id/analyze */
export async function analyze(req, res) {
  const data = await planService.analyze(
    req.auth.userId,
    assertId(req.params.id, '教案 ID'),
  )
  res.json({ ok: true, data })
}

/** POST /api/lesson-plan-submissions/:id/reflection */
export async function reflection(req, res) {
  const input = assertValid(validateReflection(req.body))
  const data = await planService.saveReflection(
    req.auth.userId,
    assertId(req.params.id, '教案 ID'),
    input.text,
  )
  res.json({ ok: true, data })
}

/** GET /api/lesson-plan-submissions/:id */
export async function detail(req, res) {
  const data = await planService.getSubmission(
    req.auth.userId,
    assertId(req.params.id, '教案 ID'),
  )
  res.json({ ok: true, data })
}

/** GET /api/lesson-plan-submissions/:id/report */
export async function report(req, res) {
  const data = await planService.getReport(
    req.auth.userId,
    assertId(req.params.id, '教案 ID'),
  )
  res.json({ ok: true, data })
}
