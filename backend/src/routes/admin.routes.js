import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { assertActiveAdmin } from '../services/admin.service.js'
import * as adminController from '../controllers/admin.controller.js'

const router = Router()

async function verifyLiveAdmin(req, res, next) {
  try {
    await assertActiveAdmin(req.auth.userId)
    next()
  } catch (error) {
    next(error)
  }
}

router.use(requireAuth, requireRole('admin'), verifyLiveAdmin)

// 1. 数据总览
router.get('/overview', adminController.overview)

// 2. 题库与微课管理
router.get('/questions', adminController.listQuestions)
router.post('/questions', adminController.createQuestion)
router.post('/questions/import', adminController.importQuestions)
router.delete('/questions/:id', adminController.deleteQuestion)

router.get('/courses', adminController.listCourses)
router.post('/courses', adminController.createCourse)
router.patch('/courses/:id', adminController.updateCourse)
router.delete('/courses/:id', adminController.deleteCourse)
router.get('/courses/:id/lessons', adminController.listCourseLessons)
router.post('/courses/:id/lessons', adminController.createLesson)
router.patch('/lessons/:id', adminController.updateLesson)
router.delete('/lessons/:id', adminController.deleteLesson)

// 3. 用户与权限管理
router.get('/users', adminController.listUsers)
router.post('/users', adminController.createUser)
router.patch('/users/:id', adminController.updateUser)
router.post('/users/:id/reset-password', adminController.resetPassword)

// 4. 备考内容审阅（教案 / 模拟试讲）
router.get('/submissions', adminController.listSubmissions)

export default router
