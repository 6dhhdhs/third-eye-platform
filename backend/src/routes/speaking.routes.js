import { Router } from 'express'
import { create, detail, list } from '../controllers/speaking.controller.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/', requireAuth, list)
router.post('/', requireAuth, create)
router.get('/:id', requireAuth, detail)

export default router
