import { Router } from 'express'
import { complete, reportProgress } from '../controllers/lesson.controller.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.post('/:id/progress', requireAuth, reportProgress)
router.post('/:id/complete', requireAuth, complete)

export default router
