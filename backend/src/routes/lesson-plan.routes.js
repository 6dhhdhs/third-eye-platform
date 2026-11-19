import { Router } from 'express'
import { list } from '../controllers/lesson-plan.controller.js'
import { requireAuth } from '../middleware/auth.js'

/** GET /api/lesson-plans —— 我的教案记录 */
const router = Router()

router.get('/', requireAuth, list)

export default router
