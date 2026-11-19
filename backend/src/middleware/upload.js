import multer from 'multer'
import { AppError, ErrorCodes } from '../utils/AppError.js'

const memory = multer.memoryStorage()

const avatar = multer({ storage: memory, limits: { fileSize: 2 * 1024 * 1024 } })
const planFile = multer({ storage: memory, limits: { fileSize: 10 * 1024 * 1024 } })

function translate(err) {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return new AppError(413, ErrorCodes.UPLOAD_TOO_LARGE, '文件超过大小限制。')
  }
  if (err instanceof multer.MulterError) {
    return new AppError(400, ErrorCodes.VALIDATION_ERROR, '上传参数不正确。')
  }
  return err
}

/** 头像：≤2MB，jpg/png/webp；字段名 avatar */
export function avatarUpload(req, res, next) {
  avatar.single('avatar')(req, res, (err) => (err ? next(translate(err)) : next()))
}

/** 教案文档：≤10MB；字段名 file */
export function planFileUpload(req, res, next) {
  planFile.single('file')(req, res, (err) => (err ? next(translate(err)) : next()))
}
