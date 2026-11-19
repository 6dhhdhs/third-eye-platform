import * as userService from '../services/user.service.js'
import { validateNickname, validatePasswordChange } from '../utils/content-validation.js'
import { assertValid } from '../utils/validation.js'
import { revokeToken } from '../utils/token-blacklist.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'

/** PATCH /api/users/me */
export async function updateMe(req, res) {
  const input = assertValid(validateNickname(req.body))
  const user = await userService.updateProfile(req.auth.userId, input)
  res.json({ ok: true, data: { user } })
}

/** PUT /api/users/me/password */
export async function password(req, res) {
  const input = assertValid(validatePasswordChange(req.body))
  await userService.changePassword(req.auth.userId, input)
  // 改密后让当前 token 立即失效，要求重新登录
  revokeToken(req.auth.jti, req.auth.exp)
  res.json({
    ok: true,
    data: { message: '密码已更新，请使用新密码重新登录。' },
  })
}

/** POST /api/users/me/avatar */
export async function uploadAvatar(req, res) {
  if (!req.file) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '请选择头像图片。')
  }
  const data = await userService.updateAvatar(req.auth.userId, req.file)
  res.json({ ok: true, data })
}

/** DELETE /api/users/me/avatar */
export async function deleteAvatar(req, res) {
  const data = await userService.removeAvatar(req.auth.userId)
  res.json({ ok: true, data })
}
