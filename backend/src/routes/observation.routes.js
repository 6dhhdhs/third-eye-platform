import { Router } from 'express'
import {
  createAnnotation,
  getConsistency,
  getReport,
  getTask,
  listTasks,
  saveDraft,
  submitReview,
} from '../controllers/observation.controller.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/', requireAuth, listTasks)
router.get('/:id', requireAuth, getTask)
router.post('/:id/annotations', requireAuth, createAnnotation)
router.get('/:id/report', requireAuth, getReport)
router.get('/:id/consistency', requireAuth, getConsistency)
router.put('/:id/review', requireAuth, saveDraft)
router.post('/:id/review/submit', requireAuth, submitReview)

export default router
