import { pool } from '../db.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'
import { recordLearningEvent } from '../utils/events.js'

/** 高中信息技术教师资格证全科考纲元数据（科一 / 科二 / 科三） */
export const EXAM_CATALOG = Object.freeze([
  {
    code: '科一',
    label: '科一 · 综合素质',
    fullName: '综合素质（中学）',
    modules: ['职业理念', '教育法律法规', '教师职业道德', '文化素养', '基本能力'],
    qTypes: ['single', 'case', 'essay'],
  },
  {
    code: '科二',
    label: '科二 · 教育知识与能力',
    fullName: '教育知识与能力（中学）',
    modules: ['教育基础知识', '中学课程与教学', '中学生学习心理', '中学生发展心理', '中学德育与班级管理'],
    qTypes: ['single', 'judge', 'short', 'case'],
  },
  {
    code: '科三',
    label: '科三 · 高中信息技术',
    fullName: '信息技术学科知识与教学能力（高级中学）',
    modules: ['学科知识', '教学设计', '教学实施', '教学评价'],
    qTypes: ['single', 'short', 'case'],
  },
])

export const VALID_SUBJECTS = Object.freeze(EXAM_CATALOG.map((s) => s.code))
export const VALID_QTYPES = Object.freeze(['single', 'judge', 'short', 'case', 'essay'])
export const QUIZ_MODULES = Object.freeze(EXAM_CATALOG[2].modules)

function parseJson(val, fallback) {
  if (val == null) return fallback
  if (typeof val === 'object') return val
  try {
    return JSON.parse(val)
  } catch {
    return fallback
  }
}

function toQuestion(row, includeAnswer = false) {
  const base = {
    id: Number(row.id),
    subject: row.subject || '科三',
    stage: '高中',
    module: row.module,
    qType: row.q_type,
    stem: row.stem,
    options: parseJson(row.options_json, null),
    difficulty: Number(row.difficulty || 2),
  }
  if (includeAnswer) {
    base.answer = row.answer
    base.analysis = row.analysis
  }
  return base
}

/** 获取全科考纲元数据 */
export function getExamCatalog() {
  return EXAM_CATALOG
}

/** 获取全科专项刷题题目列表（聚焦高中信息技术教资：科一 / 科二 / 科三） */
export async function listQuestions({ subject, module, qType, limit = 10, includeAnswer = false }) {
  const where = ["status = 'published'"]
  const params = []

  if (subject && subject !== '全部') {
    where.push('subject = ?')
    params.push(subject)
  }
  if (module && module !== '全部') {
    where.push('module = ?')
    params.push(module)
  }
  if (qType && qType !== '全部') {
    where.push('q_type = ?')
    params.push(qType)
  }

  const safeLimit = Math.min(30, Math.max(1, Number(limit) || 10))
  const [rows] = await pool.execute(
    `SELECT * FROM quiz_questions WHERE ${where.join(' AND ')} ORDER BY id ASC LIMIT ?`,
    [...params, safeLimit],
  )
  return rows.map((r) => toQuestion(r, includeAnswer))
}

