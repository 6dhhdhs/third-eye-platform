import { Router } from 'express'
import { profile } from '../controllers/profile.controller.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/', requireAuth, profile)

export default router
