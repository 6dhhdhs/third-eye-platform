import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { pageResult } from '../utils/pagination.js'
import { hashPassword } from '../utils/password.js'
import { baseUsernameFromEmail, usernameCandidate } from '../utils/username.js'

export async function assertActiveAdmin(userId) {
  const [rows] = await pool.execute('SELECT id, role, status FROM users WHERE id = ? LIMIT 1', [userId])
  const row = rows[0]
  if (!row) throw new AppError(401, ErrorCodes.UNAUTHORIZED, '账号不存在，请重新登录。')
  if (row.status === 'disabled') throw new AppError(403, ErrorCodes.ACCOUNT_DISABLED, '该账号已被禁用。')
  if (row.role !== 'admin') throw new AppError(403, ErrorCodes.FORBIDDEN, '当前账号无管理员权限。')
}

/* 1. 数据总览 */
export async function getOverview() {
  const [
    [userStats],
    [courseStats],
    [lessonStats],
    [quizStats],
    [planStats],
    [speakingStats],
    [checkinStats],
    [recentUsers],
    [recentPlans],
    [recentSpeaking],
  ] = await Promise.all([
    pool.execute(`
      SELECT COUNT(*) AS total,
             SUM(CASE WHEN role = 'student' THEN 1 ELSE 0 END) AS student_count,
             SUM(CASE WHEN role = 'teacher' THEN 1 ELSE 0 END) AS teacher_count,
             SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admin_count
        FROM users`),
    pool.execute("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published_count FROM courses"),
    pool.execute('SELECT COUNT(*) AS total FROM lessons'),
    pool.execute(`
      SELECT (SELECT COUNT(*) FROM quiz_questions) AS question_count,
             (SELECT COUNT(*) FROM quiz_attempts) AS attempt_count,
             (SELECT COALESCE(SUM(total_count), 0) FROM quiz_attempts) AS total_answered`),
    pool.execute("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_count FROM lesson_plan_submissions"),
    pool.execute('SELECT COUNT(*) AS total FROM speaking_submissions'),
    pool.execute('SELECT COUNT(*) AS total_checkins, COUNT(DISTINCT user_id) AS active_learners FROM daily_checkins'),
    pool.execute('SELECT id, username, nickname, email, role, status, exam_stage, created_at FROM users ORDER BY id DESC LIMIT 6'),
    pool.execute(`
      SELECT s.id, s.plan_title, s.grade, s.subject, s.status, s.created_at,
             u.nickname AS user_name, r.total_score
        FROM lesson_plan_submissions s
        JOIN users u ON u.id = s.user_id
        LEFT JOIN lesson_plan_reports r ON r.submission_id = s.id
       ORDER BY s.id DESC LIMIT 5`),
    pool.execute(`
      SELECT s.id, s.topic, s.mode, s.duration_seconds, s.created_at,
             u.nickname AS user_name, r.total_score, r.level
        FROM speaking_submissions s
        JOIN users u ON u.id = s.user_id
        LEFT JOIN speaking_reports r ON r.submission_id = s.id
       ORDER BY s.id DESC LIMIT 5`),
  ])

  const u = userStats[0] || {}
  const c = courseStats[0] || {}
  const q = quizStats[0] || {}
  const p = planStats[0] || {}
  const sp = speakingStats[0] || {}
  const ch = checkinStats[0] || {}

  return {
    metrics: {
      users: {
        total: Number(u.total || 0),
        students: Number(u.student_count || 0),
        teachers: Number(u.teacher_count || 0),
        admins: Number(u.admin_count || 0),
      },
      courses: {
        total: Number(c.total || 0),
        published: Number(c.published_count || 0),
        lessons: Number(lessonStats[0]?.total || 0),
      },
      quiz: {
        questions: Number(q.question_count || 0),
        attempts: Number(q.attempt_count || 0),
        totalAnswered: Number(q.total_answered || 0),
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
    },
    recentUsers: recentUsers.map((row) => ({
      id: Number(row.id),
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      role: row.role,
      status: row.status,
      examStage: row.exam_stage || '高中',
      createdAt: row.created_at,
    })),
    recentPlans: recentPlans.map((row) => ({
      id: Number(row.id),
      planTitle: row.plan_title,
      grade: row.grade,
      subject: row.subject,
      status: row.status,
      userName: row.user_name,
      totalScore: row.total_score == null ? null : Number(row.total_score),
      createdAt: row.created_at,
    })),
    recentSpeaking: recentSpeaking.map((row) => ({
      id: Number(row.id),
      topic: row.topic,
      mode: row.mode || 'trial',
      durationSeconds: Number(row.duration_seconds || 0),
      userName: row.user_name,
      totalScore: row.total_score == null ? null : Number(row.total_score),
      level: row.level || '—',
      createdAt: row.created_at,
    })),
  }
}

/* 2. 用户与权限管理 */
export async function listUsers({ q, role, status, page, limit }) {
  const where = ['1 = 1']
  const params = []
  if (q) {
    where.push('(u.nickname LIKE ? OR u.email LIKE ? OR u.username LIKE ?)')
    params.push(`%${q}%`, `%${q}%`, `%${q}%`)
  }
  if (role) { where.push('u.role = ?'); params.push(role) }
  if (status) { where.push('u.status = ?'); params.push(status) }

  const whereSql = `WHERE ${where.join(' AND ')}`
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM users u ${whereSql}`, params)
  const [rows] = await pool.execute(
    `SELECT u.id, u.username, u.nickname, u.email, u.role, u.status, u.exam_stage, u.created_at,
            (SELECT COUNT(*) FROM daily_checkins dc WHERE dc.user_id = u.id) AS checkin_days,
            (SELECT COALESCE(SUM(qa.total_count), 0) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS quiz_answered,
            (SELECT COUNT(*) FROM lesson_plan_submissions lp WHERE lp.user_id = u.id) AS plan_count
       FROM users u ${whereSql}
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
      examStage: row.exam_stage || '高中',
      checkinDays: Number(row.checkin_days || 0),
      quizAnswered: Number(row.quiz_answered || 0),
      planCount: Number(row.plan_count || 0),
      createdAt: row.created_at,
    })),
    countRows[0].total,
    { page, limit },
  )
}

