import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { assertId } from '../utils/content-validation.js'
import * as recommendationService from '../services/recommendation.service.js'

const router = Router()

router.get('/', requireAuth, async (req, res) => {
  const items = await recommendationService.listActiveRecommendations(req.auth.userId, 5)
  res.json({ ok: true, data: { items } })
})

router.patch('/:id', requireAuth, async (req, res) => {
  const data = await recommendationService.updateStatus(
    req.auth.userId,
    assertId(req.params.id, '推荐 ID'),
    String(req.body?.status || ''),
  )
  res.json({ ok: true, data })
})

export default router
