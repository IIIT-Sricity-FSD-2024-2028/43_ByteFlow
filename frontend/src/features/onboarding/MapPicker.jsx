import React, {useEffect, useRef, useState} from 'react'
import 'leaflet/dist/leaflet.css'

// OpenStreetMap's public tiles suit development and light use; set VITE_TILE_URL for another provider.
const TILES = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
const INDIA_VIEW = [[22.5, 79], 4]

// A map with the farm pin. Without onPick it only shows the position.
export default function MapPicker({point, onPick}) {
  const box = useRef(null), map = useRef(null), marker = useRef(null)
  const pick = useRef(onPick)
  pick.current = onPick
  const [leaflet, setLeaflet] = useState(null)
  const [failed, setFailed] = useState('')

  useEffect(() => {
    let gone = false
    import('leaflet').then(module => {
      if (gone) return
      const L = module.default ?? module
      const fixed = !pick.current
      map.current = L.map(box.current, {scrollWheelZoom: false, dragging: !fixed, doubleClickZoom: !fixed, keyboard: !fixed}).setView(...INDIA_VIEW)
      L.tileLayer(TILES, {maxZoom: 19, attribution: ATTRIBUTION})
        .on('tileerror', () => setFailed('Map images could not be loaded.'))
        .on('tileload', () => setFailed(''))
        .addTo(map.current)
      if (!fixed) map.current.on('click', ({latlng}) => pick.current(latlng.lat, latlng.lng))
      setLeaflet(L)
    }).catch(() => !gone && setFailed('The map could not be loaded.'))
    return () => { gone = true; map.current?.remove(); map.current = marker.current = null }
  }, [])

  const latitude = point?.[0], longitude = point?.[1]
  useEffect(() => {
    if (!leaflet || !map.current) return
    if (!point) { marker.current?.remove(); marker.current = null; return }
    if (!marker.current) {
      const icon = leaflet.divIcon({className: 'farm-pin', iconSize: [28, 28], iconAnchor: [14, 33]})
      marker.current = leaflet.marker(point, {icon, draggable: Boolean(pick.current), keyboard: false, title: 'Pin position'}).addTo(map.current)
      marker.current.on('dragend', () => { const {lat, lng} = marker.current.getLatLng(); pick.current(lat, lng) })
    }
    marker.current.setLatLng(point)
    map.current.setView(point, Math.max(map.current.getZoom(), 15), {animate: false})
  }, [leaflet, latitude, longitude])

  return <>
    <div ref={box} className="farm-map" role="region" aria-label="Location map"/>
    {failed && <p className="formError" role="alert">{failed}{onPick && ' You can still use your device location or enter the coordinates.'}</p>}
  </>
}
