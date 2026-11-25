import test from 'node:test'
import assert from 'node:assert/strict'
import {
  dayRangeUtc,
  isValidMonth,
  lastNDates,
  localDateOf,
  monthDates,
  previousDate,
} from '../src/utils/datetime.js'
import { parsePagination, pageResult } from '../src/utils/pagination.js'
import { validateMonth } from '../src/utils/content-validation.js'

test('localDateOf 按账户时区换算自然日', () => {
  // 2026-11-10T16:30:00Z = 北京时间 11-11 00:30
  const date = new Date('2026-11-10T16:30:00Z')
  assert.equal(localDateOf(date, 'Asia/Shanghai'), '2026-11-11')
  assert.equal(localDateOf(date, 'UTC'), '2026-11-10')
})

test('dayRangeUtc 把本地零点换回 UTC 边界', () => {
  const { start, end } = dayRangeUtc('2026-11-10', 'Asia/Shanghai')
  assert.equal(start, '2026-11-09 16:00:00')
  assert.equal(end, '2026-11-10 16:00:00')
})

test('dayRangeUtc 在 UTC 时区下退化为一整天', () => {
  const { start, end } = dayRangeUtc('2026-11-10', 'UTC')
  assert.equal(start, '2026-11-10 00:00:00')
  assert.equal(end, '2026-11-11 00:00:00')
})

test('lastNDates 含今天且从早到晚', () => {
  const dates = lastNDates('2026-11-10', 7)
  assert.equal(dates.length, 7)
  assert.equal(dates[0], '2026-11-04')
  assert.equal(dates[6], '2026-11-10')
})

test('previousDate 跨月回退', () => {
  assert.equal(previousDate('2026-11-01'), '2026-10-31')
  assert.equal(previousDate('2026-01-01'), '2025-12-31')
})

test('monthDates 处理闰年二月', () => {
  assert.equal(monthDates('2024-02').length, 29)
  assert.equal(monthDates('2026-02').length, 28)
  assert.equal(monthDates('2026-11')[0], '2026-11-01')
  assert.equal(monthDates('2026-11').at(-1), '2026-11-30')
})

test('isValidMonth 只接受 YYYY-MM 且月份合法', () => {
  assert.equal(isValidMonth('2026-11'), true)
  assert.equal(isValidMonth('2026-13'), false)
  assert.equal(isValidMonth('2026-1'), false)
  assert.equal(isValidMonth('2026/11'), false)
})

test('parsePagination 非法值回退默认值，limit 上限 50', () => {
  assert.deepEqual(parsePagination({}), { page: 1, limit: 10, offset: 0 })
  assert.deepEqual(parsePagination({ page: '3', limit: '20' }), {
    page: 3,
    limit: 20,
    offset: 40,
  })
  assert.equal(parsePagination({ page: '0' }).page, 1)
  assert.equal(parsePagination({ page: 'abc' }).page, 1)
  assert.equal(parsePagination({ limit: '999' }).limit, 50)
  assert.equal(parsePagination({ limit: '-5' }).limit, 1)
})

test('pageResult 返回总页数且至少 1 页', () => {
  assert.deepEqual(pageResult([], 0, { page: 1, limit: 10 }), {
    items: [],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  })
  assert.equal(pageResult([1, 2], 21, { page: 1, limit: 10 }).totalPages, 3)
})

test('validateMonth 缺省时按账户时区计算当前月份', () => {
  // UTC 2026-10-31 16:30 = 北京时间 2026-11-01 00:30
  const boundary = new Date('2026-10-31T16:30:00Z')
  assert.equal(validateMonth('', 'Asia/Shanghai', boundary), '2026-11')
  assert.equal(validateMonth(undefined, 'UTC', boundary), '2026-10')
  assert.equal(validateMonth('2026-13', 'Asia/Shanghai', boundary), null)
})
