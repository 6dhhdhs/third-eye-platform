import { randomUUID } from 'node:crypto'

const DUPLICATE_ENTRY = 'ER_DUP_ENTRY'

/**
 * 写入一条有效学习行为，并按需写 xAPI 语句。
 * 传入 pool 或事务连接均可。clientEventId 重复时返回 duplicate:true，不重复计数。
 */
export async function recordLearningEvent(
  db,
  { userId, kind, refType = null, refId = null, detail = null, clientEventId = null, xapi = null },
) {
  if (clientEventId) {
    const [existing] = await db.execute(
      'SELECT id FROM learning_events WHERE user_id = ? AND client_event_id = ? LIMIT 1',
      [userId, clientEventId],
    )
    if (existing.length > 0) {
      return { id: Number(existing[0].id), duplicate: true }
    }
  }

  let eventId
  try {
    const [result] = await db.execute(
      `INSERT INTO learning_events
         (user_id, kind, ref_type, ref_id, detail, client_event_id, occurred_at)
       VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [
        userId,
        kind,
        refType,
        refId,
        detail ? JSON.stringify(detail) : null,
        clientEventId,
      ],
    )
    eventId = Number(result.insertId)
  } catch (error) {
    if (error?.code === DUPLICATE_ENTRY && clientEventId) {
      const [rows] = await db.execute(
        'SELECT id FROM learning_events WHERE user_id = ? AND client_event_id = ? LIMIT 1',
        [userId, clientEventId],
      )
      // 表上除主键外只有 (user_id, client_event_id) 一个唯一键，
      // 因此撞键即说明该幂等键已被另一请求写入。并发下本事务快照可能还看不到那一行，
      // 这里按重复处理即可，避免把正常的重试报成 500。
      return {
        id: rows.length > 0 ? Number(rows[0].id) : null,
        duplicate: true,
      }
    }
    throw error
  }

  if (xapi) {
    await recordStatement(db, {
      actorId: userId,
      verb: xapi.verb,
      objectType: xapi.objectType ?? null,
      objectId: xapi.objectId ?? null,
      result: xapi.result ?? null,
      context: xapi.context ?? null,
    })
  }

  return { id: eventId, duplicate: false }
}

/** xAPI 语句写入（本项目的轻量 LRS） */
export async function recordStatement(
  db,
  { actorId, verb, objectType = null, objectId = null, result = null, context = null },
) {
  await db.execute(
    `INSERT INTO xapi_statements
       (statement_id, actor_id, verb, object_type, object_id, result, context, stored_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
    [
      randomUUID(),
      actorId,
      verb,
      objectType,
      objectId === null ? null : String(objectId),
      result ? JSON.stringify(result) : null,
      context ? JSON.stringify(context) : null,
    ],
  )
}
