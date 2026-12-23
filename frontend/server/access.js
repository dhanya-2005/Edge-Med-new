import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import process from 'node:process'

const cookieName = '__Host-edgemed'
const ttl = 8 * 60 * 60
const cookieFlags = 'Path=/; HttpOnly; Secure; SameSite=Strict'

export function reply(status, data = {}, cookie) {
  const headers = {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  }
  if (cookie) headers['Set-Cookie'] = cookie
  return Response.json(data, { status, headers })
}

export function siteOrigin(request) {
  const origin = new URL(request.url).origin
  if (!/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) return null
  return request.headers.get('origin') === origin ? origin : null
}

export function settings() {
  const url = (process.env.EDGEMED_TUNNEL_URL || '').trim().replace(/\/$/, '')
  // Vercel cannot rename an existing sensitive variable. Use one secret for
  // both cookie signatures and the gateway, with the documented name first.
  const code = (process.env.EDGEMED_SESSION_CODE ?? process.env.EDGEMED_SESSION_KEY ?? '').trim()
  const password = process.env.EDGEMED_DEMO_PASSWORD || ''
  if (!/^https:\/\/[a-z0-9-]{1,63}\.trycloudflare\.com$/.test(url) ||
      !/^[A-Za-z0-9_-]{20,128}$/.test(code) || password.trim().length < 16 ||
      password.length > 256 || password.trim() === code) return null
  return { url, code, password }
}

function hash(text) {
  return createHash('sha256').update(text).digest()
}

export function validLogin({ email, password } = {}, config) {
  return typeof password === 'string' && password.length <= 256 &&
    timingSafeEqual(hash(password), hash(config.password)) && email === 'demo@edgemed.com'
}

// Bind the cookie to this site and both credentials. Rotation invalidates old logins.
// Only the expiry, a random nonce, and a signature are sent to the browser.
function signature(config, origin, value) {
  return createHmac('sha256', config.code)
    .update(JSON.stringify(['edgemed-login-v1', origin, config.password, value]))
    .digest('base64url')
}

export function loginCookie(config, origin) {
  const value = Math.floor(Date.now() / 1000 + ttl) + '.' + randomBytes(16).toString('base64url')
  return cookieName + '=' + value + '.' + signature(config, origin, value) +
    '; Max-Age=' + ttl + '; ' + cookieFlags
}

export function clearCookie() {
  return cookieName + '=; Max-Age=0; ' + cookieFlags
}

export function authenticated(request, config, origin) {
  const cookie = (request.headers.get('cookie') || '').split(';')
    .map(s => s.trim()).find(s => s.startsWith(cookieName + '='))
  if (!cookie) return false
  const token = cookie.slice(cookieName.length + 1)
  if (!/^\d{10}\.[\w-]{22}\.[\w-]{43}$/.test(token)) return false
  const [expires, nonce, mac] = token.split('.')
  return Number(expires) > Date.now() / 1000 &&
    timingSafeEqual(hash(mac), hash(signature(config, origin, expires + '.' + nonce)))
}

// A browser profile keeps this admission ticket encrypted with its own password.
// Rotating the team password invalidates all tickets. A gateway restart does not.
function profileProof(config, origin, id) {
  return createHmac('sha256', config.password)
    .update(JSON.stringify(['edgemed-profile-v1', origin, id]))
    .digest('base64url')
}

export function issuePass(config, origin) {
  const id = randomBytes(24).toString('base64url')
  return id + '.' + profileProof(config, origin, id)
}

export function validPass(ticket, config, origin) {
  if (typeof ticket !== 'string' || !/^[\w-]{32}\.[\w-]{43}$/.test(ticket)) return false
  const [id, mac] = ticket.split('.')
  return timingSafeEqual(hash(mac), hash(profileProof(config, origin, id)))
}
