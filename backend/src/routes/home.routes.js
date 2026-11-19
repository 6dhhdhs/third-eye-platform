import { Router } from 'express'
import { home } from '../controllers/home.controller.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

router.get('/', requireAuth, home)

export default router
