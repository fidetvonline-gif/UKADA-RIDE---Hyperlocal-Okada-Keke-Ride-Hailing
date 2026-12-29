// UKADA Ride API — Cloudflare Pages Functions + D1. Free tier only.
const enc = new TextEncoder();
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', ...headers } });
const err = (msg, status = 400) => json({ error: msg }, status);
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64ud = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const haversineKm = (a, b, c, d) => { const R = 6371, t = x => x * Math.PI / 180; const h = Math.sin(t(c - a) / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(t(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
export const fareFor = (rule, km) => Math.max(rule.minFare ?? rule.min_fare, Math.round(((rule.baseFare ?? rule.base_fare) + (rule.perKmRate ?? rule.per_km_rate) * km) / 50) * 50);

async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$100000$${b64u(salt)}$${b64u(bits)}`;
}
async function verifyPassword(pw, stored) {
  try { const [, it, salt, hash] = stored.split('$'); const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b64ud(salt), iterations: +it, hash: 'SHA-256' }, key, 256);
    return b64u(bits) === hash; } catch { return false; }
}
async function sign(env, payload) {
  const secret = env.SESSION_SECRET || 'ukada-dev-secret-change-in-production';
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return `${body}.${b64u(sig)}`;
}
async function session(env, req) {
  const cookie = req.headers.get('cookie') || '';
  const token = cookie.match(/ukada_session=([^;]+)/)?.[1]; if (!token) return null;
  const [body, sig] = token.split('.'); if (!body || !sig) return null;
  const secret = env.SESSION_SECRET || 'ukada-dev-secret-change-in-production';
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('HMAC', key, b64ud(sig), enc.encode(body)); if (!ok) return null;
  const p = JSON.parse(new TextDecoder().decode(b64ud(body)));
  if (p.exp < Date.now()) return null; return p;
}
const cookieFor = async (env, user) => `ukada_session=${await sign(env, { id: user.id, role: user.role, name: user.name, exp: Date.now() + 12 * 3600e3 })}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200`;
const clearCookie = 'ukada_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0';
const all = async (db, sql, ...p) => (await db.prepare(sql).bind(...p).all()).results;
const one = async (db, sql, ...p) => await db.prepare(sql).bind(...p).first();
const run = async (db, sql, ...p) => await db.prepare(sql).bind(...p).run();
const audit = async (db, actor, action, details) => { try { await run(db, 'INSERT INTO audit_logs(id,actor_id,actor_name,actor_role,action,details) VALUES(?,?,?,?,?,?)', uid(), actor?.id || null, actor?.name || 'System', actor?.role || 'system', action, details); } catch {} };
const isAdmin = u => u && ['admin', 'super_admin'].includes(u.role);
const pin4 = () => String(Math.floor(1000 + Math.random() * 9000));
const shareTok = () => b64u(crypto.getRandomValues(new Uint8Array(18)));
const parseJson = (v, d) => { try { return JSON.parse(v || ''); } catch { return d; } };
let featuresReady = null;
const FEATURE_DDL = [
 "ALTER TABLE users ADD COLUMN auto_share_night INTEGER NOT NULL DEFAULT 0",
 "ALTER TABLE drivers ADD COLUMN gender TEXT","ALTER TABLE drivers ADD COLUMN safety_score REAL",
 "ALTER TABLE drivers ADD COLUMN safety_samples INTEGER NOT NULL DEFAULT 0","ALTER TABLE drivers ADD COLUMN helmet_confirmed_at TEXT",
 "ALTER TABLE drivers ADD COLUMN licence_expiry TEXT","ALTER TABLE drivers ADD COLUMN insurance_expiry TEXT","ALTER TABLE drivers ADD COLUMN vehicle_papers_expiry TEXT",
 "ALTER TABLE driver_applications ADD COLUMN gender TEXT","ALTER TABLE driver_applications ADD COLUMN licence_expiry TEXT",
 "ALTER TABLE driver_applications ADD COLUMN insurance_expiry TEXT","ALTER TABLE driver_applications ADD COLUMN vehicle_papers_expiry TEXT",
 "ALTER TABLE trips ADD COLUMN trip_type TEXT NOT NULL DEFAULT 'ride'","ALTER TABLE trips ADD COLUMN fare_mode TEXT NOT NULL DEFAULT 'fixed'",
 "ALTER TABLE trips ADD COLUMN proposed_fare INTEGER","ALTER TABLE trips ADD COLUMN ride_pin TEXT",
 "ALTER TABLE trips ADD COLUMN pin_attempts INTEGER NOT NULL DEFAULT 0","ALTER TABLE trips ADD COLUMN pin_verified_at TEXT",
 "ALTER TABLE trips ADD COLUMN share_token TEXT","ALTER TABLE trips ADD COLUMN scheduled_at TEXT",
 "ALTER TABLE trips ADD COLUMN stops_json TEXT NOT NULL DEFAULT '[]'","ALTER TABLE trips ADD COLUMN female_driver_preferred INTEGER NOT NULL DEFAULT 0",
 "ALTER TABLE trips ADD COLUMN luggage INTEGER NOT NULL DEFAULT 0","ALTER TABLE trips ADD COLUMN extra_passengers INTEGER NOT NULL DEFAULT 0",
 "ALTER TABLE trips ADD COLUMN surcharge INTEGER NOT NULL DEFAULT 0","ALTER TABLE trips ADD COLUMN recipient_name TEXT",
 "ALTER TABLE trips ADD COLUMN recipient_phone TEXT","ALTER TABLE trips ADD COLUMN parcel_size TEXT",
 "ALTER TABLE trips ADD COLUMN parcel_description TEXT","ALTER TABLE trips ADD COLUMN recipient_pin TEXT",
 "ALTER TABLE trips ADD COLUMN parcel_photo TEXT","ALTER TABLE trips ADD COLUMN delivered_at TEXT",
 "ALTER TABLE trips ADD COLUMN booking_channel TEXT NOT NULL DEFAULT 'app'","ALTER TABLE trips ADD COLUMN callback_phone TEXT",
 "CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_share_token ON trips(share_token)",
 "CREATE INDEX IF NOT EXISTS idx_trips_scheduled ON trips(status,scheduled_at)",
 "CREATE TABLE IF NOT EXISTS fare_offers(id TEXT PRIMARY KEY,trip_id TEXT NOT NULL REFERENCES trips(id) ON DELETE CASCADE,driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,amount INTEGER NOT NULL,eta_mins INTEGER,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','chosen','rejected','withdrawn')),created_at TEXT NOT NULL DEFAULT (datetime('now')),updated_at TEXT NOT NULL DEFAULT (datetime('now')),UNIQUE(trip_id,driver_id))",
 "CREATE INDEX IF NOT EXISTS idx_fare_offers_trip ON fare_offers(trip_id,status)",
 "CREATE TABLE IF NOT EXISTS saved_places(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,label TEXT NOT NULL,name TEXT NOT NULL,lat REAL NOT NULL,lng REAL NOT NULL,created_at TEXT NOT NULL DEFAULT (datetime('now')))",
 "CREATE TABLE IF NOT EXISTS trusted_contacts(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,name TEXT NOT NULL,phone TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT (datetime('now')))",
 "CREATE TABLE IF NOT EXISTS payout_requests(id TEXT PRIMARY KEY,driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,amount INTEGER NOT NULL,method TEXT NOT NULL DEFAULT 'bank_transfer',destination TEXT DEFAULT '',status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected','paid')),reviewed_by TEXT,reviewed_at TEXT,note TEXT DEFAULT '',created_at TEXT NOT NULL DEFAULT (datetime('now')))",
 "CREATE TABLE IF NOT EXISTS callback_requests(id TEXT PRIMARY KEY,trip_id TEXT REFERENCES trips(id) ON DELETE SET NULL,name TEXT NOT NULL,phone TEXT NOT NULL,pickup_name TEXT DEFAULT '',destination_name TEXT DEFAULT '',vehicle_type TEXT,channel TEXT NOT NULL DEFAULT 'callback',status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN('queued','called','booked','closed')),note TEXT DEFAULT '',created_at TEXT NOT NULL DEFAULT (datetime('now')),updated_at TEXT NOT NULL DEFAULT (datetime('now')))",
 "CREATE TABLE IF NOT EXISTS driver_safety_events(id TEXT PRIMARY KEY,driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,trip_id TEXT REFERENCES trips(id) ON DELETE SET NULL,speed_kmh REAL NOT NULL,lat REAL,lng REAL,note TEXT DEFAULT '',created_at TEXT NOT NULL DEFAULT (datetime('now')))",
];
async function ensureFeatures(db) {
  if (!featuresReady) featuresReady = (async () => {
    const exists = await one(db, "SELECT name FROM sqlite_master WHERE type='table' AND name='fare_offers'").catch(() => null);
    if (exists) return;
    for (const sql of FEATURE_DDL) { try { await run(db, sql); } catch {} }
  })();
  try { await featuresReady; } catch { featuresReady = null; }
}
const expiryState = (d) => !d ? 'not_recorded' : (new Date(d) < new Date() ? 'expired' : (new Date(d) - Date.now() < 30*864e5 ? 'expiring_soon' : 'valid'));

const mapDriver = d => d && ({ id: d.id, userId: d.user_id, fullName: d.full_name, phone: d.phone, photoUrl: d.photo_url || '', driverCode: d.driver_code, driverMode: d.driver_mode, vehicleType: d.vehicle_type, vehicleReg: d.vehicle_reg, vehicleColor: d.vehicle_color || '', vehicleModel: d.vehicle_model || '', status: d.status, availability: d.availability, rating: d.rating || 0, totalTrips: d.total_trips || 0, serviceZones: JSON.parse(d.service_zones || '[]'), currentLat: d.current_lat ?? 5.2875, currentLng: d.current_lng ?? 7.681, lastLocationUpdate: d.last_location_update || d.created_at, approvalDate: d.approval_date || '', approvedBy: d.approved_by || '', gender: d.gender || '', safetyScore: d.safety_score ?? null, safetySamples: d.safety_samples || 0, helmetConfirmedAt: d.helmet_confirmed_at || '', licenceExpiry: d.licence_expiry || '', insuranceExpiry: d.insurance_expiry || '', vehiclePapersExpiry: d.vehicle_papers_expiry || '', documentStates: { licence: expiryState(d.licence_expiry), insurance: expiryState(d.insurance_expiry), vehiclePapers: expiryState(d.vehicle_papers_expiry) } });
const mapTrip = (t, driver, viewer) => { if (!t) return t; const own = viewer && (isAdmin(viewer) || t.passenger_id === viewer.id);
  return ({ id: t.id, passengerId: t.passenger_id, passengerName: t.passenger_name, passengerPhone: t.passenger_phone, vehicleType: t.vehicle_type, pickupName: t.pickup_name, pickupLat: t.pickup_lat, pickupLng: t.pickup_lng, destinationName: t.destination_name, destinationLat: t.destination_lat, destinationLng: t.destination_lng, distanceKm: t.distance_km, durationMins: t.duration_mins, estimatedFare: t.estimated_fare, finalFare: t.final_fare, status: t.status, driverId: t.driver_id || undefined, assignedDriver: driver ? mapDriver(driver) : undefined, dispatchMethod: t.dispatch_method, manualAssignedByAdminId: t.manual_assigned_by || undefined, createdAt: t.created_at, acceptedAt: t.accepted_at || undefined, startedAt: t.started_at || undefined, completedAt: t.completed_at || undefined, cancelledAt: t.cancelled_at || undefined, cancelReason: t.cancel_reason || undefined, passengerRating: t.passenger_rating || undefined, passengerFeedback: t.passenger_feedback || undefined, paymentStatus: t.payment_status,
  tripType: t.trip_type || 'ride', fareMode: t.fare_mode || 'fixed', proposedFare: t.proposed_fare || undefined,
  ridePin: own ? (t.ride_pin || undefined) : undefined, pinAttempts: t.pin_attempts || 0, pinVerifiedAt: t.pin_verified_at || undefined,
  shareToken: own ? (t.share_token || undefined) : undefined, scheduledAt: t.scheduled_at || undefined,
  stops: parseJson(t.stops_json, []), femaleDriverPreferred: !!t.female_driver_preferred,
  luggage: !!t.luggage, extraPassengers: t.extra_passengers || 0, surcharge: t.surcharge || 0,
  recipientName: t.recipient_name || undefined, recipientPhone: own ? (t.recipient_phone || undefined) : undefined,
  parcelSize: t.parcel_size || undefined, parcelDescription: t.parcel_description || undefined,
  recipientPin: own ? (t.recipient_pin || undefined) : undefined, parcelPhoto: t.parcel_photo || undefined,
  deliveredAt: t.delivered_at || undefined, bookingChannel: t.booking_channel || 'app', callbackPhone: own ? (t.callback_phone || undefined) : undefined }); };
async function tripsWithDrivers(db, rows, viewer) { const out = []; for (const t of rows) out.push(mapTrip(t, t.driver_id ? await one(db, 'SELECT * FROM drivers WHERE id=?', t.driver_id) : null, viewer)); return out; }
const mapUser = u => u && ({ id: u.id, name: u.name, email: u.email || '', phone: u.phone || '', role: u.role, avatar: u.avatar || '', mustChangePassword: !!u.must_change_password, autoShareNight: !!u.auto_share_night });

async function bootstrap(env, user) {
  const db = env.DB;
  // Activate due scheduled rides on poll (dispatch queue).
  try { await run(db, "UPDATE trips SET status='searching',updated_at=? WHERE status='requested' AND scheduled_at IS NOT NULL AND scheduled_at<=?", now(), now()); } catch {}
  const [landmarks, fares, zones, drivers] = await Promise.all([
    all(db, 'SELECT * FROM landmarks ORDER BY name'), all(db, 'SELECT * FROM fare_rules'),
    all(db, 'SELECT * FROM service_zones ORDER BY name'),
    all(db, "SELECT * FROM drivers WHERE status='approved' ORDER BY availability='online' DESC, full_name")]);
  let trips = [], complaints = [], applications = [], auditLogs = [], wallet = [], users = [];
  let savedPlaces = [], trustedContacts = [], fareOffers = [], payoutRequests = [], callbackRequests = [], safetyEvents = [], recentDestinations = [];
  if (user) {
    if (isAdmin(user)) {
      trips = await all(db, 'SELECT * FROM trips ORDER BY created_at DESC LIMIT 300');
      complaints = await all(db, 'SELECT * FROM complaints ORDER BY created_at DESC LIMIT 200');
      applications = await all(db, 'SELECT * FROM driver_applications ORDER BY created_at DESC LIMIT 200');
      auditLogs = await all(db, 'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 300');
      users = await all(db, 'SELECT id,name,email,phone,role,avatar,suspended,created_at FROM users ORDER BY created_at DESC LIMIT 300');
      fareOffers = await all(db, 'SELECT o.*,d.full_name driver_name,d.rating driver_rating,d.vehicle_reg,d.vehicle_type driver_vehicle FROM fare_offers o JOIN drivers d ON d.id=o.driver_id ORDER BY o.created_at DESC LIMIT 200');
      payoutRequests = await all(db, 'SELECT p.*,d.full_name driver_name,d.driver_code FROM payout_requests p JOIN drivers d ON d.id=p.driver_id ORDER BY p.created_at DESC LIMIT 200');
      callbackRequests = await all(db, 'SELECT * FROM callback_requests ORDER BY created_at DESC LIMIT 200');
      safetyEvents = await all(db, 'SELECT * FROM driver_safety_events ORDER BY created_at DESC LIMIT 200');
    } else if (user.role === 'passenger') {
      trips = await all(db, 'SELECT * FROM trips WHERE passenger_id=? ORDER BY created_at DESC LIMIT 100', user.id);
      complaints = await all(db, 'SELECT * FROM complaints WHERE reporter_id=? ORDER BY created_at DESC', user.id);
      savedPlaces = await all(db, 'SELECT * FROM saved_places WHERE user_id=? ORDER BY label', user.id);
      trustedContacts = await all(db, 'SELECT * FROM trusted_contacts WHERE user_id=? ORDER BY name', user.id);
      fareOffers = await all(db, 'SELECT o.*,d.full_name driver_name,d.rating driver_rating,d.vehicle_reg,d.vehicle_type driver_vehicle,d.photo_url driver_photo FROM fare_offers o JOIN drivers d ON d.id=o.driver_id JOIN trips t ON t.id=o.trip_id WHERE t.passenger_id=? ORDER BY o.amount ASC', user.id);
      recentDestinations = await all(db, 'SELECT destination_name name,destination_lat lat,destination_lng lng,MAX(created_at) last_used,COUNT(*) times FROM trips WHERE passenger_id=? GROUP BY destination_name ORDER BY last_used DESC LIMIT 8', user.id);
    } else if (user.role === 'driver') {
      const drv = await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
      trips = drv ? await all(db, "SELECT * FROM trips WHERE driver_id=? OR (status IN('searching','manual_dispatch') AND vehicle_type=? AND (scheduled_at IS NULL OR scheduled_at<=?)) ORDER BY created_at DESC LIMIT 100", drv.id, drv.vehicle_type, now()) : [];
      if (drv) {
        wallet = await all(db, 'SELECT * FROM wallet_ledger WHERE driver_id=? ORDER BY created_at DESC LIMIT 100', drv.id);
        fareOffers = await all(db, 'SELECT o.*,d.full_name driver_name,d.rating driver_rating,d.vehicle_reg FROM fare_offers o JOIN drivers d ON d.id=o.driver_id WHERE o.driver_id=? ORDER BY o.created_at DESC', drv.id);
        payoutRequests = await all(db, 'SELECT * FROM payout_requests WHERE driver_id=? ORDER BY created_at DESC', drv.id);
        safetyEvents = await all(db, 'SELECT * FROM driver_safety_events WHERE driver_id=? ORDER BY created_at DESC LIMIT 50', drv.id);
      }
      savedPlaces = await all(db, 'SELECT * FROM saved_places WHERE user_id=? ORDER BY label', user.id);
      trustedContacts = await all(db, 'SELECT * FROM trusted_contacts WHERE user_id=? ORDER BY name', user.id);
      complaints = await all(db, 'SELECT * FROM complaints WHERE reporter_id=? ORDER BY created_at DESC', user.id);
    }
  }
  const allDrivers = isAdmin(user) ? await all(db, 'SELECT * FROM drivers ORDER BY created_at DESC') : drivers;
  const walletBalance = wallet.reduce((a, w) => a + w.amount, 0);
  return {
    user: user ? mapUser(user.row || user) : null,
    landmarks: landmarks.map(l => ({ id: l.id, name: l.name, area: l.area, lat: l.lat, lng: l.lng, type: l.type })),
    fareRules: fares.map(f => ({ vehicleType: f.vehicle_type, baseFare: f.base_fare, perKmRate: f.per_km_rate, minFare: f.min_fare, cancelFee: f.cancel_fee })),
    serviceZones: zones.map(z => ({ id: z.id, name: z.name, description: z.description, active: !!z.active, centerLat: z.center_lat, centerLng: z.center_lng, radiusKm: z.radius_km })),
    drivers: allDrivers.map(mapDriver), trips: await tripsWithDrivers(db, trips, user),
    complaints: complaints.map(c => ({ id: c.id, tripId: c.trip_id || undefined, reporterRole: c.reporter_role, reporterName: c.reporter_name, reporterPhone: c.reporter_phone, category: c.category, message: c.message, status: c.status, resolutionNotes: c.resolution_notes || undefined, createdAt: c.created_at })),
    driverApplications: applications.map(a => ({ id: a.id, fullName: a.full_name, email: a.email, phone: a.phone, nin: a.nin, vehicleType: a.vehicle_type, driverMode: a.driver_mode, vehicleReg: a.vehicle_reg, vehicleModel: a.vehicle_model, serviceZone: a.service_zone, documents: parseJson(a.documents, {}), livenessVerified: !!a.liveness_verified, status: a.status, rejectionReason: a.rejection_reason || undefined, createdAt: a.created_at, gender: a.gender || '', licenceExpiry: a.licence_expiry || '', insuranceExpiry: a.insurance_expiry || '', vehiclePapersExpiry: a.vehicle_papers_expiry || '' })),
    auditLogs: auditLogs.map(a => ({ id: a.id, adminName: a.actor_name, action: a.action, details: a.details, timestamp: a.created_at })),
    wallet: wallet.map(w => ({ id: w.id, driverId: w.driver_id, tripId: w.trip_id, kind: w.kind, amount: w.amount, note: w.note, createdAt: w.created_at })),
    walletBalance, users,
    savedPlaces: savedPlaces.map(x => ({ id: x.id, label: x.label, name: x.name, lat: x.lat, lng: x.lng })),
    trustedContacts: trustedContacts.map(x => ({ id: x.id, name: x.name, phone: x.phone })),
    recentDestinations,
    fareOffers: fareOffers.map(o => ({ id: o.id, tripId: o.trip_id, driverId: o.driver_id, driverName: o.driver_name, driverRating: o.driver_rating, vehicleReg: o.vehicle_reg, vehicleType: o.driver_vehicle, driverPhoto: o.driver_photo || '', amount: o.amount, etaMins: o.eta_mins, status: o.status, createdAt: o.created_at })),
    payoutRequests: payoutRequests.map(x => ({ id: x.id, driverId: x.driver_id, driverName: x.driver_name || '', driverCode: x.driver_code || '', amount: x.amount, method: x.method, destination: x.destination, status: x.status, reviewedBy: x.reviewed_by, note: x.note, createdAt: x.created_at })),
    callbackRequests: callbackRequests.map(x => ({ id: x.id, tripId: x.trip_id, name: x.name, phone: x.phone, pickupName: x.pickup_name, destinationName: x.destination_name, vehicleType: x.vehicle_type, channel: x.channel, status: x.status, note: x.note, createdAt: x.created_at })),
    safetyEvents: safetyEvents.map(x => ({ id: x.id, driverId: x.driver_id, tripId: x.trip_id, speedKmh: x.speed_kmh, note: x.note, createdAt: x.created_at })),
    whatsappBookingNumber: env.WHATSAPP_BOOKING_NUMBER || '',
  };
}
async function currentUser(env, req) {
  const s = await session(env, req); if (!s) return null;
  if (s.role === 'super_admin') { const r = await one(env.DB, 'SELECT * FROM super_admins WHERE id=?', s.id); return r ? { id: r.id, name: r.name, email: r.email, phone: '', role: 'super_admin', avatar: r.avatar, row: r } : null; }
  const r = await one(env.DB, 'SELECT * FROM users WHERE id=?', s.id);
  return r && !r.suspended ? { ...mapUser(r), row: r } : null;
}
const validImage = (s) => typeof s === 'string' && s.length < 90000 && /^data:image\/(jpeg|png|webp);base64,/.test(s);

export async function handleApi(req, env) {
  const url = new URL(req.url); const path = url.pathname.replace(/^\/api/, '') || '/';
  const db = env.DB; if (!db) return err('Database not configured yet. Please try again shortly.', 503);
  await ensureFeatures(db);
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const user = await currentUser(env, req);
  const need = (roles) => !user ? err('Please sign in first.', 401) : (roles && !roles.includes(user.role) && !(isAdmin(user) && roles.includes('admin')) ? err('You do not have access to this.', 403) : null);

  if (path === '/health') return json({ ok: true, service: 'ukada-api' });
  if (path === '/bootstrap') return json(await bootstrap(env, user));
  if (path === '/super/status') { const c = await one(db, 'SELECT COUNT(*) n FROM super_admins'); return json({ setupAvailable: !!env.SUPER_ADMIN_SETUP_TOKEN && c.n === 0, exists: c.n > 0 }); }
  if (path === '/super/setup' && req.method === 'POST') {
    if (!env.SUPER_ADMIN_SETUP_TOKEN || body.token !== env.SUPER_ADMIN_SETUP_TOKEN) return err('Setup token is not correct.', 403);
    const c = await one(db, 'SELECT COUNT(*) n FROM super_admins'); if (c.n > 0) return err('Super Admin already exists.', 409);
    const email = (body.email || 'fidetvonline@gmail.com').toLowerCase();
    if (email !== (env.SUPER_ADMIN_EMAIL || 'fidetvonline@gmail.com').toLowerCase()) return err('Super Admin email is not recognised.', 403);
    if (!body.name || !body.password || body.password.length < 10) return err('Name and a password of 10+ characters are required.');
    const id = uid(); await run(db, 'INSERT INTO super_admins(id,name,email,password_hash) VALUES(?,?,?,?)', id, body.name, email, await hashPassword(body.password));
    const u = { id, name: body.name, role: 'super_admin' }; await audit(db, u, 'super_admin.created', email);
    return json({ ok: true, user: { ...u, email } }, 200, { 'set-cookie': await cookieFor(env, u) });
  }
  if (path === '/auth/register' && req.method === 'POST') {
    const role = ['passenger', 'driver'].includes(body.role) ? body.role : 'passenger';
    const email = body.email?.trim().toLowerCase() || null; const phone = body.phone?.trim() || null;
    if (!body.name || (!email && !phone) || !body.password || body.password.length < 8) return err('Name, email or phone, and a password of 8+ characters are required.');
    if (email && await one(db, 'SELECT id FROM users WHERE email=?', email)) return err('An account with this email already exists.', 409);
    if (phone && await one(db, 'SELECT id FROM users WHERE phone=?', phone)) return err('An account with this phone already exists.', 409);
    const id = uid(); await run(db, 'INSERT INTO users(id,name,email,phone,password_hash,role) VALUES(?,?,?,?,?,?)', id, body.name.trim(), email, phone, await hashPassword(body.password), role);
    if (role === 'driver') await run(db, "INSERT INTO driver_applications(id,user_id,full_name,email,phone,vehicle_type,driver_mode,vehicle_reg,vehicle_model,service_zone,documents) VALUES(?,?,?,?,?,?,?,?,?,?,?)", uid(), id, body.name.trim(), email || '', phone || '', body.vehicleType || 'okada', body.driverMode || 'app', body.vehicleReg || '', body.vehicleModel || '', body.serviceZone || '', JSON.stringify(body.documents || {}));
    if (role === 'driver') await run(db, 'UPDATE driver_applications SET gender=?,licence_expiry=?,insurance_expiry=?,vehicle_papers_expiry=? WHERE user_id=?', body.gender || null, body.licenceExpiry || null, body.insuranceExpiry || null, body.vehiclePapersExpiry || null, id);
    const u = { id, name: body.name.trim(), email: email || '', phone: phone || '', role };
    await audit(db, u, 'auth.registered', role);
    return json({ ok: true, user: u, bootstrap: await bootstrap(env, { ...u, row: u }) }, 200, { 'set-cookie': await cookieFor(env, u) });
  }
  if (path === '/auth/login' && req.method === 'POST') {
    const ident = (body.identifier || body.email || body.phone || '').trim().toLowerCase();
    if (!ident || !body.password) return err('Enter your email or phone and password.');
    const sup = await one(db, 'SELECT * FROM super_admins WHERE lower(email)=?', ident);
    if (sup && await verifyPassword(body.password, sup.password_hash)) { const u = { id: sup.id, name: sup.name, email: sup.email, phone: '', role: 'super_admin', avatar: sup.avatar || '' }; return json({ ok: true, user: u, bootstrap: await bootstrap(env, { ...u, row: sup }) }, 200, { 'set-cookie': await cookieFor(env, u) }); }
    const r = await one(db, 'SELECT * FROM users WHERE lower(email)=? OR phone=?', ident, body.identifier || body.phone || '');
    if (!r || !(await verifyPassword(body.password, r.password_hash))) return err('Email/phone or password is not correct.', 401);
    if (r.suspended) return err('This account is suspended. Contact UKADA Control.', 403);
    const u = mapUser(r); await audit(db, u, 'auth.login', u.role);
    return json({ ok: true, user: u, bootstrap: await bootstrap(env, { ...u, row: r }) }, 200, { 'set-cookie': await cookieFor(env, u) });
  }
  if (path === '/auth/logout' && req.method === 'POST') return json({ ok: true }, 200, { 'set-cookie': clearCookie });
  if (path === '/auth/change-password' && req.method === 'POST') {
    const g = need(); if (g) return g;
    if (!body.newPassword || body.newPassword.length < 8) return err('New password must be 8+ characters.');
    const table = user.role === 'super_admin' ? 'super_admins' : 'users';
    const r = await one(db, `SELECT * FROM ${table} WHERE id=?`, user.id);
    if (!(await verifyPassword(body.currentPassword || '', r.password_hash))) return err('Current password is not correct.', 401);
    await run(db, `UPDATE ${table} SET password_hash=?${table === 'users' ? ',must_change_password=0' : ''} WHERE id=?`, await hashPassword(body.newPassword), user.id);
    await audit(db, user, 'auth.password_changed', user.role); return json({ ok: true });
  }
  if (path === '/profile-picture' && req.method === 'POST') {
    const g = need(); if (g) return g;
    if (body.image !== null && !validImage(body.image)) return err('Picture must be a small JPG, PNG or WebP image.');
    if (body.target === 'driver' && body.driverId) {
      const d = await one(db, 'SELECT * FROM drivers WHERE id=?', body.driverId);
      if (!d || !(isAdmin(user) || d.user_id === user.id)) return err('Driver not found.', 404);
      await run(db, 'UPDATE drivers SET photo_url=? WHERE id=?', body.image, body.driverId);
    } else {
      const table = user.role === 'super_admin' ? 'super_admins' : 'users';
      await run(db, `UPDATE ${table} SET avatar=? WHERE id=?`, body.image, user.id);
      if (user.role === 'driver') await run(db, 'UPDATE drivers SET photo_url=? WHERE user_id=?', body.image, user.id);
    }
    await audit(db, user, body.image ? 'profile_picture.updated' : 'profile_picture.removed', body.target || 'self');
    return json({ ok: true, bootstrap: await bootstrap(env, await currentUser(env, req)) });
  }


  // Public share-trip (read-only, token link)
  const shareMatch = path.match(/^\/share\/([^/]+)$/);
  if (shareMatch && req.method === 'GET') {
    const t = await one(db, 'SELECT * FROM trips WHERE share_token=?', decodeURIComponent(shareMatch[1]));
    if (!t) return err('This trip link is not valid.', 404);
    const d = t.driver_id ? await one(db, 'SELECT * FROM drivers WHERE id=?', t.driver_id) : null;
    const eta = d?.current_lat != null ? Math.max(1, Math.round(haversineKm(d.current_lat, d.current_lng, t.pickup_lat, t.pickup_lng) / 25 * 60)) : null;
    return json({ ok: true, trip: { status: t.status, tripType: t.trip_type || 'ride', vehicleType: t.vehicle_type, pickupName: t.pickup_name, destinationName: t.destination_name, scheduledAt: t.scheduled_at, etaMins: eta, driver: d ? { fullName: d.full_name, driverCode: d.driver_code, vehicleReg: d.vehicle_reg, vehicleModel: d.vehicle_model, vehicleColor: d.vehicle_color, rating: d.rating, currentLat: d.current_lat, currentLng: d.current_lng } : null } });
  }
  // Saved places / trusted contacts / auto-share
  if (path === '/saved-places' && req.method === 'POST') {
    const g = need(); if (g) return g;
    if (body.deleteId) { await run(db, 'DELETE FROM saved_places WHERE id=? AND user_id=?', body.deleteId, user.id); await audit(db, user, 'saved_place.deleted', body.deleteId); }
    else { if (!body.label || !body.name || body.lat == null || body.lng == null) return err('Label, place name and location are required.');
      await run(db, 'INSERT INTO saved_places(id,user_id,label,name,lat,lng) VALUES(?,?,?,?,?,?)', uid(), user.id, body.label.slice(0,40), body.name.slice(0,160), +body.lat, +body.lng);
      await audit(db, user, 'saved_place.created', `${body.label}: ${body.name}`); }
    return json({ ok: true, bootstrap: await bootstrap(env, user) });
  }
  if (path === '/trusted-contacts' && req.method === 'POST') {
    const g = need(); if (g) return g;
    if (body.deleteId) { await run(db, 'DELETE FROM trusted_contacts WHERE id=? AND user_id=?', body.deleteId, user.id); await audit(db, user, 'trusted_contact.deleted', body.deleteId); }
    else if (body.autoShareNight !== undefined) { await run(db, 'UPDATE users SET auto_share_night=? WHERE id=?', body.autoShareNight ? 1 : 0, user.id); await audit(db, user, 'trusted_contact.auto_share_night', String(!!body.autoShareNight)); }
    else { if (!body.name || !body.phone) return err('Contact name and phone are required.');
      const c = await one(db, 'SELECT COUNT(*) n FROM trusted_contacts WHERE user_id=?', user.id); if (c.n >= 5) return err('You can save up to 5 trusted contacts.');
      await run(db, 'INSERT INTO trusted_contacts(id,user_id,name,phone) VALUES(?,?,?,?)', uid(), user.id, body.name.slice(0,80), body.phone.slice(0,30));
      await audit(db, user, 'trusted_contact.created', body.name); }
    return json({ ok: true, bootstrap: await bootstrap(env, await currentUser(env, req)) });
  }
  // Callback / no-driver fallback queue (public request allowed)
  if (path === '/callback-requests' && req.method === 'POST') {
    if (!body.name || !body.phone) return err('Name and phone are required for a callback.');
    const id = uid();
    await run(db, 'INSERT INTO callback_requests(id,trip_id,name,phone,pickup_name,destination_name,vehicle_type,channel,note) VALUES(?,?,?,?,?,?,?,?,?)', id, body.tripId || null, body.name.slice(0,80), body.phone.slice(0,30), body.pickupName || '', body.destinationName || '', body.vehicleType || null, body.channel || 'callback', body.note || '');
    await audit(db, user || { name: body.name, role: 'passenger' }, 'callback.requested', `${body.pickupName || ''} to ${body.destinationName || ''}`);
    return json({ ok: true, id, bootstrap: user ? await bootstrap(env, user) : undefined });
  }
  const cbAction = path.match(/^\/admin\/callback-requests\/([^/]+)\/status$/);
  if (cbAction && req.method === 'POST') { const g = need(['admin']); if (g) return g;
    await run(db, 'UPDATE callback_requests SET status=?,note=?,updated_at=? WHERE id=?', body.status, body.note || '', now(), cbAction[1]);
    await audit(db, user, 'callback.status', `${cbAction[1]} ${body.status}`); return json({ ok: true, bootstrap: await bootstrap(env, user) }); }
  // Driver profile: gender (self-declared, optional) + document expiry
  if (path === '/driver/profile' && req.method === 'POST') {
    const g = need(['driver', 'admin']); if (g) return g;
    const drv = isAdmin(user) && body.driverId ? await one(db, 'SELECT * FROM drivers WHERE id=?', body.driverId) : await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
    if (!drv) return err('Driver profile not found.', 404);
    await run(db, 'UPDATE drivers SET gender=COALESCE(?,gender),licence_expiry=COALESCE(?,licence_expiry),insurance_expiry=COALESCE(?,insurance_expiry),vehicle_papers_expiry=COALESCE(?,vehicle_papers_expiry) WHERE id=?',
      body.gender || null, body.licenceExpiry || null, body.insuranceExpiry || null, body.vehiclePapersExpiry || null, drv.id);
    await audit(db, user, 'driver.profile_updated', drv.driver_code);
    return json({ ok: true, bootstrap: await bootstrap(env, user) });
  }
  // Payouts
  if (path === '/driver/payout-requests' && req.method === 'POST') {
    const g = need(['driver']); if (g) return g;
    const drv = await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id); if (!drv) return err('Driver profile not found.', 404);
    const amount = Math.round(+body.amount || 0); if (amount <= 0) return err('Enter a payout amount.');
    const bal = await one(db, 'SELECT COALESCE(SUM(amount),0) n FROM wallet_ledger WHERE driver_id=?', drv.id);
    const reserved = await one(db, "SELECT COALESCE(SUM(amount),0) n FROM payout_requests WHERE driver_id=? AND status='pending'", drv.id);
    if (amount > bal.n - reserved.n) return err(`Available balance is ₦${Math.max(0, bal.n - reserved.n).toLocaleString()}.`);
    const id = uid(); await run(db, 'INSERT INTO payout_requests(id,driver_id,amount,method,destination) VALUES(?,?,?,?,?)', id, drv.id, amount, body.method || 'bank_transfer', body.destination || '');
    await audit(db, user, 'payout.requested', `${drv.driver_code} ₦${amount}`);
    return json({ ok: true, id, bootstrap: await bootstrap(env, user) });
  }
  const payoutAction = path.match(/^\/admin\/payout-requests\/([^/]+)\/(approve|reject|paid)$/);
  if (payoutAction && req.method === 'POST') { const g = need(['admin']); if (g) return g;
    const pr = await one(db, 'SELECT * FROM payout_requests WHERE id=?', payoutAction[1]); if (!pr) return err('Payout request not found.', 404);
    if (pr.status !== 'pending' && !(pr.status === 'approved' && payoutAction[2] === 'paid')) return err('This payout was already reviewed.', 409);
    const next = payoutAction[2] === 'approve' ? 'approved' : payoutAction[2];
    await run(db, 'UPDATE payout_requests SET status=?,reviewed_by=?,reviewed_at=?,note=? WHERE id=?', next === 'reject' ? 'rejected' : next, user.name, now(), body.note || '', pr.id);
    if (next === 'approved' || next === 'paid') {
      const existing = await one(db, "SELECT id FROM wallet_ledger WHERE kind='payout' AND note=?", `payout:${pr.id}`);
      if (!existing) await run(db, "INSERT INTO wallet_ledger(id,driver_id,kind,amount,note) VALUES(?,?,'payout',?,?)", uid(), pr.driver_id, -pr.amount, `payout:${pr.id}`);
    }
    await audit(db, user, `payout.${payoutAction[2]}`, `${pr.id} ₦${pr.amount}`);
    return json({ ok: true, bootstrap: await bootstrap(env, user) }); }

  // Trips
  if (path === '/trips' && req.method === 'POST') {
    const g = need(['passenger', 'admin']); if (g) return g;
    const rule = await one(db, 'SELECT * FROM fare_rules WHERE vehicle_type=?', body.vehicleType);
    if (!rule || !body.pickupName || !body.destinationName) return err('Choose pickup, destination and vehicle.');
    const tripType = body.tripType === 'parcel' ? 'parcel' : 'ride';
    if (tripType === 'parcel' && (!body.recipientName || !body.recipientPhone)) return err('Recipient name and phone are required for parcel delivery.');
    const stops = Array.isArray(body.stops) ? body.stops.slice(0, 4).filter(x => x && x.name && x.lat != null && x.lng != null) : [];
    const points = [[+body.pickupLat, +body.pickupLng], ...stops.map(x => [+x.lat, +x.lng]), [+body.destinationLat, +body.destinationLng]];
    let km = 0; for (let i = 1; i < points.length; i++) km += haversineKm(points[i-1][0], points[i-1][1], points[i][0], points[i][1]);
    km = Math.max(0.3, km);
    const extraPassengers = body.vehicleType === 'keke' ? Math.min(2, Math.max(0, +body.extraPassengers || 0)) : 0;
    const parcelSurcharge = tripType === 'parcel' ? ({ small: 0, medium: 100, large: 200 }[body.parcelSize] || 0) : 0;
    const surcharge = (body.luggage ? 100 : 0) + extraPassengers * 100 + parcelSurcharge + stops.length * 50;
    const estimate = fareFor(rule, km) + surcharge;
    const fareMode = body.fareMode === 'propose' ? 'propose' : 'fixed';
    const minPropose = Math.max(rule.min_fare, Math.ceil(estimate * 0.7 / 50) * 50);
    const maxPropose = Math.floor(estimate * 1.5 / 50) * 50;
    let proposedFare = null, finalFare = estimate;
    if (fareMode === 'propose') {
      proposedFare = Math.round((+body.proposedFare || 0) / 50) * 50;
      if (proposedFare < minPropose || proposedFare > maxPropose) return err(`Propose between ₦${minPropose.toLocaleString()} and ₦${maxPropose.toLocaleString()} for this trip.`);
      finalFare = proposedFare;
    }
    const scheduledAt = body.scheduledAt && new Date(body.scheduledAt) > new Date() ? new Date(body.scheduledAt).toISOString() : null;
    // Admin phone/WhatsApp booking: find or create caller passenger record.
    let passengerId = user.id, passengerName = user.name, passengerPhone = user.phone || body.phone || '';
    const channel = isAdmin(user) ? (body.bookingChannel === 'whatsapp' ? 'whatsapp' : 'phone') : 'app';
    if (isAdmin(user)) {
      passengerName = body.passengerName || 'Phone caller'; passengerPhone = body.passengerPhone || body.phone || '';
      if (!passengerPhone) return err('Caller phone is required for phone/WhatsApp booking.');
      let caller = await one(db, 'SELECT * FROM users WHERE phone=?', passengerPhone);
      if (!caller) { const cid = uid(); await run(db, "INSERT INTO users(id,name,phone,password_hash,role,suspended) VALUES(?,?,?,'phone-booking-no-login','passenger',1)", cid, passengerName, passengerPhone); caller = { id: cid }; }
      passengerId = caller.id;
    }
    const id = uid(); const ridePin = pin4(); const recipientPin = tripType === 'parcel' ? pin4() : null; const token = shareTok();
    await run(db, `INSERT INTO trips(id,passenger_id,passenger_name,passenger_phone,vehicle_type,pickup_name,pickup_lat,pickup_lng,destination_name,destination_lat,destination_lng,distance_km,duration_mins,estimated_fare,final_fare,status,trip_type,fare_mode,proposed_fare,ride_pin,share_token,scheduled_at,stops_json,female_driver_preferred,luggage,extra_passengers,surcharge,recipient_name,recipient_phone,parcel_size,parcel_description,recipient_pin,booking_channel,callback_phone) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, passengerId, passengerName, passengerPhone, body.vehicleType, body.pickupName, +body.pickupLat, +body.pickupLng, body.destinationName, +body.destinationLat, +body.destinationLng, +km.toFixed(2), Math.max(3, Math.round(km * 4)), estimate, finalFare, scheduledAt ? 'requested' : 'searching', tripType, fareMode, proposedFare, ridePin, token, scheduledAt, JSON.stringify(stops), body.femaleDriverPreferred ? 1 : 0, body.luggage ? 1 : 0, extraPassengers, surcharge, body.recipientName || null, body.recipientPhone || null, body.parcelSize || null, body.parcelDescription || null, recipientPin, channel, body.callbackPhone || passengerPhone || null);
    const cands = await all(db, "SELECT * FROM drivers WHERE status='approved' AND availability='online' AND vehicle_type=? AND current_lat IS NOT NULL", body.vehicleType);
    const eligible = body.femaleDriverPreferred ? cands.filter(d => (d.gender || '').toLowerCase() === 'female') : cands;
    eligible.sort((a, b) => haversineKm(+body.pickupLat, +body.pickupLng, a.current_lat, a.current_lng) - haversineKm(+body.pickupLat, +body.pickupLng, b.current_lat, b.current_lng));
    let fallback = null, notice = '';
    if (!scheduledAt && !eligible.length) {
      notice = body.femaleDriverPreferred ? 'No female driver is online now. Your request is queued and Control can call you back.' : 'No driver is online now. Your request is queued and Control can call you back.';
      const cbId = uid();
      await run(db, 'INSERT INTO callback_requests(id,trip_id,name,phone,pickup_name,destination_name,vehicle_type,channel,note) VALUES(?,?,?,?,?,?,?,?,?)', cbId, id, passengerName, body.callbackPhone || passengerPhone, body.pickupName, body.destinationName, body.vehicleType, 'no_driver_fallback', notice);
      fallback = { callbackRequestId: cbId, notice };
    }
    await audit(db, user, tripType === 'parcel' ? 'parcel.requested' : 'trip.requested', `${body.pickupName} to ${body.destinationName}, ${body.vehicleType}, ${fareMode} fare ${finalFare} (estimate ${estimate}, surcharge ${surcharge}), stops ${stops.length}${scheduledAt ? ', scheduled ' + scheduledAt : ''}, channel ${channel}, nearest ${eligible[0]?.driver_code || 'none online'}`);
    const t = await one(db, 'SELECT * FROM trips WHERE id=?', id);
    return json({ ok: true, trip: mapTrip(t, null, isAdmin(user) ? user : { ...user, id: passengerId }), nearestDriver: eligible[0] ? mapDriver(eligible[0]) : null, fallback, notice, fareBounds: { minPropose, maxPropose, estimate, surcharge }, bootstrap: await bootstrap(env, user) });
  }
  // Fare bargaining offers
  const offerMatch = path.match(/^\/trips\/([^/]+)\/offers(?:\/([^/]+)\/choose)?$/);
  if (offerMatch && req.method === 'POST') {
    const [, tripId, offerId] = offerMatch;
    const t = await one(db, 'SELECT * FROM trips WHERE id=?', tripId); if (!t) return err('Trip not found.', 404);
    if (offerId) {
      const g = need(['passenger', 'admin']); if (g) return g;
      if (!isAdmin(user) && t.passenger_id !== user.id) return err('Trip not found.', 404);
      const offer = await one(db, "SELECT * FROM fare_offers WHERE id=? AND trip_id=? AND status='pending'", offerId, tripId);
      if (!offer) return err('This offer is no longer available.', 409);
      if (t.driver_id) return err('A driver is already assigned to this trip.', 409);
      await run(db, "UPDATE fare_offers SET status='rejected',updated_at=? WHERE trip_id=? AND id!=?", now(), tripId, offerId);
      await run(db, "UPDATE fare_offers SET status='chosen',updated_at=? WHERE id=?", now(), offerId);
      await run(db, "UPDATE trips SET driver_id=?,status='accepted',accepted_at=?,final_fare=?,updated_at=? WHERE id=?", offer.driver_id, now(), offer.amount, now(), tripId);
      await run(db, "UPDATE drivers SET availability='busy' WHERE id=?", offer.driver_id);
      await audit(db, user, 'fare_offer.chosen', `${tripId} ₦${offer.amount}`);
      return json({ ok: true, bootstrap: await bootstrap(env, user) });
    }
    const g = need(['driver']); if (g) return g;
    const drv = await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
    if (!drv || drv.status !== 'approved') return err('Your driver account is not approved yet.', 403);
    if (drv.vehicle_type !== t.vehicle_type) return err('This request is for a different vehicle type.', 403);
    if (t.female_driver_preferred && (drv.gender || '').toLowerCase() !== 'female') return err('Passenger requested a female driver for this trip.', 403);
    if (!['searching', 'manual_dispatch'].includes(t.status)) return err('This trip is no longer open for offers.', 409);
    const rule = await one(db, 'SELECT * FROM fare_rules WHERE vehicle_type=?', t.vehicle_type);
    const minOffer = Math.max(rule.min_fare, Math.ceil(t.estimated_fare * 0.7 / 50) * 50);
    const maxOffer = Math.floor(t.estimated_fare * 1.5 / 50) * 50;
    const amount = body.action === 'accept_proposed' ? t.proposed_fare : Math.round((+body.amount || 0) / 50) * 50;
    if (!amount || amount < minOffer || amount > maxOffer) return err(`Offer between ₦${minOffer.toLocaleString()} and ₦${maxOffer.toLocaleString()}.`);
    const eta = drv.current_lat != null ? Math.max(1, Math.round(haversineKm(drv.current_lat, drv.current_lng, t.pickup_lat, t.pickup_lng) / 25 * 60)) : null;
    const existing = await one(db, 'SELECT * FROM fare_offers WHERE trip_id=? AND driver_id=?', tripId, drv.id);
    if (existing) await run(db, "UPDATE fare_offers SET amount=?,eta_mins=?,status='pending',updated_at=? WHERE id=?", amount, eta, now(), existing.id);
    else await run(db, 'INSERT INTO fare_offers(id,trip_id,driver_id,amount,eta_mins) VALUES(?,?,?,?,?)', uid(), tripId, drv.id, amount, eta);
    await audit(db, user, body.action === 'accept_proposed' ? 'fare_offer.accepted_proposed' : 'fare_offer.counter', `${tripId} ${drv.driver_code} ₦${amount}`);
    return json({ ok: true, bootstrap: await bootstrap(env, user) });
  }
  const tripAction = path.match(/^\/trips\/([^/]+)\/(accept|decline|arrived|start|complete|cancel|rate|assign|pay|deliver)$/);
  if (tripAction && req.method === 'POST') {
    const [, id, action] = tripAction; const t = await one(db, 'SELECT * FROM trips WHERE id=?', id);
    if (!t) return err('Trip not found.', 404);
    const myDriver = user?.role === 'driver' ? await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id) : null;
    if (action === 'assign') {
      const g = need(['admin']); if (g) return g;
      const d = await one(db, "SELECT * FROM drivers WHERE id=? AND status='approved'", body.driverId);
      if (!d) return err('Choose an approved driver.');
      await run(db, "UPDATE trips SET driver_id=?,status='accepted',dispatch_method='manual',manual_assigned_by=?,accepted_at=?,final_fare=?,updated_at=? WHERE id=?", d.id, user.id, now(), body.agreedFare || t.final_fare, now(), id);
      await run(db, "UPDATE drivers SET availability='busy' WHERE id=?", d.id);
      await audit(db, user, 'trip.manual_dispatch', `${id} to ${d.driver_code}`);
    } else if (action === 'cancel') {
      const g = need(); if (g) return g;
      if (!(isAdmin(user) || t.passenger_id === user.id || (myDriver && t.driver_id === myDriver.id))) return err('You cannot cancel this trip.', 403);
      await run(db, "UPDATE trips SET status='cancelled',cancelled_at=?,cancel_reason=?,updated_at=? WHERE id=?", now(), body.reason || 'Cancelled', now(), id);
      if (t.driver_id) await run(db, "UPDATE drivers SET availability='online' WHERE id=? AND availability='busy'", t.driver_id);
      await audit(db, user, 'trip.cancelled', `${id}: ${body.reason || ''}`);
    } else if (action === 'rate') {
      const g = need(['passenger']); if (g) return g;
      if (t.passenger_id !== user.id) return err('Trip not found.', 404);
      await run(db, 'UPDATE trips SET passenger_rating=?,passenger_feedback=? WHERE id=?', Math.min(5, Math.max(1, +body.rating || 5)), body.feedback || '', id);
      if (t.driver_id) { const agg = await one(db, 'SELECT AVG(passenger_rating) a FROM trips WHERE driver_id=? AND passenger_rating IS NOT NULL', t.driver_id); await run(db, 'UPDATE drivers SET rating=? WHERE id=?', +(agg.a || 0).toFixed(2), t.driver_id); }
    } else if (action === 'pay') {
      const g = need(); if (g) return g;
      if (!(isAdmin(user) || t.passenger_id === user.id || (myDriver && t.driver_id === myDriver.id))) return err('Not your trip.', 403);
      await run(db, "UPDATE trips SET payment_status='paid_cash' WHERE id=?", id);
      await audit(db, user, 'trip.paid_cash', `${id} fare ${t.final_fare}`);
    } else {
      const g = need(['driver', 'admin']); if (g) return g;
      const drv = isAdmin(user) && body.driverId ? await one(db, 'SELECT * FROM drivers WHERE id=?', body.driverId) : myDriver;
      if (!drv) return err('Driver profile not found. Apply and wait for approval.', 403);
      if (action === 'accept') {
        if (t.driver_id && t.driver_id !== drv.id) return err('Another driver already accepted this trip.', 409);
        if (drv.status !== 'approved') return err('Your driver account is not approved yet.', 403);
        if (t.scheduled_at && new Date(t.scheduled_at) > new Date()) return err('This ride is scheduled for later and is not open yet.', 409);
        if (t.female_driver_preferred && (drv.gender || '').toLowerCase() !== 'female') return err('Passenger requested a female driver for this trip.', 403);
        if ((t.fare_mode || 'fixed') === 'propose' && !isAdmin(user)) return err('Passenger proposed a fare. Accept the proposed fare or counter from the offers panel, then passenger chooses.', 409);
        await run(db, "UPDATE trips SET driver_id=?,status='accepted',accepted_at=?,updated_at=? WHERE id=?", drv.id, now(), now(), id);
        await run(db, "UPDATE drivers SET availability='busy' WHERE id=?", drv.id);
      } else if (action === 'decline') {
        const declined = JSON.parse(t.declined_driver_ids || '[]'); if (!declined.includes(drv.id)) declined.push(drv.id);
        await run(db, 'UPDATE trips SET declined_driver_ids=? WHERE id=?', JSON.stringify(declined), id);
      } else {
        if (t.driver_id !== drv.id && !isAdmin(user)) return err('This trip is assigned to another driver.', 403);
        if (action === 'arrived') await run(db, "UPDATE trips SET status='arrived',arrived_at=?,updated_at=? WHERE id=?", now(), now(), id);
        if (action === 'start') {
          if (t.ride_pin && !t.pin_verified_at) {
            const override = isAdmin(user) && body.override === true;
            if (!override && String(body.pin || '') !== String(t.ride_pin)) {
              await run(db, 'UPDATE trips SET pin_attempts=COALESCE(pin_attempts,0)+1 WHERE id=?', id);
              await audit(db, user, 'trip.pin_failed', `${id} driver ${drv.driver_code}`);
              return err('Ride PIN is not correct. Ask the passenger for the 4-digit PIN shown in their app.', 403);
            }
            await run(db, 'UPDATE trips SET pin_verified_at=? WHERE id=?', now(), id);
            await audit(db, user, override ? 'trip.pin_admin_override' : 'trip.pin_verified', `${id} driver ${drv.driver_code}`);
          }
          await run(db, "UPDATE trips SET status='in_progress',started_at=?,updated_at=? WHERE id=?", now(), now(), id);
        }
        if (action === 'deliver') {
          if ((t.trip_type || 'ride') !== 'parcel') return err('This is not a parcel trip.');
          if (t.recipient_pin && String(body.recipientPin || '') !== String(t.recipient_pin) && !(isAdmin(user) && body.override === true)) {
            await audit(db, user, 'parcel.pin_failed', `${id} driver ${drv.driver_code}`);
            return err('Recipient PIN is not correct. Ask the recipient for the 4-digit handoff PIN.', 403);
          }
          if (body.photo !== undefined && body.photo !== null && !validImage(body.photo)) return err('Proof photo must be a small JPG, PNG or WebP image.');
          await run(db, "UPDATE trips SET parcel_photo=COALESCE(?,parcel_photo),delivered_at=? WHERE id=?", body.photo || null, now(), id);
          body.finalFare = t.final_fare;
          // fall through to completion below by treating as complete
          const fare = t.final_fare;
          await run(db, "UPDATE trips SET status='completed',completed_at=?,final_fare=?,payment_status='paid_cash',updated_at=? WHERE id=? AND status!='completed'", now(), fare, now(), id);
          const done = await one(db, 'SELECT * FROM trips WHERE id=?', id);
          if (done.status === 'completed' && !(await one(db, "SELECT id FROM wallet_ledger WHERE trip_id=? AND kind='trip_earning'", id))) {
            await run(db, "INSERT INTO wallet_ledger(id,driver_id,trip_id,kind,amount,note) VALUES(?,?,?,'trip_earning',?,?)", uid(), drv.id, id, fare, 'Parcel delivery cash collected');
            await run(db, "UPDATE drivers SET availability='online',total_trips=total_trips+1 WHERE id=?", drv.id);
          }
        }
        if (action === 'complete') {
          if ((t.trip_type || 'ride') === 'parcel') return err('Use parcel delivery with the recipient PIN to complete this delivery.');
          const fare = +body.finalFare || t.final_fare;
          await run(db, "UPDATE trips SET status='completed',completed_at=?,final_fare=?,payment_status='paid_cash',updated_at=? WHERE id=? AND status!='completed'", now(), fare, now(), id);
          const done = await one(db, 'SELECT * FROM trips WHERE id=?', id);
          if (done.status === 'completed' && !(await one(db, "SELECT id FROM wallet_ledger WHERE trip_id=? AND kind='trip_earning'", id))) {
            await run(db, "INSERT INTO wallet_ledger(id,driver_id,trip_id,kind,amount,note) VALUES(?,?,?,'trip_earning',?,?)", uid(), drv.id, id, fare, 'Cash collected from passenger');
            await run(db, 'UPDATE drivers SET availability=?,total_trips=total_trips+1 WHERE id=?', 'online', drv.id);
          }
        }
      }
      await audit(db, user, `trip.${action}`, `${id} driver ${drv.driver_code}`);
    }
    return json({ ok: true, bootstrap: await bootstrap(env, user) });
  }
  const msgMatch = path.match(/^\/trips\/([^/]+)\/(messages|call-signals)$/);
  if (msgMatch) {
    const g = need(); if (g) return g; const [, id, kind] = msgMatch;
    const t = await one(db, 'SELECT * FROM trips WHERE id=?', id); if (!t) return err('Trip not found.', 404);
    const drv = user.role === 'driver' ? await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id) : null;
    if (!(isAdmin(user) || t.passenger_id === user.id || (drv && t.driver_id === drv.id))) return err('Not your trip.', 403);
    if (req.method === 'POST') {
      if (kind === 'messages') { if (!body.body?.trim()) return err('Write a message first.'); await run(db, 'INSERT INTO messages(id,trip_id,sender_id,sender_role,body) VALUES(?,?,?,?,?)', uid(), id, user.id, user.role, body.body.trim().slice(0, 1000)); }
      else await run(db, 'INSERT INTO call_signals(id,trip_id,sender_id,sender_role,kind,payload) VALUES(?,?,?,?,?,?)', uid(), id, user.id, user.role, body.kind || 'offer', JSON.stringify(body.payload || {}));
      return json({ ok: true });
    }
    const rows = kind === 'messages' ? await all(db, 'SELECT * FROM messages WHERE trip_id=? ORDER BY created_at', id) : await all(db, 'SELECT * FROM call_signals WHERE trip_id=? ORDER BY created_at DESC LIMIT 20', id);
    return json({ ok: true, items: rows });
  }

  // Driver
  if (path === '/driver/availability' && req.method === 'POST') {
    const g = need(['driver', 'admin']); if (g) return g;
    const drv = isAdmin(user) && body.driverId ? await one(db, 'SELECT * FROM drivers WHERE id=?', body.driverId) : await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
    if (!drv) return err('Driver profile not found.', 404);
    const next = body.availability || (drv.availability === 'online' ? 'offline' : 'online');
    if (next === 'online' && drv.availability !== 'online') {
      const recentHelmet = drv.helmet_confirmed_at && (Date.now() - new Date(drv.helmet_confirmed_at)) < 12 * 3600e3;
      if (!body.helmetConfirmed && !recentHelmet && !isAdmin(user)) return err('Confirm the helmet checklist before going online: rider helmet, passenger helmet, straps checked.');
      if (body.helmetConfirmed) await run(db, 'UPDATE drivers SET helmet_confirmed_at=? WHERE id=?', now(), drv.id);
      await audit(db, user, 'driver.helmet_checklist', drv.driver_code);
    }
    await run(db, 'UPDATE drivers SET availability=?,current_lat=COALESCE(?,current_lat),current_lng=COALESCE(?,current_lng),last_location_update=? WHERE id=?', next, body.lat ?? null, body.lng ?? null, now(), drv.id);
    await audit(db, user, 'driver.availability', `${drv.driver_code} ${next}`);
    return json({ ok: true, bootstrap: await bootstrap(env, user) });
  }
  if (path === '/driver/location' && req.method === 'POST') {
    const g = need(['driver']); if (g) return g;
    const drv = await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
    let speed = body.speedKmh != null ? +body.speedKmh : null;
    if (speed == null && drv?.current_lat != null && drv.last_location_update) {
      const hours = (Date.now() - new Date(drv.last_location_update)) / 3600e3;
      if (hours > 0.0005 && hours < 1) speed = haversineKm(drv.current_lat, drv.current_lng, +body.lat, +body.lng) / hours;
    }
    await run(db, 'UPDATE drivers SET current_lat=?,current_lng=?,last_location_update=? WHERE user_id=?', +body.lat, +body.lng, now(), user.id);
    if (drv && speed != null && isFinite(speed) && speed >= 0 && speed < 200) {
      const sampleScore = speed <= 40 ? 100 : speed <= 50 ? 85 : speed <= 60 ? 70 : 40;
      const samples = (drv.safety_samples || 0) + 1;
      const score = drv.safety_score == null ? sampleScore : +(((drv.safety_score * (samples - 1)) + sampleScore) / samples).toFixed(1);
      await run(db, 'INSERT INTO driver_safety_events(id,driver_id,trip_id,speed_kmh,lat,lng,note) VALUES(?,?,?,?,?,?,?)', uid(), drv.id, body.tripId || null, +speed.toFixed(1), +body.lat, +body.lng, speed > 60 ? 'Possible high speed — review, not proof.' : 'GPS speed sample');
      await run(db, 'UPDATE drivers SET safety_score=?,safety_samples=? WHERE id=?', score, samples, drv.id);
      if (speed > 60) await audit(db, user, 'driver.safety_possible_high_speed', `${drv.driver_code} ${speed.toFixed(0)} km/h possible/review`);
    }
    return json({ ok: true });
  }
  if (path === '/driver-applications' && req.method === 'POST') {
    const id = uid();
    await run(db, 'INSERT INTO driver_applications(id,user_id,full_name,email,phone,nin,vehicle_type,driver_mode,vehicle_reg,vehicle_model,vehicle_color,service_zone,documents,liveness_verified,gender,licence_expiry,insurance_expiry,vehicle_papers_expiry) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      id, user?.id || null, body.fullName, body.email || '', body.phone, body.nin || '', body.vehicleType || 'okada', body.driverMode || 'app', body.vehicleReg || '', body.vehicleModel || '', body.vehicleColor || '', body.serviceZone || '', JSON.stringify(body.documents || {}), body.livenessVerified ? 1 : 0, body.gender || null, body.licenceExpiry || null, body.insuranceExpiry || null, body.vehiclePapersExpiry || null);
    await audit(db, user || { name: body.fullName, role: 'applicant' }, 'driver_application.submitted', body.fullName);
    return json({ ok: true, id, bootstrap: user ? await bootstrap(env, user) : undefined });
  }
  const appAction = path.match(/^\/driver-applications\/([^/]+)\/(approve|reject)$/);
  if (appAction && req.method === 'POST') {
    const g = need(['admin']); if (g) return g; const [, id, action] = appAction;
    const a = await one(db, 'SELECT * FROM driver_applications WHERE id=?', id); if (!a) return err('Application not found.', 404);
    if (action === 'reject') { await run(db, "UPDATE driver_applications SET status='rejected',rejection_reason=?,reviewed_by=?,reviewed_at=? WHERE id=?", body.reason || '', user.name, now(), id); }
    else {
      const count = await one(db, 'SELECT COUNT(*) n FROM drivers');
      const code = `UKD-${a.vehicle_type === 'keke' ? 'KK' : 'OK'}-${String(count.n + 1).padStart(3, '0')}`;
      const existing = a.user_id ? await one(db, 'SELECT * FROM drivers WHERE user_id=?', a.user_id) : null;
      if (!existing) await run(db, `INSERT INTO drivers(id,user_id,full_name,phone,driver_code,driver_mode,vehicle_type,vehicle_reg,vehicle_color,vehicle_model,status,availability,service_zones,approval_date,approved_by,gender,licence_expiry,insurance_expiry,vehicle_papers_expiry) VALUES(?,?,?,?,?,?,?,?,?,?,'approved','offline',?,?,?,?,?,?,?)`,
        uid(), a.user_id, a.full_name, a.phone, code, a.driver_mode || 'app', a.vehicle_type || 'okada', a.vehicle_reg || 'Pending plate', a.vehicle_color || '', a.vehicle_model || '', JSON.stringify(a.service_zone ? [a.service_zone] : []), now(), user.name, a.gender || null, a.licence_expiry || null, a.insurance_expiry || null, a.vehicle_papers_expiry || null);
      else await run(db, 'UPDATE drivers SET gender=COALESCE(?,gender),licence_expiry=COALESCE(?,licence_expiry),insurance_expiry=COALESCE(?,insurance_expiry),vehicle_papers_expiry=COALESCE(?,vehicle_papers_expiry) WHERE id=?', a.gender || null, a.licence_expiry || null, a.insurance_expiry || null, a.vehicle_papers_expiry || null, existing.id);
      await run(db, "UPDATE driver_applications SET status='approved',reviewed_by=?,reviewed_at=? WHERE id=?", user.name, now(), id);
    }
    await audit(db, user, `driver_application.${action}`, a.full_name);
    return json({ ok: true, bootstrap: await bootstrap(env, user) });
  }

  // Complaints / SOS
  if (path === '/complaints' && req.method === 'POST') {
    const g = need(); if (g) return g;
    await run(db, 'INSERT INTO complaints(id,trip_id,reporter_id,reporter_role,reporter_name,reporter_phone,category,message) VALUES(?,?,?,?,?,?,?,?)', uid(), body.tripId || null, user.id, user.role === 'driver' ? 'driver' : 'passenger', user.name, user.phone || body.phone || '', body.category || 'other', body.message);
    await audit(db, user, 'complaint.submitted', body.category || 'other');
    return json({ ok: true, bootstrap: await bootstrap(env, user) });
  }
  const compAction = path.match(/^\/complaints\/([^/]+)\/status$/);
  if (compAction && req.method === 'POST') { const g = need(['admin']); if (g) return g;
    await run(db, 'UPDATE complaints SET status=?,resolution_notes=? WHERE id=?', body.status, body.resolutionNotes || '', compAction[1]);
    await audit(db, user, 'complaint.status', `${compAction[1]} ${body.status}`); return json({ ok: true, bootstrap: await bootstrap(env, user) }); }

  // Admin
  if (path === '/admin/drivers' && req.method === 'POST') {
    const g = need(['admin']); if (g) return g;
    const count = await one(db, 'SELECT COUNT(*) n FROM drivers');
    const id = uid(); const code = body.driverCode || `UKD-${body.vehicleType === 'keke' ? 'KK' : 'OK'}-${String(count.n + 1).padStart(3, '0')}`;
    await run(db, `INSERT INTO drivers(id,full_name,phone,photo_url,driver_code,driver_mode,vehicle_type,vehicle_reg,vehicle_color,vehicle_model,status,availability,service_zones,current_lat,current_lng,approval_date,approved_by,gender,licence_expiry,insurance_expiry,vehicle_papers_expiry) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, body.fullName, body.phone, body.photoUrl || '', code, body.driverMode || 'phone_only', body.vehicleType, body.vehicleReg, body.vehicleColor || '', body.vehicleModel || '', body.status || 'approved', body.availability || 'offline', JSON.stringify(body.serviceZones || []), body.currentLat ?? null, body.currentLng ?? null, now(), user.name, body.gender || null, body.licenceExpiry || null, body.insuranceExpiry || null, body.vehiclePapersExpiry || null);
    await audit(db, user, 'driver.registered', `${body.fullName} ${code}`);
    return json({ ok: true, id, bootstrap: await bootstrap(env, user) });
  }
  const drvAction = path.match(/^\/admin\/drivers\/([^/]+)\/(status|delete)$/);
  if (drvAction && req.method === 'POST') { const g = need(['admin']); if (g) return g;
    if (drvAction[2] === 'delete') await run(db, 'DELETE FROM drivers WHERE id=?', drvAction[1]);
    else await run(db, 'UPDATE drivers SET status=?,availability=CASE WHEN ?!=\'approved\' THEN \'offline\' ELSE availability END WHERE id=?', body.status, body.status, drvAction[1]);
    await audit(db, user, `driver.${drvAction[2]}`, `${drvAction[1]} ${body.status || ''} ${body.reason || ''}`);
    return json({ ok: true, bootstrap: await bootstrap(env, user) }); }
  if (path === '/admin/fare-rules' && req.method === 'POST') { const g = need(['admin']); if (g) return g;
    await run(db, 'INSERT INTO fare_rules(vehicle_type,base_fare,per_km_rate,min_fare,cancel_fee,updated_at) VALUES(?,?,?,?,?,?) ON CONFLICT(vehicle_type) DO UPDATE SET base_fare=excluded.base_fare,per_km_rate=excluded.per_km_rate,min_fare=excluded.min_fare,cancel_fee=excluded.cancel_fee,updated_at=excluded.updated_at', body.vehicleType, +body.baseFare, +body.perKmRate, +body.minFare, +body.cancelFee, now());
    await audit(db, user, 'fare_rule.updated', `${body.vehicleType} base ${body.baseFare}`); return json({ ok: true, bootstrap: await bootstrap(env, user) }); }
  if (path === '/admin/zones/toggle' && req.method === 'POST') { const g = need(['admin']); if (g) return g;
    await run(db, 'UPDATE service_zones SET active=1-active WHERE id=?', body.id);
    await audit(db, user, 'zone.toggled', body.id); return json({ ok: true, bootstrap: await bootstrap(env, user) }); }
  if (path === '/admin/users' && req.method === 'POST') { const g = need(['admin']); if (g) return g;
    if (!['passenger', 'driver', 'admin'].includes(body.role)) return err('Choose a valid role.');
    const id = uid(); await run(db, 'INSERT INTO users(id,name,email,phone,password_hash,role,must_change_password) VALUES(?,?,?,?,?,?,1)', id, body.name, body.email?.toLowerCase() || null, body.phone || null, await hashPassword(body.password), body.role);
    await audit(db, user, 'user.created', `${body.name} ${body.role}`); return json({ ok: true, id, bootstrap: await bootstrap(env, user) }); }
  const userAction = path.match(/^\/admin\/users\/([^/]+)\/(reset-password|suspend|delete)$/);
  if (userAction && req.method === 'POST') { const g = need(['admin']); if (g) return g;
    if (userAction[2] === 'reset-password') { const temp = body.password || `Ukada-${Math.random().toString(36).slice(2, 6)}-${Math.random().toString(36).slice(2, 6)}`;
      await run(db, 'UPDATE users SET password_hash=?,must_change_password=1 WHERE id=?', await hashPassword(temp), userAction[1]);
      await audit(db, user, 'user.password_reset', userAction[1]); return json({ ok: true, temporaryPassword: temp, bootstrap: await bootstrap(env, user) }); }
    if (userAction[2] === 'suspend') await run(db, 'UPDATE users SET suspended=1-suspended WHERE id=?', userAction[1]);
    else await run(db, 'DELETE FROM users WHERE id=?', userAction[1]);
    await audit(db, user, `user.${userAction[2]}`, userAction[1]); return json({ ok: true, bootstrap: await bootstrap(env, user) }); }
  if (path === '/admin/insights') { const g = need(['admin']); if (g) return g;
    const [trips, drivers, usersC, complaints] = await Promise.all([
      one(db, "SELECT COUNT(*) total,SUM(status='completed') completed,SUM(status='cancelled') cancelled,SUM(CASE WHEN status='completed' THEN final_fare ELSE 0 END) gmv FROM trips"),
      one(db, "SELECT COUNT(*) total,SUM(status='approved') approved,SUM(availability='online') online FROM drivers"),
      one(db, "SELECT COUNT(*) total,SUM(role='passenger') passengers,SUM(role='driver') drivers FROM users"),
      one(db, "SELECT COUNT(*) total,SUM(status='open') open FROM complaints")]);
    const completion = trips.total ? Math.round(100 * (trips.completed || 0) / trips.total) : 0;
    const advice = [];
    if (!drivers.online) advice.push('No driver is online now. Possible action: contact approved drivers or review pending applications.');
    if (complaints.open) advice.push(`${complaints.open} complaint(s) await review. Possible action: resolve safety items first.`);
    if (trips.total && completion < 70) advice.push(`Completion is ${completion}%. Possible action: review cancellations and pickup landmarks.`);
    if (!advice.length) advice.push('Operations look steady on current records. Keep reviewing flagged trips and complaints.');
    const [offers, parcels, callbacks, payouts, safety, scheduled] = await Promise.all([
      one(db, "SELECT COUNT(*) total,SUM(status='pending') pending,SUM(status='chosen') chosen FROM fare_offers"),
      one(db, "SELECT COUNT(*) total,SUM(status='completed') completed FROM trips WHERE trip_type='parcel'"),
      one(db, "SELECT COUNT(*) total,SUM(status='queued') queued FROM callback_requests"),
      one(db, "SELECT COUNT(*) total,SUM(status='pending') pending FROM payout_requests"),
      one(db, "SELECT COUNT(*) samples,AVG(speed_kmh) avg_speed,SUM(speed_kmh>60) possible_high FROM driver_safety_events"),
      one(db, "SELECT COUNT(*) total FROM trips WHERE status='requested' AND scheduled_at IS NOT NULL")]);
    if (callbacks.queued) advice.push(`${callbacks.queued} callback request(s) queued. Possible action: call no-driver passengers first.`);
    if (payouts.pending) advice.push(`${payouts.pending} payout request(s) await review.`);
    if (safety.possible_high) advice.push(`${safety.possible_high} possible high-speed sample(s) to review — possible/review only, not proof.`);
    return json({ ok: true, insights: { trips, drivers, users: usersC, complaints, offers, parcels, callbacks, payouts, safety, scheduled, completionRate: completion, advice, modelGenerated: false } }); }
  if (path === '/admin/reset-demo' && req.method === 'POST') { const g = need(['super_admin']); if (g) return g; return err('Real data is never reset from the app. Use Super Admin account controls.', 403); }
  return err('Not found.', 404);
}
export default { fetch: (req, env) => handleApi(req, env) };
