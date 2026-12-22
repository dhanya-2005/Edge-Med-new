import { authenticated, reply, settings, siteOrigin } from '../server/access.js'
import { forwardPrediction } from '../server/gateway.js'

const modalities = ['mammography', 'mri', 'ultrasound', 'histopathology']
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

    return forwardPrediction(config, origin, body)
  },
}
