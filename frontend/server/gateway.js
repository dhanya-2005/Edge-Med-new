import { reply } from './access.js'

const classes = ['Healthy', 'Normal', 'Benign', 'Malignant']
const failures = new Map([
  [401, 'gateway_code'], [403, 'gateway_denied'],
  [404, 'gateway_address'], [410, 'gateway_address'], [530, 'gateway_address'],
  [502, 'gateway_offline'], [503, 'model_unavailable'], [500, 'model_error'],
  [504, 'timeout'], [524, 'timeout'],
])

// Only return fixed codes. Raw exceptions and response bodies may contain
// the private tunnel address, credentials or uploaded image data.
function unavailable(reason) {
  return reply(502, { reason })
}

export async function forwardPrediction(config, origin, body) {
  const signal = AbortSignal.timeout(125000)
  const send = () => fetch(config.url + '/predict', {
    method: 'POST',
    redirect: 'error',
    headers: { Origin: origin, Authorization: 'Bearer ' + config.code },
    body, signal,
  })
  const dnsFailure = error => ['ENOTFOUND', 'EAI_AGAIN'].includes(error?.cause?.code)
  let result
  try {
    result = await send().catch(async error => {
      // Retry only DNS failures. A timeout could mean the model is already running.
      if (!dnsFailure(error)) throw error
      await new Promise(resolve => setTimeout(resolve, 600))
      return send()
    })
  } catch (error) {
    if (dnsFailure(error)) return unavailable('gateway_dns')
    if (signal.aborted || error?.name === 'TimeoutError') return unavailable('timeout')
    return unavailable('connection')
  }
  if (!result.ok) {
    if ([400, 413, 415, 422, 429].includes(result.status)) return reply(result.status)
    return unavailable(failures.get(result.status) || 'connection')
  }

  // Never forward an upstream error page, redirect, metadata or raw headers.
  const data = await result.json().catch(() => null)
  const { modality, predicted_class, confidence, heatmap = null } = data ?? {}
  if (modality !== body.get('modality') || !classes.includes(predicted_class) ||
      !Number.isFinite(confidence) || confidence < 0 || confidence > 1 ||
      (heatmap !== null && (typeof heatmap !== 'string' ||
       heatmap.length > 4 * 1024 * 1024 || !heatmap.startsWith('iVBORw0KGgo') ||
       /[^A-Za-z0-9+/=]/.test(heatmap)))) {
    return unavailable('invalid_result')
  }
  return reply(200, { modality, predicted_class, confidence, heatmap })
}
