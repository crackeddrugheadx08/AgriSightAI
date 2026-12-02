// Browser requests stay on the frontend origin; Vite forwards /api to FastAPI.
export async function request(path, options = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 120000)
  try {
    const response = await fetch(`/api${path}`, { ...options, signal: controller.signal })
    const text = await response.text()
    let data
    try { data = text ? JSON.parse(text) : null } catch {
      throw new Error(`The server returned ${response.status} instead of JSON. Check that FastAPI is running on port 8000 and restart Vite after replacing vite.config.js.`)
    }
    if (!response.ok) {
      const detail = data?.detail || data?.message
      const message = typeof detail === 'string' ? detail : Array.isArray(detail) ? detail.map(item => item.msg || JSON.stringify(item)).join('; ') : null
      throw new Error(message || `Backend request failed (${response.status}). Check the backend terminal.`)
    }
    return data
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Analysis timed out after two minutes. Check the backend terminal before retrying.')
    if (error instanceof TypeError) throw new Error('Cannot reach the backend. Check that FastAPI is running on port 8000 and the frontend was restarted.')
    throw error
  } finally { clearTimeout(timer) }
}

function isDemoScan(scan) {
  return scan.demo_mode === true || scan.demo_mode === 1 || scan.demo_mode === 'true' || /demo mode/i.test(scan.disease_name || '')
}

export function scanConfidenceText(scan, t) {
  const confidence = Number(scan.confidence)
  if (isDemoScan(scan) || scan.confidence == null || !Number.isFinite(confidence)) {
    return t('results.resultCard.confidence.notAvailable')
  }
  return t('results.resultCard.confidence.value', { confidence: confidence.toFixed(2) })
}

export function normalizeScan(value) {
  const scan = value?.scan || value
  if (!scan || typeof scan !== 'object' || Array.isArray(scan)) throw new Error('The backend returned an invalid scan record.')
  const demo = isDemoScan(scan)
  const confidence = Number(scan.confidence)
  if (!demo && (!scan.disease_name || scan.confidence == null || !Number.isFinite(confidence) || confidence < 0 || confidence > 100)) {
    throw new Error('The backend returned an incomplete prediction. Expected disease_name and confidence from 0 to 100.')
  }
  return { ...scan, id: scan.id ?? scan.scan_id, demo_mode: demo, confidence: Number.isFinite(confidence) ? confidence : 0 }
}

export function imageUrl(scan) {
  const value = scan.image_url || scan.image_path
  if (!value) return undefined
  // Route backend upload URLs through the same-origin proxy, including absolute localhost URLs.
  const marker = value.indexOf('/uploads/')
  if (marker >= 0) return '/api/uploads/' + value.slice(marker + 9).split('/').map(part => { try { return encodeURIComponent(decodeURIComponent(part)) } catch { return encodeURIComponent(part) } }).join('/')
  return '/api/uploads/' + encodeURIComponent(value.split(/[\\/]/).pop())
}
