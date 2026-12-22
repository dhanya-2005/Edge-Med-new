import { authenticated, reply, settings, siteOrigin } from '../server/access.js'

const modalities = ['mammography', 'mri', 'ultrasound', 'histopathology']
const classes = ['Healthy', 'Normal', 'Benign', 'Malignant']
const maxFile = 4 * 1024 * 1024

// Use a fixed filename and MIME type. Never pass through user headers or extra form fields.
async function upload(request) {
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data;')) return reply(415)
  if (Number(request.headers.get('content-length')) > maxFile + 16384) return reply(413)
  const form = await request.formData()
  const modality = form.get('modality')
  const file = form.get('file')
  if (!modalities.includes(modality) || !(file instanceof Blob) || !file.size) return reply(400)
  if (file.size > maxFile) return reply(413)
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const startsWith = (...first) => first.every((byte, index) => bytes[index] === byte)
  let format
  if (startsWith(137, 80, 78, 71, 13, 10, 26, 10)) format = 'png'
  else if (startsWith(255, 216, 255)) format = 'jpeg'
  else if (startsWith(66, 77)) format = 'bmp'
  else return reply(415)
  const body = new FormData()
  body.set('modality', modality)
  body.set('file', file.slice(0, file.size, 'image/' + format), 'scan.' + format)
  return body
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return reply(405)
    const origin = siteOrigin(request)
    if (!origin) return reply(403)
    const config = settings()
    if (!config) return reply(503)
    if (!authenticated(request, config, origin)) return reply(401)
    const body = await upload(request).catch(() => reply(400))
    if (body instanceof Response) return body

    try {
      const result = await fetch(config.url + '/predict', {
        method: 'POST',
        redirect: 'error',
        headers: { Origin: origin, Authorization: 'Bearer ' + config.code },
        body,
        signal: AbortSignal.timeout(125000),
      })
      if (!result.ok) {
        return reply([400, 413, 415, 422, 429].includes(result.status) ? result.status : 502)
      }
      // Never forward an upstream error page, redirect, metadata or raw headers.
      const { modality, predicted_class, confidence, heatmap = null } = await result.json()
      if (modality !== body.get('modality') || !classes.includes(predicted_class) || !Number.isFinite(confidence) ||
          confidence < 0 || confidence > 1) return reply(502)
      if (heatmap !== null && (typeof heatmap !== 'string' ||
          heatmap.length > 4 * 1024 * 1024 || !heatmap.startsWith('iVBORw0KGgo') ||
          /[^A-Za-z0-9+/=]/.test(heatmap))) return reply(502)
      return reply(200, { modality, predicted_class, confidence, heatmap })
    } catch {
      return reply(502)
    }
  },
}
