import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import * as quizController from '../controllers/quiz.controller.js'

const router = Router()
router.use(requireAuth)

router.get('/catalog', quizController.catalog)
router.get('/questions', quizController.questions)
router.post('/submit', quizController.submit)
router.get('/wrong-book', quizController.wrongBook)
router.patch('/wrong-book/:id', quizController.markWrong)
router.get('/stats', quizController.stats)

export default router