export async function createUser({ nickname, email, password, role, status }) {
  const [existing] = await pool.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email])
  if (existing.length > 0) {
    throw new AppError(409, ErrorCodes.EMAIL_TAKEN, '该邮箱已被占用。', { email: '该邮箱已被占用。' })
  }
  const passwordHash = await hashPassword(password)
  const base = baseUsernameFromEmail(email)
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candidate = usernameCandidate(base, attempt)
    try {
      const [res] = await pool.execute(
        `INSERT INTO users (username, password_hash, nickname, email, role, status, timezone)
         VALUES (?, ?, ?, ?, ?, ?, 'Asia/Shanghai')`,
        [candidate, passwordHash, nickname, email, role, status],
      )
      const [rows] = await pool.execute('SELECT id, username, nickname, email, role, status, created_at FROM users WHERE id = ?', [res.insertId])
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
      if (error?.code === 'ER_DUP_ENTRY' && String(error.message).includes('uk_users_username')) continue
      throw error
    }
  }
  throw new AppError(409, ErrorCodes.USERNAME_TAKEN, '用户名生成冲突，请更换邮箱。')
}

export async function updateUser(operatorId, targetId, patch) {
  const [rows] = await pool.execute('SELECT id FROM users WHERE id = ? LIMIT 1', [targetId])
  if (!rows.length) throw new AppError(404, ErrorCodes.NOT_FOUND, '用户不存在。')
  if (Number(operatorId) === Number(targetId)) {
    if (patch.status === 'disabled') throw new AppError(400, ErrorCodes.INVALID_STATE, '不能禁用当前管理员账号。')
    if (patch.role && patch.role !== 'admin') throw new AppError(400, ErrorCodes.INVALID_STATE, '不能取消当前管理员角色。')
  }
  const fields = []
  const params = []
  if (patch.nickname !== undefined) { fields.push('nickname = ?'); params.push(patch.nickname) }
  if (patch.role !== undefined) { fields.push('role = ?'); params.push(patch.role) }
  if (patch.status !== undefined) { fields.push('status = ?'); params.push(patch.status) }
  params.push(targetId)
  await pool.execute(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params)
  const [updated] = await pool.execute('SELECT id, username, nickname, email, role, status, created_at FROM users WHERE id = ?', [targetId])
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
  if (!rows.length) throw new AppError(404, ErrorCodes.NOT_FOUND, '用户不存在。')
  const hash = await hashPassword(newPassword)
  await pool.execute('UPDATE users SET password_hash = ? WHERE id = ?', [hash, targetId])
  return { id: Number(targetId), reset: true }
}

/* 3. 微课与章节管理 */
export async function listCourses() {
  const [rows] = await pool.execute(`
    SELECT c.*,
           (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
           (SELECT COUNT(DISTINCT lp.user_id)
              FROM learning_progress lp JOIN lessons l2 ON l2.id = lp.lesson_id
             WHERE l2.course_id = c.id) AS learner_count
      FROM courses c ORDER BY c.id DESC`)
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
  }))
}

