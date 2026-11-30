import { Router } from 'express'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { videoUpload } from '../middleware/upload.js'
import { assertActiveAdmin } from '../services/admin.service.js'
import * as adminController from '../controllers/admin.controller.js'
import * as videoController from '../controllers/video.controller.js'

const router = Router()

/** 全部后台接口必须：已登录 + JWT 角色为 admin + 库内实时仍为启用状态的 admin */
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

// 2. 用户与权限管理
router.get('/users', adminController.listUsers)
router.post('/users', adminController.createUser)
router.patch('/users/:id', adminController.updateUser)
router.post('/users/:id/reset-password', adminController.resetPassword)

// 3. 课程与章节管理
router.get('/courses', adminController.listCourses)
router.post('/courses', adminController.createCourse)
router.patch('/courses/:id', adminController.updateCourse)
router.delete('/courses/:id', adminController.deleteCourse)
router.get('/courses/:id/lessons', adminController.listCourseLessons)
router.post('/courses/:id/lessons', adminController.createLesson)
router.get('/lessons', adminController.listAllLessons)
router.patch('/lessons/:id', adminController.updateLesson)
router.delete('/lessons/:id', adminController.deleteLesson)

// 4. 观察任务管理
router.get('/observation-tasks', adminController.listObservationTasks)
router.post('/observation-tasks', adminController.createObservationTask)
router.patch('/observation-tasks/:id', adminController.updateObservationTask)
router.delete('/observation-tasks/:id', adminController.deleteObservationTask)

// 4.5 教学视频素材库管理（支持本地上传 MP4/WebM 与外链登记）
router.get('/videos', videoController.listAdmin)
router.post('/videos/upload', videoUpload, videoController.uploadAdmin)
router.post('/videos', videoController.createExternalAdmin)
router.patch('/videos/:id', videoController.updateAdmin)
router.delete('/videos/:id', videoController.removeAdmin)

// 5. 全站学习内容审阅（评课 / 教案 / 说课）
router.get('/submissions', adminController.listSubmissions)

// 6. xAPI 行为日志与系统状态
router.get('/xapi-logs', adminController.listXapiLogs)
router.get('/system', adminController.systemInfo)

export default router
