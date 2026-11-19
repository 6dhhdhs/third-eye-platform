import { Router } from 'express'
import {
  analyze,
  create,
  detail,
  reflection,
  report,
  update,
  uploadFile,
} from '../controllers/lesson-plan.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { planSubmitLimiter } from '../middleware/rate-limit.js'
import { planFileUpload } from '../middleware/upload.js'

/** /api/lesson-plan-submissions —— 教案提交与评价 */
const router = Router()

// 限流只压在「新建提交」上：一次完整流程是 新建 → 上传 → 分析 → 反思，
// 若每步都计数，正常使用三次就会撞到 3 次/分钟的上限。
router.post('/', requireAuth, planSubmitLimiter, create)
router.put('/:id', requireAuth, update)
router.post('/:id/file', requireAuth, planFileUpload, uploadFile)
router.post('/:id/analyze', requireAuth, analyze)
router.post('/:id/reflection', requireAuth, reflection)

router.get('/:id', requireAuth, detail)
router.get('/:id/report', requireAuth, report)

export default router
