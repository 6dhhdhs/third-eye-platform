import { pool } from '../db.js'
import { config } from '../config.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { pageResult } from '../utils/pagination.js'
import { hashPassword } from '../utils/password.js'
import { baseUsernameFromEmail, usernameCandidate } from '../utils/username.js'

/** 实时核验管理员账号在库内仍为 active 且 role = admin */
export async function assertActiveAdmin(userId) {
  const [rows] = await pool.execute(
    'SELECT id, role, status FROM users WHERE id = ? LIMIT 1',
    [userId],
  )
  const row = rows[0]
  if (!row) {
    throw new AppError(401, ErrorCodes.UNAUTHORIZED, '账号不存在，请重新登录。')
  }
  if (row.status === 'disabled') {
    throw new AppError(403, ErrorCodes.ACCOUNT_DISABLED, '该账号已被禁用。')
  }
  if (row.role !== 'admin') {
    throw new AppError(403, ErrorCodes.FORBIDDEN, '当前账号已不再具有管理员权限。')
  }
}

/* =========================================================
 * 1. 数据总览仪表盘
 * ========================================================= */
export async function getOverview() {
  const [
    [userStats],
    [courseStats],
    [lessonStats],
    [obsStats],
    [planStats],
    [speakingStats],
    [checkinStats],
    [xapiStats],
    [xapiVerbs],
    [recentUsers],
    [recentPlans],
    [recentReviews],
  ] = await Promise.all([
    pool.execute(`
      SELECT COUNT(*) AS total,
             SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_count,
             SUM(CASE WHEN status = 'disabled' THEN 1 ELSE 0 END) AS disabled_count,
             SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS student_count,
             SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) AS teacher_count,
             SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admin_count
        FROM users
    `),
    pool.execute(`
      SELECT COUNT(*) AS total,
             SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_count
        FROM courses
    `),
    pool.execute('SELECT COUNT(*) AS total FROM lessons'),
    pool.execute(`
      SELECT
        (SELECT COUNT(*) FROM observation_tasks) AS task_count,
        (SELECT COUNT(*) FROM observation_annotations) AS annotation_count,
        (SELECT COUNT(*) FROM observation_reviews WHERE status = 'submitted') AS review_count
    `),
    pool.execute(`
      SELECT COUNT(*) AS total,
             SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count
        FROM lesson_plan_submissions
    `),
    pool.execute('SELECT COUNT(*) AS total FROM speaking_submissions').catch(() => [[{ total: 0 }]]),
    pool.execute(`
      SELECT COUNT(*) AS total_checkins,
             COUNT(DISTINCT user_id) AS active_learners
        FROM daily_checkins
    `),
    pool.execute('SELECT COUNT(*) AS total FROM xapi_statements'),
    pool.execute(`
      SELECT verb, COUNT(*) AS cnt
        FROM xapi_statements
       GROUP BY verb
       ORDER BY cnt DESC
       LIMIT 8
    `),
    pool.execute(`
      SELECT id, username, nickname, email, role, status, created_at
        FROM users
       ORDER BY id DESC
       LIMIT 6
    `),
    pool.execute(`
      SELECT s.id, s.plan_title, s.subject, s.grade, s.status, s.created_at,
             u.nickname AS user_name, r.total_score
        FROM lesson_plan_submissions s
        JOIN users u ON u.id = s.user_id
        LEFT JOIN lesson_plan_reports r ON r.submission_id = s.id
       ORDER BY s.id DESC
       LIMIT 5
    `),
    pool.execute(`
      SELECT r.id, r.status, r.submitted_at, r.updated_at,
             t.title AS task_title, u.nickname AS user_name,
             rp.noticing_score, rp.reasoning_score, rp.expressing_score
        FROM observation_reviews r
        JOIN observation_tasks t ON t.id = r.task_id
        JOIN users u ON u.id = r.user_id
        LEFT JOIN observation_reports rp ON rp.review_id = r.id
       ORDER BY r.id DESC
       LIMIT 5
    `),
  ])

  const u = userStats[0] || {}
  const c = courseStats[0] || {}
  const o = obsStats[0] || {}
  const p = planStats[0] || {}
  const sp = speakingStats[0] || {}
  const ch = checkinStats[0] || {}

  return {
    metrics: {
      users: {
        total: Number(u.total || 0),
        active: Number(u.active_count || 0),
        disabled: Number(u.disabled_count || 0),
        students: Number(u.student_count || 0),
        teachers: Number(u.teacher_count || 0),
        admins: Number(u.admin_count || 0),
      },
      courses: {
        total: Number(c.total || 0),
        published: Number(c.published_count || 0),
        lessons: Number(lessonStats[0]?.total || 0),
      },
      observations: {
        tasks: Number(o.task_count || 0),
        annotations: Number(o.annotation_count || 0),
        reviews: Number(o.review_count || 0),
      },
      evaluations: {
        plansTotal: Number(p.total || 0),
        plansCompleted: Number(p.completed_count || 0),
        speakingTotal: Number(sp.total || 0),
      },
      checkins: {
        total: Number(ch.total_checkins || 0),
        activeLearners: Number(ch.active_learners || 0),
      },
      xapiTotal: Number(xapiStats[0]?.total || 0),
    },
    xapiVerbs: xapiVerbs.map((row) => ({
      verb: row.verb,
      count: Number(row.cnt || 0),
    })),
    recentUsers: recentUsers.map((row) => ({
      id: Number(row.id),
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      role: row.role,
      status: row.status,
      createdAt: row.created_at,
    })),
    recentPlans: recentPlans.map((row) => ({
      id: Number(row.id),
      planTitle: row.plan_title,
      subject: row.subject,
      grade: row.grade,
      status: row.status,
      userName: row.user_name,
      totalScore: row.total_score == null ? null : Number(row.total_score),
      createdAt: row.created_at,
    })),
    recentReviews: recentReviews.map((row) => ({
      id: Number(row.id),
      taskTitle: row.task_title,
      userName: row.user_name,
      status: row.status,
      noticing: row.noticing_score == null ? null : Number(row.noticing_score),
      reasoning: row.reasoning_score == null ? null : Number(row.reasoning_score),
      expressing: row.expressing_score == null ? null : Number(row.expressing_score),
      submittedAt: row.submitted_at || row.updated_at,
    })),
  }
}

