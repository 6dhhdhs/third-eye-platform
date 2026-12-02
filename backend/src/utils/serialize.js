/**
 * 统一把数据库行转成前端使用的 camelCase 结构，严禁返回 password_hash。
 */
export function toPublicUser(row) {
  return {
    id: Number(row.id),
    username: row.username,
    nickname: row.nickname,
    gender: row.gender || 'undisclosed',
    age: row.age == null ? null : Number(row.age),
    bio: row.bio ?? null,
    email: row.email,
    role: row.role,
    examStage: row.exam_stage || '高中',
    examDate: row.exam_date ? String(row.exam_date).slice(0, 10) : null,
    timezone: row.timezone,
    avatarUrl: row.avatar_url ?? null,
    createdAt: row.created_at,
  }
}
