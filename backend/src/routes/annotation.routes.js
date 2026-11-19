import { Router } from 'express'
import {
  deleteAnnotation,
  updateAnnotation,
} from '../controllers/observation.controller.js'
import { requireAuth } from '../middleware/auth.js'

/** /api/annotations —— 标注的修改与删除（只能操作本人标注） */
const router = Router()

router.patch('/:id', requireAuth, updateAnnotation)
router.delete('/:id', requireAuth, deleteAnnotation)

export default router
