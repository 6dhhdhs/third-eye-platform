import * as adminService from '../services/admin.service.js'
import {
  validateAdminCourse,
  validateAdminCreateUser,
  validateAdminLesson,
  validateAdminObservationTask,
  validateAdminResetPassword,
  validateAdminUpdateUser,
} from '../utils/admin-validation.js'
import { assertId } from '../utils/content-validation.js'
import { parsePagination } from '../utils/pagination.js'
import { assertValid } from '../utils/validation.js'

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
  const user = await adminService.updateUser(
    req.auth.userId,
    assertId(req.params.id, '用户 ID'),
    input,
  )
  res.json({ ok: true, data: { user } })
}

export async function resetPassword(req, res) {
  const input = assertValid(validateAdminResetPassword(req.body))
  const data = await adminService.resetUserPassword(
    assertId(req.params.id, '用户 ID'),
    input.newPassword,
  )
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
  const course = await adminService.updateCourse(
    assertId(req.params.id, '课程 ID'),
    input,
  )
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

export async function listAllLessons(req, res) {
  const items = await adminService.listAllLessonsBrief()
  res.json({ ok: true, data: { items } })
}

export async function createLesson(req, res) {
  const input = assertValid(validateAdminLesson(req.body))
  const lesson = await adminService.createLesson(
    assertId(req.params.id, '课程 ID'),
    input,
  )
  res.status(201).json({ ok: true, data: { lesson } })
}

export async function updateLesson(req, res) {
  const input = assertValid(validateAdminLesson(req.body))
  const lesson = await adminService.updateLesson(
    assertId(req.params.id, '章节 ID'),
    input,
  )
  res.json({ ok: true, data: { lesson } })
}

export async function deleteLesson(req, res) {
  const data = await adminService.deleteLesson(assertId(req.params.id, '章节 ID'))
  res.json({ ok: true, data })
}

export async function listObservationTasks(req, res) {
  const items = await adminService.listObservationTasks()
  res.json({ ok: true, data: { items, total: items.length } })
}

export async function createObservationTask(req, res) {
  const input = assertValid(validateAdminObservationTask(req.body))
  const task = await adminService.createObservationTask(input)
  res.status(201).json({ ok: true, data: { task } })
}

export async function updateObservationTask(req, res) {
  const input = assertValid(validateAdminObservationTask(req.body))
  const task = await adminService.updateObservationTask(
    assertId(req.params.id, '任务 ID'),
    input,
  )
  res.json({ ok: true, data: { task } })
}

export async function deleteObservationTask(req, res) {
  const data = await adminService.deleteObservationTask(
    assertId(req.params.id, '任务 ID'),
  )
  res.json({ ok: true, data })
}

export async function listSubmissions(req, res) {
  const { page, limit } = parsePagination(req.query)
  const type = typeof req.query.type === 'string' ? req.query.type.trim() : 'plans'
  const data = await adminService.listSubmissions({ type, page, limit })
  res.json({ ok: true, data })
}

export async function listXapiLogs(req, res) {
  const { page, limit } = parsePagination(req.query)
  const data = await adminService.listXapiLogs({
    verb: typeof req.query.verb === 'string' ? req.query.verb.trim() : '',
    q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
    page,
    limit,
  })
  res.json({ ok: true, data })
}

export async function systemInfo(req, res) {
  const data = await adminService.getSystemInfo()
  res.json({ ok: true, data })
}
