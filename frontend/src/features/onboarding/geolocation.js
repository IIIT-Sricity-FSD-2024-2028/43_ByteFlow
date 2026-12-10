export const LOCATION_ERRORS = {
  denied: 'Location permission was denied. Allow it in your browser settings, or enter the coordinates below.',
  unavailable: 'Your location could not be determined. Try again, or enter the coordinates below.',
  timeout: 'Finding your location took too long. Try again, or enter the coordinates below.',
  unsupported: 'This browser cannot share a location. Enter the coordinates below.'
}

// Resolves to {position} or {error}; never rejects.
export function currentPosition() {
  if (!navigator.geolocation) return Promise.resolve({error: 'unsupported'})
  return new Promise(resolve => navigator.geolocation.getCurrentPosition(
    ({coords}) => resolve({position: coords}),
    ({code}) => resolve({error: code === 1 ? 'denied' : code === 3 ? 'timeout' : 'unavailable'}),
    {enableHighAccuracy: true, timeout: 15000, maximumAge: 0}
  ))
}

// "19.99750, 73.78980", as copied from a maps app.
export function parsePair(text) {
  const match = text.trim().match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/)
  return match ? [match[1], match[2]] : null
}
