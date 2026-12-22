import { clearCookie, loginCookie, reply, settings, siteOrigin, validLogin, issuePass, validPass } from '../server/access.js'

export default {
  async fetch(request) {
    const origin = siteOrigin(request)
    if (!origin) return reply(403)
    if (request.method === 'DELETE') return reply(200, {}, clearCookie())
    if (request.method !== 'POST') return reply(405)
    const config = settings()
    if (!config) return reply(503)
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply(415)
    if (Number(request.headers.get('content-length')) > 4096) return reply(413)
    try {
      const data = await request.json()
      if (!data) return reply(400)
      if (data.action === 'register') {
        if (!validLogin(data, config)) return reply(401)
        return reply(200, { ticket: issuePass(config, origin) })
      }
      if (!validLogin(data, config) && !validPass(data.ticket, config, origin)) return reply(401)
      return reply(200, { ok: true }, loginCookie(config, origin))
    } catch {
      return reply(400)
    }
  },
}
