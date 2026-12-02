import * as quizService from '../services/quiz.service.js'
import { assertId } from '../utils/content-validation.js'

export async function catalog(_req, res) {
  res.json({ ok: true, data: { subjects: quizService.getExamCatalog() } })
}

export async function questions(req, res) {
  const items = await quizService.listQuestions({
    subject: req.query.subject,
    module: req.query.module,
    qType: req.query.qType,
    limit: req.query.limit,
    includeAnswer: false,
  })
  res.json({ ok: true, data: { items, total: items.length } })
}

export async function submit(req, res) {
  const data = await quizService.submitQuiz(req.auth.userId, req.body || {})
  res.status(201).json({ ok: true, data })
}

export async function wrongBook(req, res) {
  const items = await quizService.listWrongBook(req.auth.userId, {
    subject: req.query.subject,
    module: req.query.module,
  })
  res.json({ ok: true, data: { items, total: items.length } })
}

export async function markWrong(req, res) {
  const qId = assertId(req.params.id, '题目 ID')
  const data = await quizService.toggleWrongMastered(req.auth.userId, qId, Boolean(req.body?.mastered))
  res.json({ ok: true, data })
}

export async function stats(req, res) {
  const data = await quizService.getQuizStats(req.auth.userId)
  res.json({ ok: true, data })
}
