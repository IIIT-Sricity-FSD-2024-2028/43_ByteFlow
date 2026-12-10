import {API_URL} from '../config/env'

export class ApiError extends Error {
  constructor(message, status, errors) {
    super(message)
    Object.assign(this, {name: 'ApiError', status, errors})
  }
}

let sessionLost = () => {}
// Called when the server no longer accepts this browser's session.
export const onSessionLost = handler => { sessionLost = handler }

// The one place the app talks HTTP. Unwraps {success, data}; throws ApiError otherwise.
export async function request(path, {method = 'GET', body, signal, timeout = 10000} = {}) {
  let response
  try {
    response = await fetch(API_URL + path, {
      method,
      credentials: 'include',
      headers: body === undefined || body instanceof FormData ? {} : {'Content-Type': 'application/json'},
      body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
      signal: signal ?? AbortSignal.timeout(timeout)
    })
  } catch {
    throw new ApiError('Cannot reach the FarmOps server.', 0)
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.success) {
    if (response.status === 401 && path !== '/auth/login') sessionLost()
    throw new ApiError(payload?.message || `Request failed (${response.status}).`, response.status, payload?.errors)
  }
  return payload.data
}

// File uploads report their progress, which fetch cannot.
export function upload(path, form, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', API_URL + path)
    xhr.withCredentials = true
    xhr.timeout = 60000
    xhr.upload.onprogress = event => event.lengthComputable && onProgress?.(Math.round(event.loaded / event.total * 100))
    xhr.onerror = xhr.ontimeout = () => reject(new ApiError('Cannot reach the FarmOps server.', 0))
    xhr.onload = () => {
      let payload = null
      try { payload = JSON.parse(xhr.responseText) } catch {}
      if (xhr.status < 300 && payload?.success) return resolve(payload.data)
      if (xhr.status === 401) sessionLost()
      reject(new ApiError(payload?.message || `Upload failed (${xhr.status}).`, xhr.status, payload?.errors))
    }
    xhr.send(form)
  })
}
