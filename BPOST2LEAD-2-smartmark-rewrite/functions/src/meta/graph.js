/**
 * Minimal Meta Graph API client with error classification.
 *  kind: 'auth'      → token expired/revoked → channel needs_reauth, no retry
 *        'transient' → rate limit / temporary Meta error → safe to retry later
 *        'permanent' → bad request, permission, media rejected → no retry
 *        'uncertain' → network failure after sending; the post may exist → never retry blindly
 */
const { META_GRAPH_VERSION } = require('../lib/config')

class GraphError extends Error {
  constructor(kind, message, details = {}) {
    super(message)
    this.kind = kind
    this.details = details
  }
}

const RATE_LIMIT_CODES = new Set([4, 17, 32, 613, 80001, 80002, 80004])
const TRANSIENT_CODES = new Set([1, 2])
const AUTH_CODES = new Set([102, 190, 463, 467])

function classify(status, err = {}) {
  const code = Number(err.code)
  if (AUTH_CODES.has(code)) return 'auth'
  if (RATE_LIMIT_CODES.has(code) || TRANSIENT_CODES.has(code) || err.is_transient === true) return 'transient'
  if (status >= 500) return 'transient'
  return 'permanent'
}

function base() {
  return `https://graph.facebook.com/${META_GRAPH_VERSION.value()}`
}

/**
 * @param {'GET'|'POST'|'DELETE'} method
 * @param {string} path  e.g. '/me/accounts'
 * @param {object} params query params (GET) or form body (POST)
 * @param {object} opts  { accessToken, bearer, json }
 */
async function graph(method, path, params = {}, opts = {}) {
  const url = new URL(path.startsWith('http') ? path : base() + path)
  const headers = {}
  let body
  const all = { ...params }
  if (opts.accessToken) all.access_token = opts.accessToken
  if (opts.bearer) headers.Authorization = `Bearer ${opts.bearer}`

  if (method === 'GET' || method === 'DELETE') {
    for (const [k, v] of Object.entries(all)) if (v !== undefined && v !== null) url.searchParams.set(k, String(v))
  } else if (opts.json) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(all)
  } else {
    const form = new URLSearchParams()
    for (const [k, v] of Object.entries(all)) {
      if (v !== undefined && v !== null) form.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v))
    }
    body = form
  }

  let res
  try {
    res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(opts.timeoutMs || 60000) })
  } catch (e) {
    // We can't tell whether Meta received a POST, so a publish may have happened.
    throw new GraphError(method === 'GET' ? 'transient' : 'uncertain', `Network error talking to Meta: ${e.message}`)
  }

  let data = {}
  try { data = await res.json() } catch { /* empty body */ }
  if (!res.ok || data.error) {
    const err = data.error || {}
    throw new GraphError(classify(res.status, err), err.error_user_msg || err.message || `Meta API error ${res.status}`, {
      status: res.status, code: err.code, subcode: err.error_subcode, fbtrace: err.fbtrace_id,
    })
  }
  return data
}

module.exports = { graph, GraphError }