/* =========================================================
 * 2. 用户与权限管理
 * ========================================================= */
export async function listUsers({ q, role, status, page, limit }) {
  const where = ['1 = 1']
  const params = []

  if (q) {
    where.push('(u.nickname LIKE ? OR u.email LIKE ? OR u.username LIKE ?)')
    params.push(`%${q}%`, `%${q}%`, `%${q}%`)
  }
  if (role) {
    where.push('u.role = ?')
    params.push(role)
  }
  if (status) {
    where.push('u.status = ?')
    params.push(status)
  }

  const whereSql = `WHERE ${where.join(' AND ')}`
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM users u ${whereSql}`,
    params,
  )
  const [rows] = await pool.execute(
    `SELECT u.id, u.username, u.nickname, u.email, u.role, u.status,
            u.gender, u.age, u.created_at,
            (SELECT COUNT(*) FROM daily_checkins dc WHERE dc.user_id = u.id) AS checkin_days,
            (SELECT COUNT(*) FROM observation_annotations oa WHERE oa.user_id = u.id) AS annotation_count,
            (SELECT COUNT(*) FROM lesson_plan_submissions lp WHERE lp.user_id = u.id) AS plan_count
       FROM users u
       ${whereSql}
      ORDER BY u.id DESC
      LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit],
  )

  return pageResult(
    rows.map((row) => ({
      id: Number(row.id),
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      role: row.role,
      status: row.status,
      gender: row.gender,
      age: row.age == null ? null : Number(row.age),
      checkinDays: Number(row.checkin_days || 0),
      annotationCount: Number(row.annotation_count || 0),
      planCount: Number(row.plan_count || 0),
      createdAt: row.created_at,
    })),
    countRows[0].total,
    { page, limit },
  )
}

