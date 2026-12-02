/**
 * 轻量有效学习行为记录（支撑每日四选一打卡资格判定）
 */
export async function recordLearningEvent(
  conn,
  { userId, kind, refType = null, refId = null, detail = null, clientEventId = null },
) {
  const [result] = await conn.execute(
    `INSERT IGNORE INTO learning_events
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
  const inserted = result.affectedRows > 0
  return {
    inserted,
    eventId: inserted ? Number(result.insertId) : null,
  }
}

/** 轻量兼容保留：已移除冗余 xAPI 表，调用方无需改动 */
export async function recordStatement() {
  return null
}
