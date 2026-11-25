/**
 * Leaflet + OpenStreetMap map for supervisor location preview/selection.
 *
 * Leaflet is imported lazily so the rest of the application does not pay for
 * it until a location section is actually opened. If the dynamic import or the
 * tiles fail (offline, blocked), the component degrades to a coordinates + OSM
 * link fallback and the numeric/address fields remain fully usable.
 */
import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import styles from './supervisorLocation.module.css';

const DEFAULT_CENTER = [15.9129, 79.74]; // Andhra Pradesh, India
const OSM_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors';

function validPoint(latitude, longitude) {
  return (
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude)) &&
    latitude !== null &&
    latitude !== undefined &&
    longitude !== null &&
    longitude !== undefined
  );
}

export default function LocationMap({
  latitude,
  longitude,
  onChange,
  interactive = true,
  height = 240,
  ariaLabel = 'Selected service location map',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const leafletRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const interactiveRef = useRef(interactive);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  useEffect(() => {
    interactiveRef.current = interactive;
  }, [interactive]);

  const hasPoint = validPoint(latitude, longitude);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const mod = await import('leaflet');
        if (cancelled || !containerRef.current) return;
        const L = mod.default || mod;
        leafletRef.current = L;

        const center = hasPoint
          ? [Number(latitude), Number(longitude)]
          : DEFAULT_CENTER;
        const map = L.map(containerRef.current, {
          center,
          zoom: hasPoint ? 13 : 5,
          scrollWheelZoom: false,
        });
        mapRef.current = map;

        L.tileLayer(OSM_URL, {
          attribution: OSM_ATTRIBUTION,
          maxZoom: 19,
        }).addTo(map);

        map.on('click', (event) => {
          if (!interactiveRef.current) return;
          onChangeRef.current?.({
            latitude: Number(event.latlng.lat.toFixed(7)),
            longitude: Number(event.latlng.lng.toFixed(7)),
            accuracyM: null,
            source: 'MANUAL',
          });
        });

        setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markerRef.current = null;
    };
    // The map is created once; subsequent point changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the marker and viewport in sync with the selected point.
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (status !== 'ready' || !L || !map) return;

    if (!hasPoint) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    const position = [Number(latitude), Number(longitude)];
    if (!markerRef.current) {
      markerRef.current = L.marker(position, {
        draggable: interactive,
        icon: L.divIcon({
          className: styles.marker,
          html: '<span></span>',
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        }),
      }).addTo(map);
      markerRef.current.on('dragend', () => {
        const next = markerRef.current.getLatLng();
        onChangeRef.current?.({
          latitude: Number(next.lat.toFixed(7)),
          longitude: Number(next.lng.toFixed(7)),
          accuracyM: null,
          source: 'MANUAL',
        });
      });
    } else {
      markerRef.current.setLatLng(position);
    }

    if (interactive) {
      const zoom = Math.max(map.getZoom(), 13);
      if (!map.getBounds().contains(position) || map.getZoom() < 13) {
        map.setView(position, zoom);
      }
    }
  }, [status, hasPoint, latitude, longitude, interactive]);

  if (status === 'error') {
    return (
      <div className={styles.mapFallback}>
        <p>The map preview could not load.</p>
        {hasPoint ? (
          <>
            <p className={styles.mapFallbackCoords}>
              {Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)}
            </p>
            <a
              className={styles.mapLink}
              href={`https://www.openstreetmap.org/?mlat=${Number(latitude)}&mlon=${Number(longitude)}#map=14/${Number(latitude)}/${Number(longitude)}`}
              target="_blank"
              rel="noreferrer"
            >
              Open this point in OpenStreetMap
            </a>
          </>
        ) : (
          <p>Use “Use My Location” or enter the coordinates manually.</p>
        )}
      </div>
    );
  }

  return (
    <div
      className={styles.mapWrap}
      style={{ height }}
      aria-label={ariaLabel}
      role="img"
    >
      <div ref={containerRef} className={styles.mapCanvas} />
      {status === 'loading' ? (
        <span className={styles.mapLoading}>Loading map…</span>
      ) : null}
    </div>
  );
}