/** 考生提交刷题答案：单选自动判分、主观题按要点对照自评，错题自动沉淀 */
export async function submitQuiz(userId, { subject = '科三', module = '全部', answers = [] }) {
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '请至少作答 1 道题目后再交卷。')
  }

  const ids = [...new Set(answers.map((a) => Number(a.questionId)).filter((n) => n > 0))]
  if (ids.length === 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '题目编号无效。')
  }

  const placeholders = ids.map(() => '?').join(',')
  const [rows] = await pool.execute(
    `SELECT * FROM quiz_questions WHERE id IN (${placeholders})`,
    ids,
  )
  const qMap = new Map(rows.map((r) => [Number(r.id), r]))

  let correctCount = 0
  const graded = []

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()

    for (const item of answers) {
      const qId = Number(item.questionId)
      const q = qMap.get(qId)
      if (!q) continue

      const userAns = String(item.answer ?? '').trim()
      let isCorrect = false
      if (q.q_type === 'single') {
        isCorrect = userAns.toUpperCase() === String(q.answer).trim().toUpperCase()
      } else {
        isCorrect = Boolean(item.selfMastered)
      }

      if (isCorrect) {
        correctCount += 1
        await conn.execute(
          'UPDATE quiz_wrong_books SET is_mastered = 1 WHERE user_id = ? AND question_id = ?',
          [userId, qId],
        )
      } else {
        await conn.execute(
          `INSERT INTO quiz_wrong_books (user_id, question_id, wrong_count, last_answer, is_mastered)
           VALUES (?, ?, 1, ?, 0)
           ON DUPLICATE KEY UPDATE
             wrong_count = wrong_count + 1,
             last_answer = VALUES(last_answer),
             is_mastered = 0,
             updated_at = CURRENT_TIMESTAMP`,
          [userId, qId, userAns.slice(0, 480) || '未作答'],
        )
      }

      graded.push({
        questionId: qId,
        subject: q.subject || '科三',
        module: q.module,
        qType: q.q_type,
        stem: q.stem,
        options: parseJson(q.options_json, null),
        userAnswer: userAns,
        correctAnswer: q.answer,
        analysis: q.analysis,
        isCorrect,
      })
    }

    const totalCount = graded.length
    const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 10000) / 100 : 0
    const resolvedSubject = subject && subject !== '全部' ? subject : (graded[0]?.subject || '科三')

    const [attRes] = await conn.execute(
      `INSERT INTO quiz_attempts (user_id, subject, stage, module, total_count, correct_count, accuracy, answers_json)
       VALUES (?, ?, '高中', ?, ?, ?, ?, ?)`,
      [userId, resolvedSubject, module || '全部', totalCount, correctCount, accuracy, JSON.stringify(graded)],
    )

    await recordLearningEvent(conn, {
      userId,
      kind: 'quiz_submit',
      refType: 'quiz_attempt',
      refId: Number(attRes.insertId),
      detail: { subject: resolvedSubject, module, totalCount, correctCount, accuracy },
    })

    await conn.commit()
    return {
      attemptId: Number(attRes.insertId),
      subject: resolvedSubject,
      totalCount,
      correctCount,
      accuracy,
      results: graded,
    }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}

/** 考生在主观题结果页或错题本中手动切换「已掌握 / 加入错题本」 */
export async function toggleWrongMastered(userId, questionId, mastered) {
  if (mastered) {
    await pool.execute(
      'UPDATE quiz_wrong_books SET is_mastered = 1 WHERE user_id = ? AND question_id = ?',
      [userId, questionId],
    )
  } else {
    await pool.execute(
      `INSERT INTO quiz_wrong_books (user_id, question_id, wrong_count, last_answer, is_mastered)
       VALUES (?, ?, 1, '标记待强化', 0)
       ON DUPLICATE KEY UPDATE is_mastered = 0, updated_at = CURRENT_TIMESTAMP`,
      [userId, questionId],
    )
  }
  return { questionId, isMastered: Boolean(mastered) }
}

/** 获取我的错题本（支持按科目、模块筛选） */
export async function listWrongBook(userId, { subject, module } = {}) {
  const where = ['w.user_id = ?', 'w.is_mastered = 0']
  const params = [userId]
  if (subject && subject !== '全部') {
    where.push('q.subject = ?')
    params.push(subject)
  }
  if (module && module !== '全部') {
    where.push('q.module = ?')
    params.push(module)
  }
  const [rows] = await pool.execute(
    `SELECT w.id AS wrong_id, w.wrong_count, w.last_answer, w.updated_at,
            q.*
       FROM quiz_wrong_books w
       JOIN quiz_questions q ON q.id = w.question_id
      WHERE ${where.join(' AND ')}
      ORDER BY w.updated_at DESC`,
    params,
  )
  return rows.map((r) => ({
    ...toQuestion(r, true),
    wrongCount: Number(r.wrong_count || 1),
    lastAnswer: r.last_answer || '',
    updatedAt: r.updated_at,
  }))
}

