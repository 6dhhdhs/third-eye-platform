import * as courseService from '../services/course.service.js'
import { assertId, validateCourseQuery } from '../utils/content-validation.js'
import { assertValid } from '../utils/validation.js'
import { parsePagination } from '../utils/pagination.js'

/** GET /api/courses */
export async function list(req, res) {
  const query = assertValid(validateCourseQuery(req.query))
  const pagination = parsePagination(req.query)
  const data = await courseService.listCourses({
    userId: req.auth.userId,
    ...query,
    ...pagination,
  })
  res.json({ ok: true, data })
}

/** GET /api/courses/:id */
export async function detail(req, res) {
  const course = await courseService.getCourseDetail(
    req.auth.userId,
    assertId(req.params.id, '课程 ID'),
  )
  res.json({ ok: true, data: { course } })
}
