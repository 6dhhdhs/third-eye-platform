import * as lessonService from '../services/lesson.service.js'
import { assertId } from '../utils/content-validation.js'

/** POST /api/lessons/:id/progress */
export async function reportProgress(req, res) {
  const data = await lessonService.reportProgress(
    req.auth.userId,
    assertId(req.params.id, '课时 ID'),
    req.body || {},
  )
  res.json({ ok: true, data })
}

/** POST /api/lessons/:id/complete */
export async function complete(req, res) {
  const data = await lessonService.completeLesson(
    req.auth.userId,
    assertId(req.params.id, '课时 ID'),
    req.body || {},
  )
  res.json({ ok: true, data })
}
