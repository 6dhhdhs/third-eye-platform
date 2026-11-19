import { Router } from 'express'
import {
  deleteAvatar,
  password,
  updateMe,
  uploadAvatar,
} from '../controllers/user.controller.js'
import { requireAuth } from '../middleware/auth.js'
import { avatarUpload } from '../middleware/upload.js'

const router = Router()

router.patch('/me', requireAuth, updateMe)
router.put('/me/password', requireAuth, password)
router.post('/me/avatar', requireAuth, avatarUpload, uploadAvatar)
router.delete('/me/avatar', requireAuth, deleteAvatar)

export default router
