import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import * as videoController from '../controllers/video.controller.js'

const router = Router()

router.use(requireAuth)
router.get('/', videoController.listPublic)
router.get('/:id', videoController.detailPublic)
router.post('/:id/watch', videoController.recordWatch)

export default router