export async function createCourse(input) {
  const [res] = await pool.execute(
    'INSERT INTO courses (title, subject, category, summary, cover_url, status) VALUES (?, ?, ?, ?, ?, ?)',
    [input.title, input.subject, input.category, input.summary, input.coverUrl, input.status],
  )
  const [rows] = await pool.execute('SELECT * FROM courses WHERE id = ?', [res.insertId])
  return { id: Number(rows[0].id), title: rows[0].title, subject: rows[0].subject, category: rows[0].category, status: rows[0].status }
}

export async function updateCourse(courseId, input) {
  const [res] = await pool.execute(
    'UPDATE courses SET title = ?, subject = ?, category = ?, summary = ?, cover_url = ?, status = ? WHERE id = ?',
    [input.title, input.subject, input.category, input.summary, input.coverUrl, input.status, courseId],
  )
  if (!res.affectedRows) throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '课程不存在。')
  return { id: Number(courseId), ...input }
}

export async function deleteCourse(courseId) {
  const [res] = await pool.execute('DELETE FROM courses WHERE id = ?', [courseId])
  if (!res.affectedRows) throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '课程不存在。')
  return { id: Number(courseId), deleted: true }
}

export async function listCourseLessons(courseId) {
  const [courseRows] = await pool.execute('SELECT id, title FROM courses WHERE id = ? LIMIT 1', [courseId])
  if (!courseRows.length) throw new AppError(404, ErrorCodes.COURSE_NOT_FOUND, '课程不存在。')
  const [rows] = await pool.execute('SELECT * FROM lessons WHERE course_id = ? ORDER BY sort_order ASC, id ASC', [courseId])
  return {
    course: { id: Number(courseRows[0].id), title: courseRows[0].title },
    items: rows.map((row) => ({
      id: Number(row.id),
      courseId: Number(row.course_id),
      title: row.title,
      videoUrl: row.video_url ?? '',
      durationSeconds: Number(row.duration_seconds || 0),
      sortOrder: Number(row.sort_order || 0),
    })),
  }
}

export async function createLesson(courseId, input) {
  const [res] = await pool.execute(
    'INSERT INTO lessons (course_id, title, video_url, duration_seconds, sort_order) VALUES (?, ?, ?, ?, ?)',
    [courseId, input.title, input.videoUrl, input.durationSeconds, input.sortOrder],
  )
  return { id: Number(res.insertId), courseId: Number(courseId), ...input }
}

export async function updateLesson(lessonId, input) {
  const [res] = await pool.execute(
    'UPDATE lessons SET title = ?, video_url = ?, duration_seconds = ?, sort_order = ? WHERE id = ?',
    [input.title, input.videoUrl, input.durationSeconds, input.sortOrder, lessonId],
  )
  if (!res.affectedRows) throw new AppError(404, ErrorCodes.LESSON_NOT_FOUND, '章节不存在。')
  return { id: Number(lessonId), ...input }
}

export async function deleteLesson(lessonId) {
  const [res] = await pool.execute('DELETE FROM lessons WHERE id = ?', [lessonId])
  if (!res.affectedRows) throw new AppError(404, ErrorCodes.LESSON_NOT_FOUND, '章节不存在。')
  return { id: Number(lessonId), deleted: true }
}

/* 4. 备考内容审阅（教案 / 模拟试讲） */
export async function listSubmissions({ type = 'plans', page, limit }) {
  const offset = (page - 1) * limit
  if (type === 'speaking') {
    const [countRows] = await pool.execute('SELECT COUNT(*) AS total FROM speaking_submissions')
    const [rows] = await pool.execute(
      `SELECT s.id, s.mode, s.topic, s.subject, s.duration_seconds, s.status, s.created_at,
              u.nickname AS user_name, u.email AS user_email, r.total_score, r.level
         FROM speaking_submissions s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN speaking_reports r ON r.submission_id = s.id
        ORDER BY s.id DESC LIMIT ? OFFSET ?`,
      [limit, offset],
    )
    return pageResult(
      rows.map((row) => ({
        id: Number(row.id),
        title: row.topic,
        mode: row.mode || 'trial',
        subject: row.subject,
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

  const [countRows] = await pool.execute('SELECT COUNT(*) AS total FROM lesson_plan_submissions')
  const [rows] = await pool.execute(
    `SELECT s.id, s.plan_title, s.lesson_title, s.grade, s.subject, s.char_count,
            s.version, s.status, s.created_at,
            u.nickname AS user_name, u.email AS user_email, r.total_score
       FROM lesson_plan_submissions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN lesson_plan_reports r ON r.submission_id = s.id
      ORDER BY s.id DESC LIMIT ? OFFSET ?`,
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
      userName: row.user_name,
      userEmail: row.user_email,
      totalScore: row.total_score == null ? null : Number(row.total_score),
      createdAt: row.created_at,
    })),
    countRows[0].total,
    { page, limit },
  )
}
