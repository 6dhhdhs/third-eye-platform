import * as checkinService from '../services/checkin.service.js'
import { validateMonth } from '../utils/content-validation.js'
import { AppError, ErrorCodes } from '../utils/AppError.js'

/** GET /api/checkins/today */
export async function today(req, res) {
  const timezone = await checkinService.getUserTimezone(req.auth.userId)
  const data = await checkinService.getToday(req.auth.userId, timezone)
  res.json({ ok: true, data })
}

/** POST /api/checkins */
export async function create(req, res) {
  const timezone = await checkinService.getUserTimezone(req.auth.userId)
  const data = await checkinService.checkIn(req.auth.userId, timezone)
  res.json({ ok: true, data })
}

/** GET /api/checkins/calendar?month=YYYY-MM */
export async function calendar(req, res) {
  const timezone = await checkinService.getUserTimezone(req.auth.userId)
  const month = validateMonth(req.query.month, timezone)
  if (!month) {
    throw new AppError(400, ErrorCodes.VALIDATION_ERROR, '月份格式应为 YYYY-MM。', {
      month: '请输入形如 2026-11 的月份。',
    })
  }
  const data = await checkinService.calendar(req.auth.userId, month, timezone)
  res.json({ ok: true, data })
}
