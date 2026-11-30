import { Router } from 'express'
import { create, detail, list } from '../controllers/speaking.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { videoUpload } from '../middleware/upload.js'

const router = Router()

function optionalVideoUpload(req, res, next) {
  const ct = String(req.headers['content-type'] || '')
  if (ct.includes('multipart/form-data')) {
    return videoUpload(req, res, next)
  }
  return next()
}

router.get('/', requireAuth, list)
router.post('/', requireAuth, optionalVideoUpload, create)
router.get('/:id', requireAuth, detail)

export default router
