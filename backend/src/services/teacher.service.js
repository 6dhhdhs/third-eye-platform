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
    throw new AppError(403, ErrorCodes.FORBIDDEN, '该操作仅限指导教师或管理员。')
  }
  return user
}

export async function getTeacherOverview(teacherId) {
  const [[counts]] = await pool.execute(
    `SELECT
      (SELECT COUNT(*) FROM users WHERE role = 'student' AND status = 'active') AS student_count,
      (SELECT COUNT(*) FROM lesson_plan_submissions WHERE status = 'completed') AS plan_count,
      (SELECT COUNT(*) FROM speaking_submissions) AS speaking_count,
      (SELECT COALESCE(SUM(total_count), 0) FROM quiz_attempts) AS quiz_total_answered,
      (SELECT COUNT(*) FROM teacher_feedbacks WHERE teacher_id = ?) AS my_feedback_count,
      (SELECT COUNT(*) FROM teacher_feedbacks) AS total_feedback_count`,
    [teacherId],
  )

  const [students] = await pool.execute(`
    SELECT u.id, u.nickname, u.email, u.exam_stage, u.created_at,
           (SELECT COUNT(*) FROM learning_progress lp WHERE lp.user_id = u.id AND lp.status = 'completed') AS completed_lessons,
           (SELECT COALESCE(SUM(qa.total_count), 0) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS quiz_answered,
           (SELECT COALESCE(SUM(qa.correct_count), 0) FROM quiz_attempts qa WHERE qa.user_id = u.id) AS quiz_correct,
           (SELECT COUNT(*) FROM lesson_plan_submissions s WHERE s.user_id = u.id AND s.status = 'completed') AS plan_count,
           (SELECT COUNT(*) FROM speaking_submissions sp WHERE sp.user_id = u.id) AS speaking_count,
           (SELECT COUNT(*) FROM daily_checkins dc WHERE dc.user_id = u.id) AS checkin_days
      FROM users u
     WHERE u.role = 'student'
     ORDER BY u.id ASC
     LIMIT 50
  `)

  const totalSubmissions = Number(counts.plan_count || 0) + Number(counts.speaking_count || 0)

  return {
    metrics: {
      studentCount: Number(counts.student_count || 0),
      totalSubmissions,
      pendingFeedbackCount: Math.max(0, totalSubmissions - Number(counts.total_feedback_count || 0)),
      myFeedbackCount: Number(counts.my_feedback_count || 0),
      planCount: Number(counts.plan_count || 0),
      speakingCount: Number(counts.speaking_count || 0),
      quizTotalAnswered: Number(counts.quiz_total_answered || 0),
    },
    students: students.map((s) => {
      const answered = Number(s.quiz_answered || 0)
      const correct = Number(s.quiz_correct || 0)
      return {
        id: Number(s.id),
        nickname: s.nickname,
        email: s.email,
        examStage: s.exam_stage || '高中',
        completedLessons: Number(s.completed_lessons || 0),
        quizAnswered: answered,
        quizAccuracy: answered > 0 ? Math.round((correct / answered) * 100) : null,
        planCount: Number(s.plan_count || 0),
        speakingCount: Number(s.speaking_count || 0),
        checkinDays: Number(s.checkin_days || 0),
        createdAt: s.created_at,
      }
    }),
  }
}

export async function listStudentSubmissions(type = 'plans') {
  if (type === 'speaking') {
    const [rows] = await pool.execute(`
      SELECT s.id, s.user_id, s.mode, s.topic, s.subject, s.transcript_text, s.video_url,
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
      subtitle: `${r.subject} · ${r.mode === 'structured' ? '结构化问答' : '10 分钟无生试讲'}`,
      aiScore: r.total_score == null ? null : Number(r.total_score),
      detailSummary: r.level ? `AI 档位：${r.level}` : '已完成五维诊断',
      contentPreview: r.transcript_text || '（未填写试讲逐字稿）',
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

  // 默认：plans（教学设计复核）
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
    if (!rows.length) throw new AppError(404, ErrorCodes.NOT_FOUND, '教案记录不存在。')
    studentId = Number(rows[0].user_id)
    itemTitle = `教案《${rows[0].plan_title}》`
    linkUrl = `lesson-review-report.html?id=${targetId}`
  } else if (targetType === 'speaking') {
    const [rows] = await pool.execute(
      'SELECT id, user_id, topic FROM speaking_submissions WHERE id = ? LIMIT 1',
      [targetId],
    )
    if (!rows.length) throw new AppError(404, ErrorCodes.NOT_FOUND, '模拟试讲记录不存在。')
    studentId = Number(rows[0].user_id)
    itemTitle = `模拟试讲《${rows[0].topic}》`
    linkUrl = `speaking-report.html?id=${targetId}`
  } else {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '仅支持点评教案与模拟试讲。')
  }

  await pool.execute(
    `INSERT INTO teacher_feedbacks (teacher_id, student_id, target_type, target_id, score, comment)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE score = VALUES(score), comment = VALUES(comment), updated_at = CURRENT_TIMESTAMP`,
    [teacher.id, studentId, targetType, targetId, score ?? null, comment],
  )

  await pushNotification({
    userId: studentId,
    kind: 'teacher_feedback',
    title: `${teacher.nickname}点评了你的${itemTitle}`,
    body: `${score != null ? `复核得分 ${score} 分：` : ''}${comment.slice(0, 120)}`,
    linkUrl,
  })

  return { saved: true, studentId, targetType, targetId, score: score ?? null, comment }
}
