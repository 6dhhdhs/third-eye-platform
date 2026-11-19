/**
 * 统一分页参数：page 从 1 开始，limit 默认 10、最大 50。
 * 非法值回退默认值而不是报错，保证列表页不会因为 URL 手改而 500。
 */
export const DEFAULT_LIMIT = 10
export const MAX_LIMIT = 50

export function parsePagination(query = {}) {
  const page = clampInt(query.page, 1, 1, Number.MAX_SAFE_INTEGER)
  const limit = clampInt(query.limit, DEFAULT_LIMIT, 1, MAX_LIMIT)
  return { page, limit, offset: (page - 1) * limit }
}

function clampInt(raw, fallback, min, max) {
  if (raw === undefined || raw === null || raw === '') return fallback
  const value = Number.parseInt(raw, 10)
  if (!Number.isFinite(value)) return fallback
  return Math.min(Math.max(value, min), max)
}

export function pageResult(items, total, { page, limit }) {
  return {
    items,
    total: Number(total) || 0,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil((Number(total) || 0) / limit)),
  }
}