export async function createUser({ nickname, email, password, role, status }) {
  const [existing] = await pool.execute(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [email],
  )
  if (existing.length > 0) {
    throw new AppError(409, ErrorCodes.EMAIL_TAKEN, '该邮箱已被占用。', {
      email: '该邮箱已被占用。',
    })
  }

  const passwordHash = await hashPassword(password)
  const base = baseUsernameFromEmail(email)

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = usernameCandidate(base, attempt)
    try {
      const [res] = await pool.execute(
        `INSERT INTO users
           (username, password_hash, nickname, email, role, status, timezone)
         VALUES (?, ?, ?, ?, ?, ?, 'Asia/Shanghai')`,
        [candidate, passwordHash, nickname, email, role, status],
      )
      const [rows] = await pool.execute(
        'SELECT id, username, nickname, email, role, status, created_at FROM users WHERE id = ?',
        [res.insertId],
      )
      return {
        id: Number(rows[0].id),
        username: rows[0].username,
        nickname: rows[0].nickname,
        email: rows[0].email,
        role: rows[0].role,
        status: rows[0].status,
        createdAt: rows[0].created_at,
      }
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY' && String(error.message).includes('uk_users_username')) {
        continue
      }
      throw error
    }
  }
  throw new AppError(409, ErrorCodes.USERNAME_TAKEN, '自动生成用户名冲突，请更换邮箱。')
}

export async function updateUser(operatorId, targetId, patch) {
  const [rows] = await pool.execute(
    'SELECT id, role, status FROM users WHERE id = ? LIMIT 1',
    [targetId],
  )
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '用户不存在。')
  }

  if (Number(operatorId) === Number(targetId)) {
    if (patch.status === 'disabled') {
      throw new AppError(400, ErrorCodes.INVALID_STATE, '不能禁用当前正在使用的管理员账号。')
    }
    if (patch.role && patch.role !== 'admin') {
      throw new AppError(400, ErrorCodes.INVALID_STATE, '不能取消当前登录账号的管理员角色。')
    }
  }

  const fields = []
  const params = []
  if (patch.nickname !== undefined) {
    fields.push('nickname = ?')
    params.push(patch.nickname)
  }
  if (patch.role !== undefined) {
    fields.push('role = ?')
    params.push(patch.role)
  }
  if (patch.status !== undefined) {
    fields.push('status = ?')
    params.push(patch.status)
  }

  params.push(targetId)
  await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params)

  const [updated] = await pool.execute(
    'SELECT id, username, nickname, email, role, status, created_at FROM users WHERE id = ?',
    [targetId],
  )
  return {
    id: Number(updated[0].id),
    username: updated[0].username,
    nickname: updated[0].nickname,
    email: updated[0].email,
    role: updated[0].role,
    status: updated[0].status,
    createdAt: updated[0].created_at,
  }
}

export async function resetUserPassword(targetId, newPassword) {
  const [rows] = await pool.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [targetId])
  if (rows.length === 0) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, '用户不存在。')
  }
  const hash = await hashPassword(newPassword)
  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, targetId])
  return { id: Number(targetId), reset: true }
}

/* =========================================================
 * 3. 课程与章节管理
 * ========================================================= */
