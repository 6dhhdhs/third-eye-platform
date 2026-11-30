import { pool } from '../db.js'

function toNotification(row) {
  return {
    id: Number(row.id),
    kind: row.kind,
    title: row.title,
    body: row.body,
    linkUrl: row.link_url ?? null,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  }
}

export async function pushNotification({ userId, kind = 'system', title, body, linkUrl = null }) {
  const [res] = await pool.execute(
    `INSERT INTO notifications (user_id, kind, title, body, link_url)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, kind, String(title).slice(0, 150), String(body).slice(0, 500), linkUrl ? String(linkUrl).slice(0, 255) : null],
  )
  return Number(res.insertId)
}

export async function listNotifications(userId, limit = 25) {
  const [rows] = await pool.execute(
    `SELECT * FROM notifications
      WHERE user_id = ?
      ORDER BY is_read ASC, created_at DESC, id DESC
      LIMIT ?`,
    [userId, limit],
  )
  const [[unread]] = await pool.execute(
    'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0',
    [userId],
  )
  return {
    items: rows.map(toNotification),
    unreadCount: Number(unread?.cnt || 0),
  }
}

export async function markRead(userId, notificationId) {
  await pool.execute(
    'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
    [notificationId, userId],
  )
  return { ok: true }
}

export async function markAllRead(userId) {
  await pool.execute(
    'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0',
    [userId],
  )
  return { ok: true }
}
