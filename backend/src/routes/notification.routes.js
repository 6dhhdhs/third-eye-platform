import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import * as notificationController from '../controllers/notification.controller.js'

const router = Router()

router.use(requireAuth)
router.get('/', notificationController.list)
router.post('/read-all', notificationController.readAll)
router.post('/:id/read', notificationController.readOne)

export default router
