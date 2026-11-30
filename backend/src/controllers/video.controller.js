import * as videoService from '../services/video.service.js'
import {
  validateExternalVideoAsset,
  validateVideoAssetMeta,
} from '../utils/admin-validation.js'
import { assertId } from '../utils/content-validation.js'
import { parsePagination } from '../utils/pagination.js'
import { assertValid } from '../utils/validation.js'

/* 学习端接口 */
export async function listPublic(req, res) {
  const { page, limit } = parsePagination(req.query, { defaultLimit: 24, maxLimit: 60 })
  const data = await videoService.listPublishedVideos({
    q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
    subject: typeof req.query.subject === 'string' ? req.query.subject.trim() : '',
    category: typeof req.query.category === 'string' ? req.query.category.trim() : '',
    page,
    limit,
  })
  res.json({ ok: true, data })
}

export async function detailPublic(req, res) {
  const video = await videoService.getPublishedVideo(assertId(req.params.id, '视频 ID'))
  res.json({ ok: true, data: { video } })
}

export async function recordWatch(req, res) {
  const data = await videoService.recordVideoWatch(
    req.auth.userId,
    assertId(req.params.id, '视频 ID'),
  )
  res.json({ ok: true, data })
}

/* 管理端接口 */
export async function listAdmin(req, res) {
  const items = await videoService.listAdminVideos({
    q: typeof req.query.q === 'string' ? req.query.q.trim() : '',
    subject: typeof req.query.subject === 'string' ? req.query.subject.trim() : '',
    category: typeof req.query.category === 'string' ? req.query.category.trim() : '',
    status: typeof req.query.status === 'string' ? req.query.status.trim() : '',
  })
  res.json({ ok: true, data: { items, total: items.length } })
}

export async function uploadAdmin(req, res) {
  const meta = assertValid(validateVideoAssetMeta(req.body))
  const video = await videoService.uploadLocalVideo(req.auth.userId, req.file, meta)
  res.status(201).json({ ok: true, data: { video } })
}

export async function createExternalAdmin(req, res) {
  const input = assertValid(validateExternalVideoAsset(req.body))
  const video = await videoService.createExternalVideo(req.auth.userId, input)
  res.status(201).json({ ok: true, data: { video } })
}

export async function updateAdmin(req, res) {
  const input = assertValid(validateVideoAssetMeta(req.body))
  const video = await videoService.updateVideoAsset(
    assertId(req.params.id, '视频 ID'),
    input,
  )
  res.json({ ok: true, data: { video } })
}

export async function removeAdmin(req, res) {
  const data = await videoService.deleteVideoAsset(assertId(req.params.id, '视频 ID'))
  res.json({ ok: true, data })
}