/** 统计考生科一 / 科二 / 科三全科刷题掌握度与最薄弱考点 */
export async function getQuizStats(userId) {
  const [attemptRows] = await pool.execute(
    'SELECT subject, module, total_count, correct_count, answers_json FROM quiz_attempts WHERE user_id = ?',
    [userId],
  )
  const [wrongBySubRows] = await pool.execute(
    `SELECT q.subject, COUNT(*) AS cnt
       FROM quiz_wrong_books w
       JOIN quiz_questions q ON q.id = w.question_id
      WHERE w.user_id = ? AND w.is_mastered = 0
      GROUP BY q.subject`,
    [userId],
  )
  const [bankBySubRows] = await pool.execute(
    `SELECT subject, COUNT(*) AS cnt
       FROM quiz_questions
      WHERE status = 'published'
      GROUP BY subject`,
  )

  const wrongBySub = new Map(wrongBySubRows.map((r) => [r.subject || '科三', Number(r.cnt || 0)]))
  const bankBySub = new Map(bankBySubRows.map((r) => [r.subject || '科三', Number(r.cnt || 0)]))

  // 精细聚合：优先按 answers_json 逐题统计，兼容老记录
  const subAgg = new Map()
  const modAgg = new Map()

  function addCount(sub, mod, total, correct) {
    const sKey = VALID_SUBJECTS.includes(sub) ? sub : '科三'
    const curS = subAgg.get(sKey) || { answered: 0, correct: 0 }
    curS.answered += total
    curS.correct += correct
    subAgg.set(sKey, curS)

    if (mod && mod !== '全部') {
      const mKey = `${sKey}::${mod}`
      const curM = modAgg.get(mKey) || { answered: 0, correct: 0 }
      curM.answered += total
      curM.correct += correct
      modAgg.set(mKey, curM)
    }
  }

  for (const row of attemptRows) {
    const list = parseJson(row.answers_json, null)
    if (Array.isArray(list) && list.length > 0) {
      for (const ans of list) {
        addCount(ans.subject || row.subject || '科三', ans.module || row.module, 1, ans.isCorrect ? 1 : 0)
      }
    } else {
      addCount(row.subject || '科三', row.module, Number(row.total_count || 0), Number(row.correct_count || 0))
    }
  }

  const subjects = EXAM_CATALOG.map((meta) => {
    const agg = subAgg.get(meta.code) || { answered: 0, correct: 0 }
    const accuracy = agg.answered > 0 ? Math.round((agg.correct / agg.answered) * 100) : null
    return {
      subject: meta.code,
      label: meta.label,
      fullName: meta.fullName,
      bankCount: bankBySub.get(meta.code) || 0,
      wrongCount: wrongBySub.get(meta.code) || 0,
      answered: agg.answered,
      correct: agg.correct,
      accuracy,
    }
  })

  const modulesBySubject = {}
  const allModulesFlat = []
  for (const meta of EXAM_CATALOG) {
    const list = meta.modules.map((m) => {
      const agg = modAgg.get(`${meta.code}::${m}`) || { answered: 0, correct: 0 }
      const accuracy = agg.answered > 0 ? Math.round((agg.correct / agg.answered) * 100) : null
      const item = { subject: meta.code, module: m, answered: agg.answered, correct: agg.correct, accuracy }
      allModulesFlat.push(item)
      return item
    })
    modulesBySubject[meta.code] = list
  }

  const totalAnswered = subjects.reduce((s, x) => s + x.answered, 0)
  const totalCorrect = subjects.reduce((s, x) => s + x.correct, 0)
  const overallAccuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : null
  const questionBankCount = subjects.reduce((s, x) => s + x.bankCount, 0)
  const wrongCount = subjects.reduce((s, x) => s + x.wrongCount, 0)

  const attemptedMods = allModulesFlat.filter((m) => m.accuracy !== null).sort((a, b) => a.accuracy - b.accuracy)
  const weakestModule = attemptedMods.length > 0 ? attemptedMods[0] : null
  const attemptedSubs = subjects.filter((s) => s.accuracy !== null).sort((a, b) => a.accuracy - b.accuracy)
  const weakestSubject = attemptedSubs.length > 0 ? attemptedSubs[0] : null

  return {
    examCatalog: EXAM_CATALOG,
    questionBankCount,
    totalAnswered,
    totalCorrect,
    overallAccuracy,
    wrongCount,
    weakestSubject,
    weakestModule,
    subjects,
    modulesBySubject,
    modules: modulesBySubject['科三'],
  }
}

