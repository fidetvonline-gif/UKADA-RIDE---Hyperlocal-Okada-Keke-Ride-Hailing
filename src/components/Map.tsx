import { useEffect, useRef, useState } from 'react';
import { routeGeoJSON, type Place } from '../lib/logic.mjs';

export interface MapPoint extends Place { kind: 'pickup' | 'destination' | 'stop' | 'driver' }

const COLORS: Record<string, string> = { pickup: '#059669', destination: '#DC2626', stop: '#D97706', driver: '#1D4ED8' };
const EMPTY_ROUTE = { type: 'FeatureCollection', features: [] };

/** Push the current route into the map source and keep its layers on top of
 *  the raster tiles. Safe to call before style load: defers to style.load. */
function drawRoute(map: any, points: MapPoint[]) {
  const apply = () => {
    const src = map.getSource?.('route');
    if (!src) return;
    src.setData(routeGeoJSON(points));
    // Re-assert layer order above the OSM raster layer.
    if (map.getLayer?.('route-casing')) map.moveLayer('route-casing');
    if (map.getLayer?.('route-line')) map.moveLayer('route-line');
  };
  if (map.isStyleLoaded?.()) apply();
  else map.once?.('style.load', apply);
}

/** MapLibre + OpenStreetMap raster tiles (free, no key). Falls back to a place list. */
export default function Map({ points, height = 320, onPick, pickMode }: {
  points: MapPoint[]; height?: number;
  onPick?: (lat: number, lng: number) => void; pickMode?: 'pickup' | 'destination';
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const pickRef = useRef(onPick); pickRef.current = onPick;
  const pointsRef = useRef(points); pointsRef.current = points;
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const key = points.map((p) => `${p.kind}:${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        if (cancelled || !boxRef.current || mapRef.current) return;
        const map = new ml.Map({
          container: boxRef.current,
          style: {
            version: 8,
            sources: {
              osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors' },
              // Route source + layers live in the initial style, above the
              // raster layer, so they exist the moment the style loads —
              // no addSource/addLayer timing race after load.
              route: { type: 'geojson', data: EMPTY_ROUTE },
            },
            layers: [
              { id: 'osm', type: 'raster', source: 'osm' },
              {
                id: 'route-casing', type: 'line', source: 'route',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: { 'line-color': '#FFFFFF', 'line-width': 9, 'line-opacity': 0.95 },
              },
              {
                id: 'route-line', type: 'line', source: 'route',
                layout: { 'line-join': 'round', 'line-cap': 'round' },
                paint: { 'line-color': '#1D4ED8', 'line-width': 5, 'line-opacity': 1 },
              },
            ],
          } as any,
          center: [7.6834, 5.2891], zoom: 13,
        });
        map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        map.on('style.load', () => { if (!cancelled) drawRoute(map, pointsRef.current); });
        map.on('load', () => { if (!cancelled) { drawRoute(map, pointsRef.current); setReady(true); } });
        map.on('error', () => { /* tile errors: keep map, list below still works */ });
        map.on('click', (e: any) => pickRef.current?.(e.lngLat.lat, e.lngLat.lng));
        mapRef.current = map;
        (mapRef.current as any)._ml = ml;
      } catch { if (!cancelled) setFailed(true); }
    })();
    const t = setTimeout(() => { if (!mapRef.current) setFailed(true); }, 12000);
    return () => { cancelled = true; clearTimeout(t); };
  }, []);

  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return;
    const ml = map._ml;
    markersRef.current.forEach((m) => m.remove()); markersRef.current = [];
    for (const p of points) {
      const el = document.createElement('div');
      el.className = 'map-pin'; el.style.background = COLORS[p.kind];
      el.title = `${p.kind}: ${p.name}`; el.setAttribute('aria-label', el.title);
      el.textContent = p.kind === 'pickup' ? 'P' : p.kind === 'destination' ? 'D' : p.kind === 'driver' ? 'R' : 'S';
      markersRef.current.push(new ml.Marker({ element: el }).setLngLat([p.lng, p.lat])
        .setPopup(new ml.Popup({ offset: 18 }).setText(`${p.name}`)).addTo(map));
    }
    drawRoute(map, points);
    if (points.length > 1) {
      const b = new ml.LngLatBounds();
      points.forEach((p) => b.extend([p.lng, p.lat]));
      map.fitBounds(b, { padding: 56, maxZoom: 15, duration: 400 });
    } else if (points.length === 1) map.flyTo({ center: [points[0].lng, points[0].lat], zoom: 14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  if (failed) {
    return (
      <div className="map-fallback" style={{ minHeight: height }} role="img" aria-label="Map could not load. Places listed.">
        <strong>Map could not load on this connection.</strong>
        <p>Your places are still saved below — booking works with landmarks.</p>
        <ul>{points.map((p, i) => <li key={i}><span className="dot" style={{ background: COLORS[p.kind] }} />{p.kind}: {p.name} ({p.lat.toFixed(4)}, {p.lng.toFixed(4)})</li>)}</ul>
      </div>
    );
  }
  return (
    <div className="map-wrap">
      <div ref={boxRef} className="map-box" style={{ height }} aria-label="Map of pickup and destination" />
      {!ready && <div className="map-loading">Loading map…</div>}
      {onPick && <div className="map-hint">Tap map to set {pickMode === 'destination' ? 'destination' : 'pickup'}</div>}
    </div>
  );
}
