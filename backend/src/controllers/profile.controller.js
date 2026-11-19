import { getProfile } from '../services/profile.service.js'

/** GET /api/profile */
export async function profile(req, res) {
  const data = await getProfile(req.auth.userId)
  res.json({ ok: true, data })
}
