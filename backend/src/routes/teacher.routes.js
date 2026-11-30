import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { assertActiveTeacher } from '../services/teacher.service.js'
import * as teacherController from '../controllers/teacher.controller.js'

const router = Router()

async function verifyLiveTeacher(req, res, next) {
  try {
    req.teacherUser = await assertActiveTeacher(req.auth.userId)
    next()
  } catch (error) {
    next(error)
  }
}

router.use(requireAuth, requireRole('teacher', 'admin'), verifyLiveTeacher)
router.get('/overview', teacherController.overview)
router.get('/submissions', teacherController.listSubmissions)
router.post('/feedback', teacherController.submitFeedback)

export default router
