import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'

const ABILITY_LABELS = {
  noticing: '课堂注意（Noticing）',
  reasoning: '教学推理（Reasoning）',
  expressing: '专业表述（Articulating）',
  plan_design: '教学设计（教案六维）',
}

/** 按目标短板维度匹配最契合的已发布课程 */
async function pickCourseForAbility(db, targetAbility) {
  const [courses] = await db.execute(
    `SELECT id, title, subject, category, summary, cover_url
       FROM courses
      WHERE status = 'published'
      ORDER BY id ASC`,
  )
  if (courses.length === 0) return null

  const keywordMap = {
    noticing: ['观察', '时间戳', '多模态'],
    reasoning: ['互动', 'FIAS', '分析'],
    expressing: ['方法论', '观察', '评课'],
    plan_design: ['教学设计', '语文', '方法论'],
  }
  const keywords = keywordMap[targetAbility] || []
  const matched = courses.find((c) =>
    keywords.some((kw) => `${c.title} ${c.summary || ''}`.includes(kw)),
  )
  return matched || courses[0]
}

/** 课堂观察提交后，根据三维短板写入个性化推荐 */
export async function generateObservationRecommendation(db, { userId, reviewId, report }) {
  const dims = [
    { key: 'noticing', score: report.noticingScore },
    { key: 'reasoning', score: report.reasoningScore },
    { key: 'expressing', score: report.expressingScore },
  ]
  dims.sort((a, b) => (a.score ?? -1) - (b.score ?? -1))
  const weakest = dims[0]
  const course = await pickCourseForAbility(db, weakest.key)
  if (!course) return null

  const reason =
    weakest.score == null
      ? `最近一次课堂观察中「${ABILITY_LABELS[weakest.key]}」证据不足，建议先补修《${course.title}》强化观察框架。`
      : `最近一次课堂观察中「${ABILITY_LABELS[weakest.key]}」相对薄弱（${weakest.score} 分），建议学习《${course.title}》针对性提升。`

  await db.execute(
    `UPDATE recommendations
        SET status = 'dismissed'
      WHERE user_id = ? AND source_type = 'observation' AND status = 'new'`,
    [userId],
  )
  await db.execute(
    `INSERT INTO recommendations
       (user_id, source_type, source_id, target_ability, resource_type, resource_id, reason, status)
     VALUES (?, 'observation', ?, ?, 'course', ?, ?, 'new')`,
    [userId, reviewId, weakest.key, course.id, reason.slice(0, 500)],
  )
  return { targetAbility: weakest.key, courseId: Number(course.id), reason }
}

/** 教案评价完成后，根据缺项或低分维度写入个性化推荐 */
export async function generatePlanRecommendation(db, { userId, submissionId, report }) {
  const course = await pickCourseForAbility(db, 'plan_design')
  if (!course) return null

  const missing = Array.isArray(report.missingItems) ? report.missingItems : []
  const reason =
    missing.length > 0
      ? `最近一份教案缺少「${missing.slice(0, 2).join('、')}」等维度证据，建议学习《${course.title}》补齐设计要素。`
      : `已完成教案六维评价（总分 ${report.totalScore ?? '待补全'}），建议结合《${course.title}》持续优化教学目标与活动一致性。`

  await db.execute(
    `UPDATE recommendations
        SET status = 'dismissed'
      WHERE user_id = ? AND source_type = 'plan_review' AND status = 'new'`,
    [userId],
  )
  await db.execute(
    `INSERT INTO recommendations
       (user_id, source_type, source_id, target_ability, resource_type, resource_id, reason, status)
     VALUES (?, 'plan_review', ?, 'plan_design', 'course', ?, ?, 'new')`,
    [userId, submissionId, course.id, reason.slice(0, 500)],
  )
  return { targetAbility: 'plan_design', courseId: Number(course.id), reason }
}

/** 查询当前用户有效个性化推荐（联表带课程信息） */
export async function listActiveRecommendations(userId, limit = 3) {
  const [rows] = await pool.execute(
    `SELECT r.id AS rec_id, r.source_type, r.target_ability, r.reason, r.created_at,
            c.id AS course_id, c.title, c.subject, c.category, c.summary, c.cover_url
       FROM recommendations r
       JOIN courses c ON c.id = r.resource_id AND r.resource_type = 'course'
      WHERE r.user_id = ? AND r.status = 'new' AND c.status = 'published'
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT ?`,
    [userId, limit],
  )
  return rows.map((row) => ({
    recommendationId: Number(row.rec_id),
    sourceType: row.source_type,
    targetAbility: row.target_ability,
    targetAbilityLabel: ABILITY_LABELS[row.target_ability] || row.target_ability,
    reason: row.reason,
    course: {
      id: Number(row.course_id),
      title: row.title,
      subject: row.subject,
      category: row.category,
      summary: row.summary ?? null,
      coverUrl: row.cover_url ?? null,
      recommendReason: row.reason,
      targetAbility: row.target_ability,
      recommendationId: Number(row.rec_id),
    },
  }))
}

/** PATCH /api/recommendations/:id */
export async function updateStatus(userId, recId, status) {
  if (!['accepted', 'dismissed'].includes(status)) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '推荐状态只能为 accepted 或 dismissed。')
  }
  const [result] = await pool.execute(
    `UPDATE recommendations SET status = ? WHERE id = ? AND user_id = ?`,
    [status, recId, userId],
  )
  if (result.affectedRows === 0) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '推荐记录不存在。')
  }
  return { id: Number(recId), status }
}
