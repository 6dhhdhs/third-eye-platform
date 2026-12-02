import * as adminService from '../services/admin.service.js'
import * as quizService from '../services/quiz.service.js'
import {
  validateAdminCourse,
  validateAdminCreateUser,
  validateAdminLesson,
  validateAdminResetPassword,
  validateAdminUpdateUser,
} from '../utils/admin-validation.js'
import { assertId } from '../utils/content-validation.js'
import { parsePagination } from '../utils/pagination.js'
import { assertValid } from '../utils/validation.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'

export async function overview(req, res) {
  const data = await adminService.getOverview()
  res.json({ ok: true, data })
}

export async function listUsers(req, res) {
  const { page, limit } = parsePagination(req.query)
  const data = await adminService.listUsers({
    q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
    role: typeof req.query.role === 'string' ? req.query.role.trim() : '',
    status: typeof req.query.status === 'string' ? req.query.status.trim() : '',
    page,
    limit,
  })
  res.json({ ok: true, data })
}

export async function createUser(req, res) {
  const input = assertValid(validateAdminCreateUser(req.body))
  const user = await adminService.createUser(input)
  res.status(201).json({ ok: true, data: { user } })
}

export async function updateUser(req, res) {
  const input = assertValid(validateAdminUpdateUser(req.body))
  const user = await adminService.updateUser(req.auth.userId, assertId(req.params.id, '用户 ID'), input)
  res.json({ ok: true, data: { user } })
}

export async function resetPassword(req, res) {
  const input = assertValid(validateAdminResetPassword(req.body))
  const data = await adminService.resetUserPassword(assertId(req.params.id, '用户 ID'), input.newPassword)
  res.json({ ok: true, data })
}

export async function listCourses(req, res) {
  const items = await adminService.listCourses()
  res.json({ ok: true, data: { items, total: items.length } })
}

export async function createCourse(req, res) {
  const input = assertValid(validateAdminCourse(req.body))
  const course = await adminService.createCourse(input)
  res.status(201).json({ ok: true, data: { course } })
}

export async function updateCourse(req, res) {
  const input = assertValid(validateAdminCourse(req.body))
  const course = await adminService.updateCourse(assertId(req.params.id, '课程 ID'), input)
  res.json({ ok: true, data: { course } })
}

export async function deleteCourse(req, res) {
  const data = await adminService.deleteCourse(assertId(req.params.id, '课程 ID'))
  res.json({ ok: true, data })
}

export async function listCourseLessons(req, res) {
  const data = await adminService.listCourseLessons(assertId(req.params.id, '课程 ID'))
  res.json({ ok: true, data })
}

export async function createLesson(req, res) {
  const input = assertValid(validateAdminLesson(req.body))
  const lesson = await adminService.createLesson(assertId(req.params.id, '课程 ID'), input)
  res.status(201).json({ ok: true, data: { lesson } })
}

export async function updateLesson(req, res) {
  const input = assertValid(validateAdminLesson(req.body))
  const lesson = await adminService.updateLesson(assertId(req.params.id, '章节 ID'), input)
  res.json({ ok: true, data: { lesson } })
}

export async function deleteLesson(req, res) {
  const data = await adminService.deleteLesson(assertId(req.params.id, '章节 ID'))
  res.json({ ok: true, data })
}

export async function listQuestions(req, res) {
  const items = await quizService.listAdminQuestions({
    q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
    subject: typeof req.query.subject === 'string' ? req.query.subject.trim() : '',
    module: typeof req.query.module === 'string' ? req.query.module.trim() : '',
    qType: typeof req.query.qType === 'string' ? req.query.qType.trim() : '',
  })
  res.json({ ok: true, data: { items, total: items.length, catalog: quizService.getExamCatalog() } })
}

export async function createQuestion(req, res) {
  const body = req.body || {}
  if (!String(body.stem || '').trim() || !String(body.answer || '').trim()) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '题干与标准答案不能为空。')
  }
  const item = await quizService.createAdminQuestion(body)
  res.status(201).json({ ok: true, data: { question: item } })
}

export async function importQuestions(req, res) {
  const items = Array.isArray(req.body?.items) ? req.body.items : Array.isArray(req.body) ? req.body : []
  const data = await quizService.batchImportQuestions(items)
  res.status(201).json({ ok: true, data })
}

export async function deleteQuestion(req, res) {
  const data = await quizService.deleteAdminQuestion(assertId(req.params.id, '题目 ID'))
  res.json({ ok: true, data })
}

export async function listSubmissions(req, res) {
  const { page, limit } = parsePagination(req.query)
  const type = typeof req.query.type === 'string' ? req.query.type.trim() : 'plans'
  const data = await adminService.listSubmissions({ type, page, limit })
  res.json({ ok: true, data })
}
