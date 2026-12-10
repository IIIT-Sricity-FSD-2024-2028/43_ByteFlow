// The typed or picked position as numbers, or null while it is incomplete or outside India.
export function toPoint(latitude, longitude) {
  const lat = Number(latitude), lng = Number(longitude)
  return lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98 ? [lat, lng] : null
}

const plain = text => String(text).toLowerCase().replace(/district|[^a-z]/g, '')

// Differences between the typed address and what the map has at the pin. Advice only.
export function addressWarnings(entered, found) {
  const warnings = []
  const districts = (found.districts ?? []).map(plain).filter(Boolean)
  const district = plain(entered.district)
  if (found.state && plain(found.state) !== plain(entered.state)) {
    warnings.push(`The map places this pin in ${found.state}, but the address says ${entered.state}.`)
  } else if (district && districts.length && !districts.some(d => d.includes(district) || district.includes(d))) {
    warnings.push(`The map places this pin in ${found.districts[0]}, but the district entered is ${entered.district}.`)
  }
  // The first three digits name the postal sorting district; the rest are often wrong in map data.
  if (found.pinCode && found.pinCode.slice(0, 3) !== String(entered.pinCode).slice(0, 3)) {
    warnings.push(`The map shows PIN code ${found.pinCode} here, but ${entered.pinCode} was entered.`)
  }
  return warnings
}
