import { getHome } from '../services/home.service.js'

/** GET /api/home */
export async function home(req, res) {
  const data = await getHome(req.auth.userId)
  res.json({ ok: true, data })
}