export async function listCourses() {
  const [rows] = await pool.execute(`
    SELECT c.*,
           (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
           (SELECT COUNT(DISTINCT lp.user_id)
              FROM learning_progress lp
              JOIN lessons l2 ON l2.id = lp.lesson_id
             WHERE l2.course_id = c.id) AS learner_count
      FROM courses c
     ORDER BY c.id DESC
  `)
  return rows.map((row) => ({
    id: Number(row.id),
    title: row.title,
    subject: row.subject,
    category: row.category,
    summary: row.summary ?? '',
    coverUrl: row.cover_url ?? null,
    status: row.status,
    lessonCount: Number(row.lesson_count || 0),
    learnerCount: Number(row.learner_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }))
}

export async function createCourse(input) {
  const [res] = await pool.execute(
    `INSERT INTO courses (title, subject, category, summary, cover_url, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [input.title, input.subject, input.category, input.summary, input.coverUrl, input.status],
  )
  const [rows] = await pool.execute('SELECT * FROM courses WHERE id = ?', [res.insertId])
  return {
    id: Number(rows[0].id),
    title: rows[0].title,
    subject: rows[0].subject,
    category: rows[0].category,
    summary: rows[0].summary ?? '',
    status: rows[0].status,
    lessonCount: 0,
    learnerCount: 0,
  }
}

export async function updateCourse(courseId, input) {
  const [res] = await pool.execute(
    `UPDATE courses
        SET title = ?, subject = ?, category = ?, summary = ?, cover_url = ?, status = ?
      WHERE id = ?`,
    [
      input.title,
      input.subject,
      input.category,
      input.summary,
      input.coverUrl,
      input.status,
      courseId,
    ],
  )
  if (res.affectedRows === 0) {
    throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '课程不存在。')
  }
  const [rows] = await pool.execute('SELECT * FROM courses WHERE id = ?', [courseId])
  return {
    id: Number(rows[0].id),
    title: rows[0].title,
    subject: rows[0].subject,
    category: rows[0].category,
    summary: rows[0].summary ?? '',
    status: rows[0].status,
  }
}

export async function deleteCourse(courseId) {
  const [res] = await pool.execute('DELETE FROM courses WHERE id = ?', [courseId])
  if (res.affectedRows === 0) {
    throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '课程不存在。')
  }
  return { id: Number(courseId), deleted: true }
}

export async function listCourseLessons(courseId) {
  const [courseRows] = await pool.execute('SELECT id, title FROM courses WHERE id = ? LIMIT 1', [
    courseId,
  ])
  if (courseRows.length === 0) {
    throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '课程不存在。')
  }
  const [rows] = await pool.execute(
    'SELECT * FROM lessons WHERE course_id = ? ORDER BY sort_order ASC, id ASC',
    [courseId],
  )
  return {
    course: { id: Number(courseRows[0].id), title: courseRows[0].title },
    items: rows.map((row) => ({
      id: Number(row.id),
      courseId: Number(row.course_id),
      title: row.title,
      videoUrl: row.video_url ?? '',
      durationSeconds: Number(row.duration_seconds || 0),
      sortOrder: Number(row.sort_order || 0),
      createdAt: row.created_at,
    })),
  }
}

export async function listAllLessonsBrief() {
  const [rows] = await pool.execute(`
    SELECT l.id, l.title, l.duration_seconds, c.title AS course_title
      FROM lessons l
      JOIN courses c ON c.id = l.course_id
     ORDER BY c.id ASC, l.sort_order ASC, l.id ASC
  `)
  return rows.map((row) => ({
    id: Number(row.id),
    title: row.title,
    courseTitle: row.course_title,
    durationSeconds: Number(row.duration_seconds || 0),
  }))
}

export async function createLesson(courseId, input) {
  const [courseRows] = await pool.execute('SELECT id FROM courses WHERE id = ? LIMIT 1', [courseId])
  if (courseRows.length === 0) {
    throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '所属课程不存在。')
  }
  const [res] = await pool.execute(
    `INSERT INTO lessons (course_id, title, video_url, duration_seconds, sort_order)
     VALUES (?, ?, ?, ?, ?)`,
    [courseId, input.title, input.videoUrl, input.durationSeconds, input.sortOrder],
  )
  const [rows] = await pool.execute('SELECT * FROM lessons WHERE id = ?', [res.insertId])
  return {
    id: Number(rows[0].id),
    courseId: Number(rows[0].course_id),
    title: rows[0].title,
    videoUrl: rows[0].video_url ?? '',
    durationSeconds: Number(rows[0].duration_seconds || 0),
    sortOrder: Number(rows[0].sort_order || 0),
  }
}

export async function updateLesson(lessonId, input) {
  const [res] = await pool.execute(
    `UPDATE lessons
        SET title = ?, video_url = ?, duration_seconds = ?, sort_order = ?
      WHERE id = ?`,
    [input.title, input.videoUrl, input.durationSeconds, input.sortOrder, lessonId],
  )
  if (res.affectedRows === 0) {
    throw new AppError(404, ErrorCodes.LESSON_NOT_FOUND, '章节不存在。')
  }
  const [rows] = await pool.execute('SELECT * FROM lessons WHERE id = ?', [lessonId])
  return {
    id: Number(rows[0].id),
    courseId: Number(rows[0].course_id),
    title: rows[0].title,
    videoUrl: rows[0].video_url ?? '',
    durationSeconds: Number(rows[0].duration_seconds || 0),
    sortOrder: Number(rows[0].sort_order || 0),
  }
}

export async function deleteLesson(lessonId) {
  const [res] = await pool.execute('DELETE FROM lessons WHERE id = ?', [lessonId])
  if (res.affectedRows === 0) {
    throw new AppError(404, ErrorCodes.LESSON_NOT_FOUND, '章节不存在。')
  }
  return { id: Number(lessonId), deleted: true }
}

/* =========================================================
 * 4. 课堂观察任务管理
 * ========================================================= */
export async function listObservationTasks() {
  const [rows] = await pool.execute(`
    SELECT t.*, l.title AS lesson_title, c.title AS course_title, c.subject,
           (SELECT COUNT(*) FROM observation_annotations a WHERE a.task_id = t.id) AS annotation_count,
           (SELECT COUNT(DISTINCT a2.user_id) FROM observation_annotations a2 WHERE a2.task_id = t.id) AS observer_count,
           (SELECT COUNT(*) FROM observation_reviews r WHERE r.task_id = t.id AND r.status = 'submitted') AS submitted_reviews
      FROM observation_tasks t
      JOIN lessons l ON l.id = t.lesson_id
      JOIN courses c ON c.id = l.course_id
     ORDER BY t.id DESC
  `)
  return rows.map((row) => ({
    id: Number(row.id),
    lessonId: Number(row.lesson_id),
    lessonTitle: row.lesson_title,
    courseTitle: row.course_title,
    subject: row.subject,
    title: row.title,
    instructions: row.instructions ?? '',
    durationSeconds: Number(row.duration_seconds || 0),
    status: row.status,
    annotationCount: Number(row.annotation_count || 0),
    observerCount: Number(row.observer_count || 0),
    submittedReviews: Number(row.submitted_reviews || 0),
    createdAt: row.created_at,
  }))
}

export async function createObservationTask(input) {
  const [lessonRows] = await pool.execute('SELECT id FROM lessons WHERE id = ? LIMIT 1', [
    input.lessonId,
  ])
  if (lessonRows.length === 0) {
    throw new AppError(404, ErrorCodes.LESSON_NOT_FOUND, '所选关联章节不存在。')
  }
  const [res] = await pool.execute(
    `INSERT INTO observation_tasks (lesson_id, title, instructions, duration_seconds, status)
     VALUES (?, ?, ?, ?, ?)`,
    [input.lessonId, input.title, input.instructions, input.durationSeconds, input.status],
  )
  return { id: Number(res.insertId), ...input }
}

export async function updateObservationTask(taskId, input) {
  const [lessonRows] = await pool.execute('SELECT id FROM lessons WHERE id = ? LIMIT 1', [
    input.lessonId,
  ])
  if (lessonRows.length === 0) {
    throw new AppError(404, ErrorCodes.LESSON_NOT_FOUND, '所选关联章节不存在。')
  }
  const [res] = await pool.execute(
    `UPDATE observation_tasks
        SET lesson_id = ?, title = ?, instructions = ?, duration_seconds = ?, status = ?
      WHERE id = ?`,
    [input.lessonId, input.title, input.instructions, input.durationSeconds, input.status, taskId],
  )
  if (res.affectedRows === 0) {
    throw new AppError(404, ErrorCodes.TASK_NOT_FOUND, '观察任务不存在。')
  }
  return { id: Number(taskId), ...input }
}

export async function deleteObservationTask(taskId) {
  const [res] = await pool.execute('DELETE FROM observation_tasks WHERE id = ?', [taskId])
  if (res.affectedRows === 0) {
    throw new AppError(404, ErrorCodes.TASK_NOT_FOUND, '观察任务不存在。')
  }
  return { id: Number(taskId), deleted: true }
}

/* =========================================================
 * 5. 全站学习内容审阅（评课 / 教案 / 说课）
 * ========================================================= */
export async function listSubmissions({ type = 'plans', page, limit }) {
  const offset = (page - 1) * limit

  if (type === 'reviews') {
    const [countRows] = await pool.execute('SELECT COUNT(*) AS total FROM observation_reviews')
    const [rows] = await pool.execute(
      `SELECT r.id, r.task_id, r.status, r.fact_text, r.analysis_text, r.suggestion_text,
              r.submitted_at, r.updated_at,
              t.title AS task_title, u.nickname AS user_name, u.email AS user_email,
              rp.noticing_score, rp.reasoning_score, rp.expressing_score, rp.generated_from
         FROM observation_reviews r
         JOIN observation_tasks t ON t.id = r.task_id
         JOIN users u ON u.id = r.user_id
         LEFT JOIN observation_reports rp ON rp.review_id = r.id
        ORDER BY r.id DESC
        LIMIT ? OFFSET ?`,
      [limit, offset],
    )
    return pageResult(
      rows.map((row) => ({
        id: Number(row.id),
        taskId: Number(row.task_id),
        title: row.task_title,
        userName: row.user_name,
        userEmail: row.user_email,
        status: row.status,
        noticing: row.noticing_score == null ? null : Number(row.noticing_score),
        reasoning: row.reasoning_score == null ? null : Number(row.reasoning_score),
        expressing: row.expressing_score == null ? null : Number(row.expressing_score),
        generatedFrom: row.generated_from || 'rule',
        summary: String(row.fact_text || '').slice(0, 120),
        createdAt: row.submitted_at || row.updated_at,
      })),
      countRows[0].total,
      { page, limit },
    )
  }

  if (type === 'speaking') {
    const [countRows] = await pool
      .execute('SELECT COUNT(*) AS total FROM speaking_submissions')
      .catch(() => [[{ total: 0 }]])
    const [rows] = await pool
      .execute(
        `SELECT s.id, s.topic, s.subject, s.mentor, s.duration_seconds, s.status, s.created_at,
                u.nickname AS user_name, u.email AS user_email,
                r.total_score, r.level
           FROM speaking_submissions s
           JOIN users u ON u.id = s.user_id
           LEFT JOIN speaking_reports r ON r.submission_id = s.id
          ORDER BY s.id DESC
          LIMIT ? OFFSET ?`,
        [limit, offset],
      )
      .catch(() => [[]])
    return pageResult(
      rows.map((row) => ({
        id: Number(row.id),
        title: row.topic,
        subject: row.subject,
        mentor: row.mentor || '—',
        durationSeconds: Number(row.duration_seconds || 0),
        userName: row.user_name,
        userEmail: row.user_email,
        status: row.status,
        totalScore: row.total_score == null ? null : Number(row.total_score),
        level: row.level || '—',
        createdAt: row.created_at,
      })),
      countRows[0].total,
      { page, limit },
    )
  }

  // 默认：plans（AI 教案评价）
  const [countRows] = await pool.execute('SELECT COUNT(*) AS total FROM lesson_plan_submissions')
  const [rows] = await pool.execute(
    `SELECT s.id, s.plan_title, s.lesson_title, s.grade, s.subject, s.char_count,
            s.version, s.status, s.self_reflection, s.created_at,
            u.nickname AS user_name, u.email AS user_email,
            r.total_score, r.rubric_version
       FROM lesson_plan_submissions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN lesson_plan_reports r ON r.submission_id = s.id
      ORDER BY s.id DESC
      LIMIT ? OFFSET ?`,
    [limit, offset],
  )
  return pageResult(
    rows.map((row) => ({
      id: Number(row.id),
      title: row.plan_title,
      lessonTitle: row.lesson_title,
      grade: row.grade,
      subject: row.subject,
      charCount: Number(row.char_count || 0),
      version: Number(row.version || 1),
      status: row.status,
      hasReflection: Boolean(row.self_reflection && String(row.self_reflection).trim()),
      userName: row.user_name,
      userEmail: row.user_email,
      totalScore: row.total_score == null ? null : Number(row.total_score),
      rubricVersion: row.rubric_version || '—',
      createdAt: row.created_at,
    })),
    countRows[0].total,
    { page, limit },
  )
}

/* =========================================================
 * 6. xAPI 行为日志与系统运维状态
 * ========================================================= */
export async function listXapiLogs({ verb, q, page, limit }) {
  const where = ['1 = 1']
  const params = []
  if (verb) {
    where.push('x.verb = ?')
    params.push(verb)
  }
  if (q) {
    where.push('(u.nickname LIKE ? OR u.email LIKE ? OR x.object_type LIKE ?)')
    params.push(`%${q}%`, `%${q}%`, `%${q}%`)
  }
  const whereSql = `WHERE ${where.join(' AND ')}`
  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total
       FROM xapi_statements x
       JOIN users u ON u.id = x.actor_id
       ${whereSql}`,
    params,
  )
  const [rows] = await pool.execute(
    `SELECT x.id, x.statement_id, x.verb, x.object_type, x.object_id,
            x.result, x.context, x.stored_at,
            u.nickname AS actor_name, u.email AS actor_email
       FROM xapi_statements x
       JOIN users u ON u.id = x.actor_id
       ${whereSql}
      ORDER BY x.id DESC
      LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit],
  )
  return pageResult(
    rows.map((row) => ({
      id: Number(row.id),
      statementId: row.statement_id,
      actorName: row.actor_name,
      actorEmail: row.actor_email,
      verb: row.verb,
      objectType: row.object_type || '—',
      objectId: row.object_id || '—',
      result: row.result,
      context: row.context,
      storedAt: row.stored_at,
    })),
    countRows[0].total,
    { page, limit },
  )
}

export async function getSystemInfo() {
  const [migrations] = await pool
    .execute('SELECT version, applied_at FROM schema_migrations ORDER BY version ASC')
    .catch(() => [[]])

  const [tableRows] = await pool.execute(
    `SELECT TABLE_NAME AS name, TABLE_ROWS AS approx_rows
       FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME ASC`,
    [config.db.database],
  )

  return {
    nodeVersion: process.version,
    env: config.env,
    uptimeSeconds: Math.round(process.uptime()),
    database: config.db.database,
    ai: {
      enabled: Boolean(config.ai?.apiBase && config.ai?.apiKey && config.ai?.model),
      model: config.ai?.model || '本地规则引擎（未配置外部模型）',
    },
    migrations: migrations.map((row) => ({
      version: row.version,
      appliedAt: row.applied_at,
    })),
    tables: tableRows.map((row) => ({
      name: row.name,
      rows: Number(row.approx_rows || 0),
    })),
  }
}
