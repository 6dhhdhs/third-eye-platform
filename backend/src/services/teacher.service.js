import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { pushNotification } from './notification.service.js'

export async function assertActiveTeacher(userId) {
  const [rows] = await pool.execute(
    'SELECT id, role, status, nickname FROM users WHERE id = ? LIMIT 1',
    [userId],
  )
  const user = rows[0]
  if (!user || user.status !== 'active' || (user.role !== 'teacher' && user.role !== 'admin')) {
    throw new AppError(403, ErrorCodes.FORBIDDEN, '该操作仅限指导教师或系统管理员。')
  }
  return user
}

export async function getTeacherOverview(teacherId) {
  const [[counts]] = await pool.execute(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE role = 'student' AND status = 'active') AS student_count,
      (SELECT COUNT(*) FROM lesson_plan_submissions WHERE status = 'completed') AS plan_count,
      (SELECT COUNT(*) FROM observation_reviews WHERE status = 'submitted') AS review_count,
      (SELECT COUNT(*) FROM speaking_submissions) AS speaking_count,
      (SELECT COUNT(*) FROM teacher_feedbacks WHERE teacher_id = ?) AS my_feedback_count,
      (SELECT COUNT(*) FROM teacher_feedbacks) AS total_feedback_count
  `, [teacherId])

  const [students] = await pool.execute(`
    SELECT u.id, u.nickname, u.email, u.created_at,
           (SELECT COUNT(*) FROM learning_progress lp WHERE lp.user_id = u.id AND lp.status = 'completed') AS completed_lessons,
           (SELECT COUNT(*) FROM observation_annotations oa WHERE oa.user_id = u.id) AS annotation_count,
           (SELECT COUNT(*) FROM observation_reviews r WHERE r.user_id = u.id AND r.status = 'submitted') AS review_count,
           (SELECT COUNT(*) FROM lesson_plan_submissions s WHERE s.user_id = u.id AND s.status = 'completed') AS plan_count,
           (SELECT COUNT(*) FROM speaking_submissions sp WHERE sp.user_id = u.id) AS speaking_count,
           (SELECT COUNT(*) FROM daily_checkins dc WHERE dc.user_id = u.id) AS checkin_days
      FROM users u
     WHERE u.role = 'student'
     ORDER BY u.id ASC
     LIMIT 50
  `)

  const totalSubmissions =
    Number(counts.plan_count || 0) +
    Number(counts.review_count || 0) +
    Number(counts.speaking_count || 0)

  return {
    metrics: {
      studentCount: Number(counts.student_count || 0),
      totalSubmissions,
      pendingFeedbackCount: Math.max(0, totalSubmissions - Number(counts.total_feedback_count || 0)),
      myFeedbackCount: Number(counts.my_feedback_count || 0),
      planCount: Number(counts.plan_count || 0),
      reviewCount: Number(counts.review_count || 0),
      speakingCount: Number(counts.speaking_count || 0),
    },
    students: students.map((s) => ({
      id: Number(s.id),
      nickname: s.nickname,
      email: s.email,
      completedLessons: Number(s.completed_lessons || 0),
      annotationCount: Number(s.annotation_count || 0),
      reviewCount: Number(s.review_count || 0),
      planCount: Number(s.plan_count || 0),
      speakingCount: Number(s.speaking_count || 0),
      checkinDays: Number(s.checkin_days || 0),
      createdAt: s.created_at,
    })),
  }
}

export async function listStudentSubmissions(type = 'plans') {
  if (type === 'reviews') {
    const [rows] = await pool.execute(`
      SELECT r.id, r.user_id, r.task_id, r.fact_text, r.analysis_text, r.suggestion_text,
             r.submitted_at, r.updated_at,
             u.nickname AS student_name, u.email AS student_email,
             t.title AS task_title,
             rep.noticing_score, rep.reasoning_score, rep.expressing_score,
             tf.id AS feedback_id, tf.score AS teacher_score, tf.comment AS teacher_comment,
             tf.updated_at AS feedback_at, tu.nickname AS teacher_name
        FROM observation_reviews r
        JOIN users u ON u.id = r.user_id
        JOIN observation_tasks t ON t.id = r.task_id
        LEFT JOIN observation_reports rep ON rep.review_id = r.id
        LEFT JOIN teacher_feedbacks tf ON tf.target_type = 'observation_review' AND tf.target_id = r.id
        LEFT JOIN users tu ON tu.id = tf.teacher_id
       WHERE r.status = 'submitted'
       ORDER BY r.submitted_at DESC, r.id DESC
       LIMIT 50
    `)
    return rows.map((r) => ({
      id: Number(r.id),
      targetType: 'observation_review',
      taskId: Number(r.task_id),
      studentId: Number(r.user_id),
      studentName: r.student_name,
      studentEmail: r.student_email,
      title: r.task_title,
      subtitle: '课堂观察评课',
      aiScore:
        r.noticing_score != null && r.reasoning_score != null && r.expressing_score != null
          ? Math.round((Number(r.noticing_score) + Number(r.reasoning_score) + Number(r.expressing_score)) / 3)
          : null,
      detailSummary: `注意 ${r.noticing_score ?? '—'} · 推理 ${r.reasoning_score ?? '—'} · 表述 ${r.expressing_score ?? '—'}`,
      contentPreview: [
        r.fact_text ? `【课堂事实】${r.fact_text}` : '',
        r.analysis_text ? `【归因分析】${r.analysis_text}` : '',
        r.suggestion_text ? `【改进建议】${r.suggestion_text}` : '',
      ].filter(Boolean).join('\n\n'),
      submittedAt: r.submitted_at || r.updated_at,
      feedback: r.feedback_id
        ? {
            id: Number(r.feedback_id),
            score: r.teacher_score == null ? null : Number(r.teacher_score),
            comment: r.teacher_comment,
            teacherName: r.teacher_name,
            updatedAt: r.feedback_at,
          }
        : null,
    }))
  }

  if (type === 'speaking') {
    const [rows] = await pool.execute(`
      SELECT s.id, s.user_id, s.topic, s.subject, s.transcript_text, s.video_url,
             s.video_name, s.duration_seconds, s.created_at,
             u.nickname AS student_name, u.email AS student_email,
             r.total_score, r.level,
             tf.id AS feedback_id, tf.score AS teacher_score, tf.comment AS teacher_comment,
             tf.updated_at AS feedback_at, tu.nickname AS teacher_name
        FROM speaking_submissions s
        JOIN users u ON u.id = s.user_id
        LEFT JOIN speaking_reports r ON r.submission_id = s.id
        LEFT JOIN teacher_feedbacks tf ON tf.target_type = 'speaking' AND tf.target_id = s.id
        LEFT JOIN users tu ON tu.id = tf.teacher_id
       ORDER BY s.created_at DESC, s.id DESC
       LIMIT 50
    `)
    return rows.map((r) => ({
      id: Number(r.id),
      targetType: 'speaking',
      studentId: Number(r.user_id),
      studentName: r.student_name,
      studentEmail: r.student_email,
      title: r.topic,
      subtitle: `${r.subject} · 说课实训`,
      aiScore: r.total_score == null ? null : Number(r.total_score),
      detailSummary: r.level ? `AI 档位：${r.level}` : '已完成五维诊断',
      contentPreview: r.transcript_text || '（未填写文字说课提纲）',
      videoUrl: r.video_url ?? null,
      submittedAt: r.created_at,
      feedback: r.feedback_id
        ? {
            id: Number(r.feedback_id),
            score: r.teacher_score == null ? null : Number(r.teacher_score),
            comment: r.teacher_comment,
            teacherName: r.teacher_name,
            updatedAt: r.feedback_at,
          }
        : null,
    }))
  }

  // 默认：plans 教案评价
  const [rows] = await pool.execute(`
    SELECT s.id, s.user_id, s.grade, s.subject, s.plan_title, s.lesson_title,
           s.text_content, s.char_count, s.version, s.created_at,
           u.nickname AS student_name, u.email AS student_email,
           r.total_score,
           tf.id AS feedback_id, tf.score AS teacher_score, tf.comment AS teacher_comment,
           tf.updated_at AS feedback_at, tu.nickname AS teacher_name
      FROM lesson_plan_submissions s
      JOIN users u ON u.id = s.user_id
      LEFT JOIN lesson_plan_reports r ON r.submission_id = s.id
      LEFT JOIN teacher_feedbacks tf ON tf.target_type = 'lesson_plan' AND tf.target_id = s.id
      LEFT JOIN users tu ON tu.id = tf.teacher_id
     WHERE s.status = 'completed'
     ORDER BY s.created_at DESC, s.id DESC
     LIMIT 50
  `)
  return rows.map((r) => ({
    id: Number(r.id),
    targetType: 'lesson_plan',
    studentId: Number(r.user_id),
    studentName: r.student_name,
    studentEmail: r.student_email,
    title: r.plan_title,
    subtitle: `${r.grade}${r.subject} · v${r.version} · ${r.char_count} 字`,
    aiScore: r.total_score == null ? null : Number(r.total_score),
    detailSummary: r.lesson_title || '',
    contentPreview: String(r.text_content || '').slice(0, 1500),
    submittedAt: r.created_at,
    feedback: r.feedback_id
      ? {
          id: Number(r.feedback_id),
          score: r.teacher_score == null ? null : Number(r.teacher_score),
          comment: r.teacher_comment,
          teacherName: r.teacher_name,
          updatedAt: r.feedback_at,
        }
      : null,
  }))
}

export async function saveTeacherFeedback(teacher, { targetType, targetId, score, comment }) {
  let studentId = null
  let itemTitle = ''
  let linkUrl = 'home.html'

  if (targetType === 'lesson_plan') {
    const [rows] = await pool.execute(
      'SELECT id, user_id, plan_title FROM lesson_plan_submissions WHERE id = ? LIMIT 1',
      [targetId],
    )
    if (!rows.length) throw new AppError(404, ErrorCodes.NOT_FOUND, '教案提交记录不存在。')
    studentId = Number(rows[0].user_id)
    itemTitle = `教案《${rows[0].plan_title}》`
    linkUrl = `lesson-review-report.html?id=${targetId}`
  } else if (targetType === 'observation_review') {
    const [rows] = await pool.execute(
      `SELECT r.id, r.user_id, r.task_id, t.title
         FROM observation_reviews r JOIN observation_tasks t ON t.id = r.task_id
        WHERE r.id = ? LIMIT 1`,
      [targetId],
    )
    if (!rows.length) throw new AppError(404, ErrorCodes.NOT_FOUND, '课堂评课记录不存在。')
    studentId = Number(rows[0].user_id)
    itemTitle = `课堂评课《${rows[0].title}》`
    linkUrl = `observe-report.html?id=${rows[0].task_id}`
  } else if (targetType === 'speaking') {
    const [rows] = await pool.execute(
      'SELECT id, user_id, topic FROM speaking_submissions WHERE id = ? LIMIT 1',
      [targetId],
    )
    if (!rows.length) throw new AppError(404, ErrorCodes.NOT_FOUND, '说课实训记录不存在。')
    studentId = Number(rows[0].user_id)
    itemTitle = `说课《${rows[0].topic}》`
    linkUrl = `speaking-report.html?id=${targetId}`
  } else {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '不支持的点评目标类型。')
  }

  await pool.execute(
    `INSERT INTO teacher_feedbacks (teacher_id, student_id, target_type, target_id, score, comment)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment), updated_at = CURRENT_TIMESTAMP`,
    [teacher.id, studentId, targetType, targetId, score ?? null, comment],
  )

  // 自动向对应师范生推送真实站内通知
  await pushNotification({
    userId: studentId,
    kind: 'teacher_feedback',
    title: `${teacher.nickname}点评了你的${itemTitle}`,
    body: `${score != null ? `复核得分 ${score} 分：` : ''}${comment.slice(0, 120)}`,
    linkUrl,
  })

  return { saved: true, studentId, targetType, targetId, score: score ?? null, comment }
}