/* ===== 管理员题库 CRUD 与批量导入 ===== */
export async function listAdminQuestions({ q, subject, module, qType } = {}) {
  const where = ['1 = 1']
  const params = []
  if (q) {
    where.push('(stem LIKE ? OR analysis LIKE ?)')
    params.push(`%${q}%`, `%${q}%`)
  }
  if (subject && subject !== '全部') {
    where.push('subject = ?')
    params.push(subject)
  }
  if (module && module !== '全部') {
    where.push('module = ?')
    params.push(module)
  }
  if (qType && qType !== '全部') {
    where.push('q_type = ?')
    params.push(qType)
  }
  const [rows] = await pool.execute(
    `SELECT * FROM quiz_questions WHERE ${where.join(' AND ')} ORDER BY id DESC`,
    params,
  )
  return rows.map((r) => ({ ...toQuestion(r, true), status: r.status, createdAt: r.created_at }))
}

export async function createAdminQuestion(input) {
  const subject = VALID_SUBJECTS.includes(input.subject) ? input.subject : '科三'
  const qType = VALID_QTYPES.includes(input.qType) ? input.qType : 'single'
  const defaultMod = EXAM_CATALOG.find((c) => c.code === subject)?.modules[0] || '学科知识'

  const [res] = await pool.execute(
    `INSERT INTO quiz_questions (subject, stage, module, q_type, stem, options_json, answer, analysis, difficulty, status)
     VALUES (?, '高中', ?, ?, ?, ?, ?, ?, ?, 'published')`,
    [
      subject,
      String(input.module || defaultMod).trim(),
      qType,
      String(input.stem).trim(),
      Array.isArray(input.options) && input.options.length ? JSON.stringify(input.options) : null,
      String(input.answer).trim(),
      String(input.analysis || '详见高中教资考纲解析').trim(),
      Math.min(3, Math.max(1, Number(input.difficulty || 2))),
    ],
  )
  const [rows] = await pool.execute('SELECT * FROM quiz_questions WHERE id = ?', [res.insertId])
  return { ...toQuestion(rows[0], true), status: rows[0].status }
}

/** 批量导入题目（供管理后台或后续资料导入脚本调用，按 subject + stem 去重） */
export async function batchImportQuestions(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '请提供至少 1 道待导入题目。')
  }
  let inserted = 0
  let skipped = 0
  const errors = []

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    for (let i = 0; i < items.length; i += 1) {
      const raw = items[i] || {}
      const subject = VALID_SUBJECTS.includes(raw.subject) ? raw.subject : '科三'
      const qType = VALID_QTYPES.includes(raw.qType || raw.q_type) ? (raw.qType || raw.q_type) : 'single'
      const stem = String(raw.stem || '').trim()
      const answer = String(raw.answer || '').trim()
      const defaultMod = EXAM_CATALOG.find((c) => c.code === subject)?.modules[0] || '学科知识'
      const mod = String(raw.module || defaultMod).trim()

      if (!stem || !answer) {
        errors.push({ index: i, reason: '题干或标准答案为空' })
        continue
      }

      const [dup] = await conn.execute(
        'SELECT id FROM quiz_questions WHERE subject = ? AND stem = ? LIMIT 1',
        [subject, stem],
      )
      if (dup.length > 0) {
        skipped += 1
        continue
      }

      const opts = Array.isArray(raw.options) && raw.options.length ? JSON.stringify(raw.options) : null
      await conn.execute(
        `INSERT INTO quiz_questions (subject, stage, module, q_type, stem, options_json, answer, analysis, difficulty, status)
         VALUES (?, '高中', ?, ?, ?, ?, ?, ?, ?, 'published')`,
        [
          subject,
          mod,
          qType,
          stem,
          opts,
          answer,
          String(raw.analysis || '详见高中教资考纲解析').trim(),
          Math.min(3, Math.max(1, Number(raw.difficulty || 2))),
        ],
      )
      inserted += 1
    }
    await conn.commit()
    return { total: items.length, inserted, skipped, errors }
  } catch (error) {
    await conn.rollback()
    throw error
  } finally {
    conn.release()
  }
}

export async function deleteAdminQuestion(id) {
  const [res] = await pool.execute('DELETE FROM quiz_questions WHERE id = ?', [id])
  if (res.affectedRows === 0) throw new AppError(404, ErrorCodes.NOT_FOUND, '题目不存在。')
  return { id: Number(id), deleted: true }
}
