// Pure UKADA client logic — shared by UI and tests. Mirrors worker fare rules.
export const FALLBACK_LANDMARKS = [
  { id: 'poly-gate', name: 'Federal Polytechnic Ukana (Main Gate)', area: 'Ukana Central', lat: 5.2891, lng: 7.6834, type: 'campus' },
  { id: 'ukana-market', name: 'Ukana Ikot Ideh Market & Junction', area: 'Ukana Central', lat: 5.2815, lng: 7.675, type: 'market' },
  { id: 'ukana-hospital', name: 'Ukana Cottage Hospital', area: 'Ukana Central', lat: 5.284, lng: 7.6792, type: 'hospital' },
  { id: 'ikot-ekpene-plaza', name: 'Ikot Ekpene Plaza & Raffia City Market', area: 'Ikot Ekpene Urban', lat: 5.1832, lng: 7.7142, type: 'market' },
  { id: 'akwa-poly-junc', name: 'Akwa Ibom State Polytechnic Main Junction', area: 'Ikot Ekpene Urban', lat: 5.195, lng: 7.708, type: 'campus' },
  { id: 'ik-motor-park', name: 'Ikot Ekpene Central Motor Park', area: 'Ikot Ekpene Urban', lat: 5.181, lng: 7.7115, type: 'motor_park' },
];
export const FALLBACK_FARES = [
  { vehicleType: 'okada', baseFare: 250, perKmRate: 120, minFare: 300, cancelFee: 150 },
  { vehicleType: 'keke', baseFare: 400, perKmRate: 160, minFare: 450, cancelFee: 200 },
];
export function haversineKm(a, b, c, d) {
  const R = 6371, t = (x) => (x * Math.PI) / 180;
  const h = Math.sin(t(c - a) / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(t(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function routeKm(points) {
  let km = 0;
  for (let i = 1; i < points.length; i++) km += haversineKm(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  return Math.max(0.3, km);
}
/** Valid GeoJSON for the map route line. A bare Feature without `properties`
 *  can be silently dropped by MapLibre's GeoJSON source, so always emit a
 *  FeatureCollection with properties, [lng, lat] order, finite coords only. */
export function routeGeoJSON(points) {
  const coords = (points || [])
    .filter((p) => p && p.kind !== 'driver' && Number.isFinite(p.lat) && Number.isFinite(p.lng))
    .map((p) => [p.lng, p.lat]);
  return {
    type: 'FeatureCollection',
    features: coords.length > 1
      ? [{ type: 'Feature', properties: { kind: 'route' }, geometry: { type: 'LineString', coordinates: coords } }]
      : [],
  };
}
export function estimateFare(rule, km, surcharge = 0) {
  if (!rule) return 0;
  return Math.max(rule.minFare, Math.round((rule.baseFare + rule.perKmRate * km) / 50) * 50) + surcharge;
}
export function surchargeFor(draft) {
  const parcel = draft.tripType === 'parcel' ? ({ small: 0, medium: 100, large: 200 }[draft.parcelSize] || 0) : 0;
  const extra = draft.vehicleType === 'keke' ? Math.min(2, Math.max(0, draft.extraPassengers || 0)) * 100 : 0;
  return (draft.luggage ? 100 : 0) + extra + parcel + (draft.stops?.length || 0) * 50;
}
export function proposeBounds(rule, estimate) {
  return {
    min: Math.max(rule?.minFare || 300, Math.ceil((estimate * 0.7) / 50) * 50),
    max: Math.floor((estimate * 1.5) / 50) * 50,
  };
}
export const naira = (n) => '₦' + Number(n || 0).toLocaleString('en-NG');
export const ACTIVE_STATUSES = ['requested', 'searching', 'manual_dispatch', 'accepted', 'arrived', 'in_progress'];
export const statusLabel = (s) => ({
  requested: 'Scheduled', searching: 'Finding driver', manual_dispatch: 'Control dispatching',
  accepted: 'Driver coming', arrived: 'Driver arrived', in_progress: 'On trip',
  completed: 'Completed', cancelled: 'Cancelled', no_driver_found: 'No driver found',
}[s] || s);
export function validateDraft(draft) {
  if (!draft.pickup?.name) return 'Choose a pickup place.';
  if (!draft.destination?.name) return 'Choose a destination.';
  if (draft.pickup.name === draft.destination.name && draft.pickup.lat === draft.destination.lat) return 'Pickup and destination cannot be the same place.';
  if (draft.tripType === 'parcel' && (!draft.recipientName?.trim() || !draft.recipientPhone?.trim())) return 'Recipient name and phone are required for parcel delivery.';
  if (draft.scheduledAt && new Date(draft.scheduledAt) <= new Date()) return 'Scheduled time must be in the future.';
  return '';
}
