import * as notificationService from '../services/notification.service.js'
import { assertId } from '../utils/content-validation.js'

export async function list(req, res) {
  const data = await notificationService.listNotifications(req.auth.userId)
  res.json({ ok: true, data })
}

export async function readOne(req, res) {
  await notificationService.markRead(req.auth.userId, assertId(req.params.id, '通知 ID'))
  res.json({ ok: true, data: { read: true } })
}

export async function readAll(req, res) {
  await notificationService.markAllRead(req.auth.userId)
  res.json({ ok: true, data: { readAll: true } })
}
