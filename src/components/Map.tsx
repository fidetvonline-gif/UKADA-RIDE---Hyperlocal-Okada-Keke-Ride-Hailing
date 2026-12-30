import { useEffect, useRef, useState } from 'react';
import { routeGeoJSON, type Place } from '../lib/logic.mjs';

export interface MapPoint extends Place { kind: 'pickup' | 'destination' | 'stop' | 'driver' }

const COLORS: Record<string, string> = { pickup: '#059669', destination: '#DC2626', stop: '#D97706', driver: '#1D4ED8' };
const EMPTY_ROUTE = { type: 'FeatureCollection', features: [] };

function drawRoute(map: any, points: MapPoint[]) {
  const apply = () => {
    try {
      const src = map.getSource?.('route');
      if (!src?.setData) return false;
      src.setData(routeGeoJSON(points));
      if (map.getLayer?.('route-casing')) map.moveLayer('route-casing');
      if (map.getLayer?.('route-line')) map.moveLayer('route-line');
      return true;
    } catch { return false; }
  };
  if (apply()) return;
  const retry = () => { apply(); };
  try { map.once?.('style.load', retry); map.once?.('sourcedata', retry); map.once?.('load', retry); } catch { /* noop */ }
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
  const [attempt, setAttempt] = useState(0);
  const key = points.map((p) => `${p.kind}:${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|');

  useEffect(() => {
    let cancelled = false;
    let map: any = null;
    let observer: ResizeObserver | null = null;
    const readyRef = { current: false };
    setFailed(false); setReady(false);
    const failTimer = setTimeout(() => { if (!cancelled && !readyRef.current) setFailed(true); }, 10000);
    const markReady = () => { if (!cancelled && !readyRef.current) { readyRef.current = true; setReady(true); } };

    (async () => {
      try {
        const ml: any = await import('maplibre-gl');
        await import('maplibre-gl/dist/maplibre-gl.css');
        // CRITICAL: bundle the MapLibre worker as a real asset. Without this
        // Vite emits no worker file, the worker URL 404s (SPA HTML), GeoJSON
        // sources never finish and 'load' never fires: stuck "Loading map…".
        try {
          const worker = await import('maplibre-gl/dist/maplibre-gl-worker.mjs?url');
          if (worker?.default && ml.setWorkerUrl) ml.setWorkerUrl(worker.default);
        } catch { /* older builds inline the worker */ }
        if (cancelled || !boxRef.current) return;
        map = new ml.Map({
          container: boxRef.current,
          style: {
            version: 8,
            sources: {
              osm: { type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, attribution: '© OpenStreetMap contributors' },
              route: { type: 'geojson', data: EMPTY_ROUTE },
            },
            layers: [
              { id: 'osm', type: 'raster', source: 'osm' },
              { id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 9, 'line-opacity': 0.95 } },
              { id: 'route-line', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1D4ED8', 'line-width': 5, 'line-opacity': 1 } },
            ],
          } as any,
          center: [7.6834, 5.2891], zoom: 13,
        });
        map._ml = ml;
        mapRef.current = map;
        map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        const onReady = () => { drawRoute(map, pointsRef.current); markReady(); try { map.resize(); } catch { /* noop */ } };
        map.on('style.load', onReady);
        map.on('load', onReady);
        map.on('idle', onReady);
        if (map.isStyleLoaded?.() || map.loaded?.()) onReady();
        drawRoute(map, pointsRef.current);
        markReady(); // pins do not need 'load'
        map.on('error', () => { /* failTimer provides fallback */ });
        map.on('click', (e: any) => pickRef.current?.(e.lngLat.lat, e.lngLat.lng));
        if (typeof ResizeObserver !== 'undefined' && boxRef.current) {
          observer = new ResizeObserver(() => { try { map.resize(); } catch { /* noop */ } });
          observer.observe(boxRef.current);
        }
        requestAnimationFrame(() => { try { map.resize(); } catch { /* noop */ } });
      } catch { if (!cancelled) setFailed(true); }
    })();
    return () => {
      cancelled = true; clearTimeout(failTimer); observer?.disconnect();
      markersRef.current.forEach((m) => { try { m.remove(); } catch { /* noop */ } }); markersRef.current = [];
      if (map) { try { map.remove(); } catch { /* noop */ } }
      if (mapRef.current === map) mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  useEffect(() => {
    const map = mapRef.current; if (!map || !ready) return;
    const ml = map._ml; if (!ml) return;
    markersRef.current.forEach((m) => { try { m.remove(); } catch { /* noop */ } }); markersRef.current = [];
    for (const p of points) {
      const el = document.createElement('div');
      el.className = 'map-pin'; el.style.background = COLORS[p.kind];
      el.title = `${p.kind}: ${p.name}`; el.setAttribute('aria-label', el.title);
      el.textContent = p.kind === 'pickup' ? 'P' : p.kind === 'destination' ? 'D' : p.kind === 'driver' ? 'R' : 'S';
      markersRef.current.push(new ml.Marker({ element: el }).setLngLat([p.lng, p.lat])
        .setPopup(new ml.Popup({ offset: 18 }).setText(`${p.name}`)).addTo(map));
    }
    drawRoute(map, points);
    try {
      if (points.length > 1) {
        const b = new ml.LngLatBounds();
        points.forEach((p) => b.extend([p.lng, p.lat]));
        map.fitBounds(b, { padding: 56, maxZoom: 15, duration: 400 });
      } else if (points.length === 1) map.flyTo({ center: [points[0].lng, points[0].lat], zoom: 14 });
    } catch { /* noop */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, attempt]);

  if (failed) {
    return (
      <div className="map-fallback" style={{ minHeight: height }} role="img" aria-label="Map could not load. Places listed.">
        <strong>Map could not load on this connection.</strong>
        <p>Your places are still saved below — booking works with landmarks.</p>
        <ul>{points.map((p, i) => <li key={i}><span className="dot" style={{ background: COLORS[p.kind] }} />{p.kind}: {p.name} ({p.lat.toFixed(4)}, {p.lng.toFixed(4)})</li>)}</ul>
        <button type="button" className="btn" onClick={() => setAttempt((a) => a + 1)}>Retry map</button>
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
