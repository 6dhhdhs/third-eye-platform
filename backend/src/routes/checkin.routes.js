import { Router } from 'express'
import { calendar, create, today } from '../controllers/checkin.controller.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/today', requireAuth, today)
router.post('/', requireAuth, create)
router.get('/calendar', requireAuth, calendar)

export default router
