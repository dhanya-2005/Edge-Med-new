// Optional deployment check. Use only a fixed 64x64 colour pattern, no user data.
// This script is never imported by either the app or its public API.
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { settings } from '../server/access.js'
import { forwardPrediction } from '../server/gateway.js'

const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAnklEQVR4nO3XsQnAMAwAQQU8YIbwWB42C0SVi5fEH6kSF3kMAj0R74r4e3by/hQ7v6I1A2gG0AygrVg7+XSS97XOT7gB+hfuGEAzgDYhoMe8z85PuAH6F+4YQDOANiGgx7x3H6jKAJoBtAkBPea9+0BVBtAMoE0I6DHv3QeqMoBmAG1CQI957z5QlQE0A2gTAnrMe/eBqgygGUBrH/ABgeYiquPb0B4AAAAASUVORK5CYII=', 'base64')

async function check() {
  const origin = process.argv[2]
  if (!/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) return 'invalid_origin'
  const config = settings()
  if (!config) return 'missing_settings'
  const body = new FormData()
  body.set('modality', 'histopathology')
  body.set('file', new Blob([image], { type: 'image/png' }), 'scan.png')
  const response = await forwardPrediction(config, origin, body)
  const data = await response.json()
  if (!response.ok) return data.reason || 'status_' + response.status
  return data.heatmap ? 'ok_with_heatmap' : 'ok_no_heatmap'
}

// Connectivity can change while a release is being built. Keep the UI available
// to report connection errors even if the laptop is offline during this check.
console.log('EdgeMed gateway check:', await check().catch(() => 'check_failed'))
