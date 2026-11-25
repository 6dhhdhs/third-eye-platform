import * as observationService from '../services/observation.service.js'
import {
  assertId,
  validateAnnotation,
  validateReviewDraft,
  validateReviewSubmit,
} from '../utils/content-validation.js'
import { assertValid } from '../utils/validation.js'

/** GET /api/observation-tasks */
export async function listTasks(req, res) {
  const data = await observationService.listTasks(req.auth.userId)
  res.json({ ok: true, data: { items: data, total: data.length } })
}

/** GET /api/observation-tasks/:id */
export async function getTask(req, res) {
  const data = await observationService.getTaskDetail(
    req.auth.userId,
    assertId(req.params.id, '任务 ID'),
  )
  res.json({ ok: true, data })
}

/** POST /api/observation-tasks/:id/annotations */
export async function createAnnotation(req, res) {
  const input = assertValid(validateAnnotation(req.body))
  const annotation = await observationService.createAnnotation(
    req.auth.userId,
    assertId(req.params.id, '任务 ID'),
    input,
  )
  res.status(201).json({ ok: true, data: { annotation } })
}

/** PATCH /api/annotations/:id */
export async function updateAnnotation(req, res) {
  const input = assertValid(validateAnnotation(req.body))
  const annotation = await observationService.updateAnnotation(
    req.auth.userId,
    assertId(req.params.id, '标注 ID'),
    input,
  )
  res.json({ ok: true, data: { annotation } })
}

/** DELETE /api/annotations/:id */
export async function deleteAnnotation(req, res) {
  const data = await observationService.deleteAnnotation(
    req.auth.userId,
    assertId(req.params.id, '标注 ID'),
  )
  res.json({ ok: true, data })
}

/** PUT /api/observation-tasks/:id/review */
export async function saveDraft(req, res) {
  const input = assertValid(validateReviewDraft(req.body))
  const review = await observationService.saveReviewDraft(
    req.auth.userId,
    assertId(req.params.id, '任务 ID'),
    input,
  )
  res.json({ ok: true, data: { review } })
}

/** POST /api/observation-tasks/:id/review/submit */
export async function submitReview(req, res) {
  const input = assertValid(validateReviewSubmit(req.body))
  const data = await observationService.submitReview(
    req.auth.userId,
    assertId(req.params.id, '任务 ID'),
    input,
  )
  res.status(201).json({ ok: true, data })
}

/** GET /api/observation-tasks/:id/report */
export async function getReport(req, res) {
  const data = await observationService.getReport(
    req.auth.userId,
    assertId(req.params.id, '任务 ID'),
  )
  res.json({ ok: true, data })
}

/** GET /api/observation-tasks/:id/consistency */
export async function getConsistency(req, res) {
  const data = await observationService.getConsistency(
    req.auth.userId,
    assertId(req.params.id, '任务 ID'),
  )
  res.json({ ok: true, data })
}
