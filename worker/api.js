// UKADA Phase 1 API, Cloudflare Pages Functions + D1 (free tier).
// Full free stack: dispatch, scheduled, stops, parcel, negotiation, support, ledger.
const enc = new TextEncoder();
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const err = (msg, status = 400) => json({ error: msg }, status);
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64ud = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const haversineKm = (a, b, c, d) => { const R = 6371, t = x => x * Math.PI / 180; const h = Math.sin(t(c - a) / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(t(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
export const fareFor = (rule, km) => Math.max(rule.minFare ?? rule.min_fare, Math.round(((rule.baseFare ?? rule.base_fare) + (rule.perKmRate ?? rule.per_km_rate) * km) / 50) * 50);
const all = async (db, sql, ...p) => (await db.prepare(sql).bind(...p).all()).results;
const one = async (db, sql, ...p) => await db.prepare(sql).bind(...p).first();
const run = async (db, sql, ...p) => await db.prepare(sql).bind(...p).run();
const isAdmin = u => u && ['admin', 'super_admin'].includes(u.role);
const pin4 = () => String(Math.floor(1000 + Math.random() * 9000));

async function hashPassword(pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return `pbkdf2$100000$${b64u(salt)}$${b64u(bits)}`;
}
async function verifyPassword(pw, stored) {
  try { const [, it, salt, hash] = stored.split('$');
    const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b64ud(salt), iterations: +it, hash: 'SHA-256' }, key, 256);
    return b64u(bits) === hash; } catch { return false; }
}
async function sign(env, payload) {
  const secret = env.SESSION_SECRET || 'ukada-dev-secret-change-in-production';
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const body = b64u(enc.encode(JSON.stringify(payload)));
  return `${body}.${b64u(await crypto.subtle.sign('HMAC', key, enc.encode(body)))}`;
}
async function session(env, req) {
  const token = (req.headers.get('cookie') || '').match(/ukada_session=([^;]+)/)?.[1]; if (!token) return null;
  const [body, sig] = token.split('.'); if (!body || !sig) return null;
  const secret = env.SESSION_SECRET || 'ukada-dev-secret-change-in-production';
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  if (!(await crypto.subtle.verify('HMAC', key, b64ud(sig), enc.encode(body)))) return null;
  const p = JSON.parse(new TextDecoder().decode(b64ud(body)));
  return p.exp < Date.now() ? null : p;
}
const cookieFor = async (env, u) => `ukada_session=${await sign(env, { id: u.id, role: u.role, name: u.name, exp: Date.now() + 12 * 3600e3 })}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200`;
const audit = async (db, actor, action, details) => { try { await run(db, 'INSERT INTO audit_logs(id,actor_id,actor_name,actor_role,action,details) VALUES(?,?,?,?,?,?)', uid(), actor?.id || null, actor?.name || 'System', actor?.role || 'system', action, details); } catch {} };

let ready = null;
async function ensure(db) {
  if (!ready) ready = (async () => {
    for (const sql of [
      "ALTER TABLE trips ADD COLUMN ride_pin TEXT", "ALTER TABLE trips ADD COLUMN share_token TEXT",
      "ALTER TABLE trips ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash'",
      "ALTER TABLE trips ADD COLUMN sos_at TEXT", "ALTER TABLE trips ADD COLUMN passenger_note TEXT",
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_share_token ON trips(share_token)",
      "ALTER TABLE trips ADD COLUMN trip_type TEXT NOT NULL DEFAULT 'ride'",
      "ALTER TABLE trips ADD COLUMN fare_mode TEXT NOT NULL DEFAULT 'fixed'",
      "ALTER TABLE trips ADD COLUMN proposed_fare INTEGER",
      "ALTER TABLE trips ADD COLUMN scheduled_at TEXT",
      "ALTER TABLE trips ADD COLUMN stops_json TEXT NOT NULL DEFAULT '[]'",
      "ALTER TABLE trips ADD COLUMN luggage INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE trips ADD COLUMN extra_passengers INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE trips ADD COLUMN surcharge INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE trips ADD COLUMN discount INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE trips ADD COLUMN promo_code TEXT",
      "ALTER TABLE trips ADD COLUMN recipient_name TEXT",
      "ALTER TABLE trips ADD COLUMN recipient_phone TEXT",
      "ALTER TABLE trips ADD COLUMN parcel_description TEXT",
      "ALTER TABLE trips ADD COLUMN recipient_pin TEXT",
      "ALTER TABLE trips ADD COLUMN rider_name TEXT",
      "ALTER TABLE trips ADD COLUMN rider_phone TEXT",
      "ALTER TABLE trips ADD COLUMN offered_driver_id TEXT",
      "ALTER TABLE trips ADD COLUMN offer_expires_at TEXT",
      "ALTER TABLE trips ADD COLUMN driver_rating INTEGER",
      "ALTER TABLE drivers ADD COLUMN destination_lat REAL",
      "ALTER TABLE drivers ADD COLUMN destination_lng REAL",
      "ALTER TABLE drivers ADD COLUMN max_radius_km REAL NOT NULL DEFAULT 8",
      "ALTER TABLE drivers ADD COLUMN min_fare INTEGER NOT NULL DEFAULT 0",
      "ALTER TABLE drivers ADD COLUMN licence_expiry TEXT",
      "ALTER TABLE drivers ADD COLUMN vehicle_papers_expiry TEXT",
      "CREATE TABLE IF NOT EXISTS saved_places(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,label TEXT NOT NULL,name TEXT NOT NULL,lat REAL NOT NULL,lng REAL NOT NULL,created_at TEXT NOT NULL DEFAULT (datetime('now')))",
      "CREATE TABLE IF NOT EXISTS trusted_contacts(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,name TEXT NOT NULL,phone TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT (datetime('now')))",
      "CREATE TABLE IF NOT EXISTS fare_offers(id TEXT PRIMARY KEY,trip_id TEXT NOT NULL,driver_id TEXT NOT NULL,amount INTEGER NOT NULL,eta_mins INTEGER,status TEXT NOT NULL DEFAULT 'pending',created_at TEXT NOT NULL DEFAULT (datetime('now')),updated_at TEXT NOT NULL DEFAULT (datetime('now')),UNIQUE(trip_id,driver_id))",
      "CREATE TABLE IF NOT EXISTS promo_codes(code TEXT PRIMARY KEY,amount INTEGER NOT NULL,max_uses INTEGER NOT NULL DEFAULT 100,used INTEGER NOT NULL DEFAULT 0,expires_at TEXT,active INTEGER NOT NULL DEFAULT 1)",
      "CREATE TABLE IF NOT EXISTS notifications(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,read_at TEXT,created_at TEXT NOT NULL DEFAULT (datetime('now')))",
      "CREATE TABLE IF NOT EXISTS blocked_drivers(passenger_id TEXT NOT NULL,driver_id TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT (datetime('now')),PRIMARY KEY(passenger_id,driver_id))",
      "CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)",
      "INSERT OR IGNORE INTO settings(key,value) VALUES('announcement',''),('commission_rate','0')",
    ]) { try { await run(db, sql); } catch {} }
    // Launch safety: public seeded test accounts are disabled. Real drivers
    // register and Control approves them, so online counts are never fake.
    await run(db, "UPDATE users SET suspended=1 WHERE email IN('test.driver@ukada.fidetv.online','test.passenger@ukada.fidetv.online')").catch(() => {});
    await run(db, "UPDATE drivers SET status='suspended',availability='offline' WHERE driver_code='UKADA-TEST-01'").catch(() => {});
  })();
  try { await ready; } catch { ready = null; }
}

const notify = async (db, userId, title, body) => { if (userId) try { await run(db, 'INSERT INTO notifications(id,user_id,title,body) VALUES(?,?,?,?)', uid(), userId, title, body); } catch {} };
const mapDriver = (d, showPhone = false) => d && ({ id: d.id, userId: showPhone ? d.user_id : '', fullName: d.full_name, phone: showPhone ? d.phone : '', photoUrl: d.photo_url || '', driverCode: d.driver_code, vehicleType: d.vehicle_type, vehicleReg: d.vehicle_reg, vehicleColor: d.vehicle_color || '', vehicleModel: d.vehicle_model || '', status: d.status, availability: d.availability, rating: d.rating || 0, totalTrips: d.total_trips || 0, currentLat: d.current_lat ?? 5.2891, currentLng: d.current_lng ?? 7.6834, lastLocationUpdate: d.last_location_update || null, destinationLat: d.destination_lat, destinationLng: d.destination_lng, maxRadiusKm: d.max_radius_km || 8, minFare: d.min_fare || 0, licenceExpiry: d.licence_expiry || '', vehiclePapersExpiry: d.vehicle_papers_expiry || '' });
const mapTrip = (t, driver, viewer) => {
  if (!t) return t;
  const own = viewer && (isAdmin(viewer) || t.passenger_id === viewer.id);
  const drv = driver && viewer && driver.user_id === viewer.id;
  return { id: t.id, passengerId: t.passenger_id, passengerName: own || drv || (viewer?.role === 'driver' && t.status === 'searching') ? t.passenger_name : 'UKADA passenger', passengerPhone: own || drv ? t.passenger_phone : '', vehicleType: t.vehicle_type,
    pickupName: t.pickup_name, pickupLat: t.pickup_lat, pickupLng: t.pickup_lng, destinationName: t.destination_name, destinationLat: t.destination_lat, destinationLng: t.destination_lng,
    distanceKm: t.distance_km, durationMins: t.duration_mins, fare: t.final_fare || t.estimated_fare, status: t.status, driverId: t.driver_id || null,
    driver: driver ? mapDriver(driver, own || drv) : null, ridePin: own ? (t.ride_pin || '') : '', shareToken: own ? (t.share_token || '') : '',
    paymentMethod: t.payment_method || 'cash', paymentStatus: t.payment_status, passengerRating: t.passenger_rating || null,
    cancelReason: t.cancel_reason || '', note: own || drv ? (t.passenger_note || '') : '', sosAt: t.sos_at || null, createdAt: t.created_at, completedAt: t.completed_at || null,
    declinedDriverIds: (() => { try { return JSON.parse(t.declined_driver_ids || '[]'); } catch { return []; } })(),
    tripType: t.trip_type || 'ride', fareMode: t.fare_mode || 'fixed', proposedFare: t.proposed_fare || null,
    scheduledAt: t.scheduled_at || null, stops: (() => { try { return JSON.parse(t.stops_json || '[]'); } catch { return []; } })(),
    luggage: !!t.luggage, extraPassengers: t.extra_passengers || 0, surcharge: t.surcharge || 0, discount: t.discount || 0,
    recipientName: own || drv ? (t.recipient_name || '') : '', recipientPhone: own || drv ? (t.recipient_phone || '') : '',
    parcelDescription: own || drv ? (t.parcel_description || '') : '', recipientPin: own ? (t.recipient_pin || '') : '',
    riderName: own || drv ? (t.rider_name || '') : '', riderPhone: own || drv ? (t.rider_phone || '') : '',
    offeredDriverId: t.offered_driver_id || null, offerExpiresAt: t.offer_expires_at || null, driverRating: t.driver_rating || null,
    arrivedAt: t.arrived_at || null, startedAt: t.started_at || null };
};
async function withDrivers(db, rows, viewer) {
  const out = [];
  for (const t of rows) out.push(mapTrip(t, t.driver_id ? await one(db, 'SELECT * FROM drivers WHERE id=?', t.driver_id) : null, viewer));
  return out;
}
const mapUser = u => u && ({ id: u.id, name: u.name, email: u.email || '', phone: u.phone || '', role: u.role });

async function currentUser(env, req) {
  const s = await session(env, req); if (!s) return null;
  if (s.role === 'super_admin') { const r = await one(env.DB, 'SELECT * FROM super_admins WHERE id=?', s.id); return r ? { id: r.id, name: r.name, email: r.email, phone: '', role: 'super_admin' } : null; }
  const r = await one(env.DB, 'SELECT * FROM users WHERE id=?', s.id);
  return r && !r.suspended ? mapUser(r) : null;
}

async function bootstrap(db, user) {
  await run(db, "UPDATE trips SET status='searching',created_at=datetime('now'),updated_at=? WHERE status='requested' AND scheduled_at <= datetime('now')", now()).catch(() => {});
  await run(db, "UPDATE trips SET status='no_driver_found',updated_at=? WHERE status='searching' AND created_at < datetime('now','-90 seconds')", now()).catch(() => {});
  const [landmarks, fares, zones, online] = await Promise.all([
    all(db, 'SELECT * FROM landmarks ORDER BY name'), all(db, 'SELECT * FROM fare_rules'),
    all(db, 'SELECT * FROM service_zones WHERE active=1 ORDER BY name'),
    all(db, "SELECT * FROM drivers WHERE status='approved' AND availability='online' AND last_location_update > datetime('now','-15 minutes')")]);
  let trips = [], drivers = online, myDriver = null, earnings = 0, alerts = [], savedPlaces = [], trustedContacts = [], notifications = [], tickets = [], offers = [], analytics = null, promos = [];
  if (user && isAdmin(user)) {
    trips = await all(db, 'SELECT * FROM trips ORDER BY created_at DESC LIMIT 100');
    drivers = await all(db, 'SELECT * FROM drivers ORDER BY created_at DESC LIMIT 100');
    alerts = (await all(db, "SELECT * FROM complaints WHERE status='open' ORDER BY created_at DESC LIMIT 20")).map(a => ({ id: a.id, tripId: a.trip_id, category: a.category, message: a.message, reporterName: a.reporter_name, reporterPhone: a.reporter_phone, createdAt: a.created_at }));
    promos = await all(db, 'SELECT * FROM promo_codes ORDER BY code');
    const a = await one(db, `SELECT COUNT(*) total, SUM(status='completed') completed, SUM(status='cancelled') cancelled,
      SUM(status='no_driver_found') noDriver, COALESCE(SUM(CASE WHEN status='completed' THEN final_fare ELSE 0 END),0) revenue
      FROM trips WHERE created_at > datetime('now','-7 days')`);
    analytics = { last7Days: a };
  } else if (user?.role === 'passenger') {
    trips = await all(db, 'SELECT * FROM trips WHERE passenger_id=? ORDER BY created_at DESC LIMIT 30', user.id);
  } else if (user?.role === 'driver') {
    myDriver = await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
    if (myDriver) {
      trips = await all(db, `SELECT * FROM trips WHERE driver_id=? OR (status='searching' AND vehicle_type=?)
        ORDER BY created_at DESC LIMIT 30`, myDriver.id, myDriver.vehicle_type);
      const blocked = new Set((await all(db, 'SELECT passenger_id FROM blocked_drivers WHERE driver_id=?', myDriver.id).catch(() => [])).map(r => r.passenger_id));
      trips = trips.filter(t => t.driver_id === myDriver.id || (
        t.status === 'searching' && !blocked.has(t.passenger_id) &&
        !(() => { try { return JSON.parse(t.declined_driver_ids || '[]').includes(myDriver.id); } catch { return false; } })() &&
        (!t.offered_driver_id || t.offered_driver_id === myDriver.id || (t.offer_expires_at && new Date(t.offer_expires_at) < new Date())) &&
        haversineKm(myDriver.current_lat || 5.2891, myDriver.current_lng || 7.6834, t.pickup_lat, t.pickup_lng) <= (myDriver.max_radius_km || 8) &&
        (t.final_fare || 0) >= (myDriver.min_fare || 0)));
      const e = await one(db, "SELECT COALESCE(SUM(amount),0) total FROM wallet_ledger WHERE driver_id=? AND kind IN('fare','commission')", myDriver.id);
      earnings = e?.total || 0;
    }
  }
  if (user && !isAdmin(user)) {
    savedPlaces = await all(db, 'SELECT * FROM saved_places WHERE user_id=? ORDER BY created_at DESC', user.id).catch(() => []);
    trustedContacts = await all(db, 'SELECT * FROM trusted_contacts WHERE user_id=? ORDER BY created_at DESC', user.id).catch(() => []);
    notifications = await all(db, 'SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 20', user.id).catch(() => []);
    tickets = await all(db, 'SELECT * FROM complaints WHERE reporter_id=? ORDER BY created_at DESC LIMIT 20', user.id).catch(() => []);
  }
  if (trips.length) {
    const ids = trips.map(t => t.id);
    offers = await all(db, `SELECT o.*,d.full_name,d.vehicle_reg,d.rating FROM fare_offers o JOIN drivers d ON d.id=o.driver_id WHERE o.trip_id IN (${ids.map(() => '?').join(',')}) ORDER BY o.amount`, ...ids).catch(() => []);
  }
  const settingsRows = await all(db, 'SELECT * FROM settings').catch(() => []);
  const settings = Object.fromEntries(settingsRows.map(r => [r.key, r.value]));
  return { user, settings, savedPlaces, trustedContacts, notifications, tickets, offers, analytics, promos, landmarks: landmarks.map(l => ({ id: l.id, name: l.name, area: l.area, lat: l.lat, lng: l.lng, type: l.type })),
    fareRules: fares.map(f => ({ vehicleType: f.vehicle_type, baseFare: f.base_fare, perKmRate: f.per_km_rate, minFare: f.min_fare, cancelFee: f.cancel_fee })),
    zones: zones.map(z => ({ id: z.id, name: z.name, centerLat: z.center_lat, centerLng: z.center_lng, radiusKm: z.radius_km })),
    onlineDrivers: online.map(d => mapDriver(d, isAdmin(user))), drivers: drivers.map(d => mapDriver(d, isAdmin(user))), myDriver: mapDriver(myDriver, true), alerts,
    trips: await withDrivers(db, trips, user), earnings };
}

export async function handleApi(req, env) {
  const url = new URL(req.url); const path = url.pathname.replace(/^\/api/, '') || '/';
  const db = env.DB; if (!db) return err('UKADA is starting up. Please try again shortly.', 503);
  await ensure(db);
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const user = await currentUser(env, req);
  const need = roles => !user ? err('Please sign in first.', 401)
    : (roles && !roles.includes(user.role) && !(isAdmin(user) && roles.includes('admin')) ? err('You do not have access to this.', 403) : null);

  if (path === '/health') {
    const online = await one(db, "SELECT COUNT(*) n FROM drivers WHERE status='approved' AND availability='online' AND last_location_update > datetime('now','-15 minutes')");
    return json({ ok: true, service: 'ukada-api', phase: 1, onlineDrivers: online?.n || 0 });
  }
  if (path === '/bootstrap') return json(await bootstrap(db, user));
  if (path.startsWith('/share/')) {
    const t = await one(db, 'SELECT * FROM trips WHERE share_token=?', decodeURIComponent(path.slice(7)));
    if (!t) return err('Trip link not found.', 404);
    const d = t.driver_id ? await one(db, 'SELECT * FROM drivers WHERE id=?', t.driver_id) : null;
    return json({ trip: mapTrip(t, d, null) });
  }
  if (path === '/auth/logout') return json({ ok: true }, 200, { 'set-cookie': 'ukada_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0' });
  if (path === '/auth/register' && req.method === 'POST') {
    const role = body.role === 'driver' ? 'driver' : 'passenger';
    const email = body.email?.trim().toLowerCase() || null, phone = body.phone?.trim() || null;
    if (!body.name?.trim() || (!email && !phone) || !body.password || body.password.length < 8)
      return err('Name, email or phone, and a password of 8+ characters are required.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err('Enter a correct email address.');
    if (phone && !/^(\+?234|0)[789][01]\d{8}$/.test(phone.replace(/[\s-]/g, ''))) return err('Enter a correct Nigerian phone number.');
    if (role === 'driver' && (!phone || !body.vehicleReg?.trim())) return err('Driver phone and plate number are required.');
    if (email && await one(db, 'SELECT id FROM users WHERE email=?', email)) return err('An account with this email already exists. Sign in instead.', 409);
    if (phone && await one(db, 'SELECT id FROM users WHERE phone=?', phone)) return err('An account with this phone already exists. Sign in instead.', 409);
    const id = uid();
    await run(db, 'INSERT INTO users(id,name,email,phone,password_hash,role) VALUES(?,?,?,?,?,?)', id, body.name.trim(), email, phone, await hashPassword(body.password), role);
    if (role === 'driver') {
      const code = 'UKADA-' + Math.random().toString(36).slice(2, 7).toUpperCase();
      await run(db, `INSERT INTO drivers(id,user_id,full_name,phone,driver_code,vehicle_type,vehicle_reg,vehicle_color,vehicle_model,status,availability)
        VALUES(?,?,?,?,?,?,?,?,?,'pending','offline')`, uid(), id, body.name.trim(), phone || '', code,
        body.vehicleType === 'keke' ? 'keke' : 'okada', body.vehicleReg.trim(), body.vehicleColor || '', body.vehicleModel || '');
    }
    const u = { id, name: body.name.trim(), email: email || '', phone: phone || '', role };
    await audit(db, u, 'auth.registered', role);
    return json({ ok: true, user: u, bootstrap: await bootstrap(db, u) }, 200, { 'set-cookie': await cookieFor(env, u) });
  }
  if (path === '/auth/login' && req.method === 'POST') {
    const ident = (body.identifier || '').trim();
    if (!ident || !body.password) return err('Enter your email or phone and password.');
    const sup = await one(db, 'SELECT * FROM super_admins WHERE lower(email)=?', ident.toLowerCase());
    if (sup && await verifyPassword(body.password, sup.password_hash)) {
      const u = { id: sup.id, name: sup.name, email: sup.email, phone: '', role: 'super_admin' };
      return json({ ok: true, user: u, bootstrap: await bootstrap(db, u) }, 200, { 'set-cookie': await cookieFor(env, u) });
    }
    const r = await one(db, 'SELECT * FROM users WHERE lower(email)=? OR phone=?', ident.toLowerCase(), ident);
    if (!r || !(await verifyPassword(body.password, r.password_hash))) return err('Email/phone or password is not correct.', 401);
    if (r.suspended) return err('This account is suspended. Contact UKADA Control.', 403);
    const u = mapUser(r); await audit(db, u, 'auth.login', u.role);
    return json({ ok: true, user: u, bootstrap: await bootstrap(db, u) }, 200, { 'set-cookie': await cookieFor(env, u) });
  }

  if (path === '/trips' && req.method === 'POST') {
    const blocked = need(['passenger']); if (blocked) return blocked;
    const { pickup, destination } = body;
    const vehicleType = body.vehicleType === 'keke' ? 'keke' : 'okada';
    const stops = Array.isArray(body.stops) ? body.stops.slice(0, 2) : [];
    const points = [pickup, ...stops, destination];
    if (!pickup?.name || !destination?.name || !points.every(x => x?.name && Number.isFinite(x.lat) && Number.isFinite(x.lng)))
      return err('Choose a pickup and destination.');
    if (pickup.name === destination.name && pickup.lat === destination.lat && pickup.lng === destination.lng) return err('Pickup and destination cannot be the same place.');
    const inArea = x => x.lat >= 4.9 && x.lat <= 5.6 && x.lng >= 7.3 && x.lng <= 8.1;
    if (!points.every(inArea)) return err('UKADA currently covers Ukana, Essien Udim and Ikot Ekpene only.');
    const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : null;
    if (scheduledAt && (isNaN(scheduledAt) || scheduledAt < new Date(Date.now() + 10 * 60000) || scheduledAt > new Date(Date.now() + 30 * 86400000)))
      return err('Schedule between 10 minutes and 30 days ahead.');
    const active = await one(db, "SELECT id FROM trips WHERE passenger_id=? AND status IN('searching','accepted','arrived','in_progress')", user.id);
    if (active && !scheduledAt) return err('You already have an active trip. Finish or cancel it first.', 409);
    const tripType = body.tripType === 'parcel' ? 'parcel' : 'ride';
    if (tripType === 'parcel' && (!body.recipientName?.trim() || !body.recipientPhone?.trim()))
      return err('Recipient name and phone are required for parcel delivery.');
    const rule = await one(db, 'SELECT * FROM fare_rules WHERE vehicle_type=?', vehicleType);
    if (!rule) return err('Fare is not available right now. Please try again shortly.', 503);
    let km = 0; for (let i = 1; i < points.length; i++) km += haversineKm(points[i-1].lat, points[i-1].lng, points[i].lat, points[i].lng);
    km = Math.max(0.3, km * 1.25);
    const extraPassengers = vehicleType === 'keke' ? Math.min(2, Math.max(0, parseInt(body.extraPassengers) || 0)) : 0;
    const surcharge = (body.luggage ? 100 : 0) + extraPassengers * 100 + stops.length * 50 + (tripType === 'parcel' ? 100 : 0);
    let discount = 0, promoCode = null;
    if (body.promoCode?.trim()) {
      promoCode = body.promoCode.trim().toUpperCase();
      const promo = await one(db, "SELECT * FROM promo_codes WHERE code=? AND active=1 AND used<max_uses AND (expires_at IS NULL OR expires_at>datetime('now'))", promoCode);
      if (!promo) return err('Promo code is not valid or has finished.');
      discount = Math.min(promo.amount, fareFor(rule, km) + surcharge - rule.min_fare);
      if (discount < 0) discount = 0;
      await run(db, 'UPDATE promo_codes SET used=used+1 WHERE code=?', promoCode);
    }
    const fareMode = body.fareMode === 'negotiate' ? 'negotiate' : 'fixed';
    const baseFare = Math.max(rule.min_fare, fareFor(rule, km) + surcharge - discount);
    const proposedFare = fareMode === 'negotiate' ? Math.round((parseInt(body.proposedFare) || baseFare) / 50) * 50 : null;
    if (proposedFare && (proposedFare < rule.min_fare || proposedFare > baseFare * 2)) return err('Proposed fare is outside the allowed range.');
    const fare = proposedFare || baseFare;
    const status = scheduledAt ? 'requested' : 'searching';
    // Sequential dispatch: nearest eligible online driver gets first 30 seconds.
    let offered = null;
    if (!scheduledAt) {
      const blockedIds = new Set((await all(db, 'SELECT driver_id FROM blocked_drivers WHERE passenger_id=?', user.id).catch(() => [])).map(x => x.driver_id));
      const candidates = (await all(db, "SELECT * FROM drivers WHERE status='approved' AND availability='online' AND vehicle_type=? AND last_location_update>datetime('now','-15 minutes')", vehicleType)).filter(d => !blockedIds.has(d.id));
      candidates.sort((a,b) => haversineKm(a.current_lat||5.2891,a.current_lng||7.6834,pickup.lat,pickup.lng) - haversineKm(b.current_lat||5.2891,b.current_lng||7.6834,pickup.lat,pickup.lng));
      offered = candidates.find(d => haversineKm(d.current_lat||5.2891,d.current_lng||7.6834,pickup.lat,pickup.lng) <= (d.max_radius_km || 8) && fare >= (d.min_fare || 0)) || null;
    }
    const id = uid(), share = b64u(crypto.getRandomValues(new Uint8Array(18)));
    await run(db, `INSERT INTO trips(id,passenger_id,passenger_name,passenger_phone,vehicle_type,pickup_name,pickup_lat,pickup_lng,
      destination_name,destination_lat,destination_lng,distance_km,duration_mins,estimated_fare,final_fare,status,ride_pin,share_token,payment_method,passenger_note,
      trip_type,fare_mode,proposed_fare,scheduled_at,stops_json,luggage,extra_passengers,surcharge,discount,promo_code,
      recipient_name,recipient_phone,parcel_description,recipient_pin,rider_name,rider_phone,offered_driver_id,offer_expires_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'searching',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`.replace("'searching'", '?'),
      id, user.id, user.name, user.phone || '', vehicleType, pickup.name, pickup.lat, pickup.lng,
      destination.name, destination.lat, destination.lng, +km.toFixed(2), Math.max(3, Math.round(km / 22 * 60)), baseFare, fare, status,
      pin4(), share, body.paymentMethod === 'transfer' ? 'transfer' : 'cash', (body.note || '').trim().slice(0, 160),
      tripType, fareMode, proposedFare, scheduledAt ? scheduledAt.toISOString() : null, JSON.stringify(stops),
      body.luggage ? 1 : 0, extraPassengers, surcharge, discount, promoCode,
      body.recipientName?.trim().slice(0,80) || null, body.recipientPhone?.trim().slice(0,20) || null,
      body.parcelDescription?.trim().slice(0,200) || null, tripType === 'parcel' ? pin4() : null,
      body.riderName?.trim().slice(0,80) || null, body.riderPhone?.trim().slice(0,20) || null,
      offered?.id || null, offered ? new Date(Date.now() + 30000).toISOString() : null);
    if (offered) await notify(db, offered.user_id, 'New UKADA request', `${pickup.name} to ${destination.name}, NGN${fare}`);
    await audit(db, user, 'trip.created', `${pickup.name} -> ${destination.name} NGN${fare}`);
    return json({ ok: true, tripId: id, bootstrap: await bootstrap(db, user) });
  }

  const tripMatch = path.match(/^\/trips\/([^/]+)\/(action|messages)$/);
  if (tripMatch) {
    const blocked = need(); if (blocked) return blocked;
    const t = await one(db, 'SELECT * FROM trips WHERE id=?', tripMatch[1]);
    if (!t) return err('Trip not found.', 404);
    const myDriver = user.role === 'driver' ? await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id) : null;
    const isPassenger = t.passenger_id === user.id;
    const isTripDriver = myDriver && t.driver_id === myDriver.id;
    if (tripMatch[2] === 'messages') {
      if (!isPassenger && !isTripDriver && !isAdmin(user)) return err('You do not have access to this trip.', 403);
      if (req.method === 'POST' && !['accepted','arrived','in_progress'].includes(t.status)) return err('Chat opens after a driver accepts and closes when the trip ends.', 409);
      if (req.method === 'POST') {
        const text = (body.body || '').trim().slice(0, 500);
        if (!text) return err('Write a message first.');
        await run(db, 'INSERT INTO messages(id,trip_id,sender_id,sender_role,body) VALUES(?,?,?,?,?)', uid(), t.id, user.id, user.role, text);
      }
      const rows = await all(db, 'SELECT * FROM messages WHERE trip_id=? ORDER BY created_at ASC LIMIT 100', t.id);
      return json({ messages: rows.map(m => ({ id: m.id, senderRole: m.sender_role, body: m.body, createdAt: m.created_at })) });
    }
    const action = body.action;
    const done = async (msg) => json({ ok: true, message: msg, bootstrap: await bootstrap(db, user) });
    if (action === 'cancel') {
      if (!isPassenger && !isAdmin(user)) return err('Only the passenger can cancel this trip.', 403);
      if (['completed', 'cancelled', 'no_driver_found'].includes(t.status)) return err('This trip is already finished.', 409);
      if (t.status === 'in_progress' && !isAdmin(user)) return err('A trip already moving cannot be cancelled here. Use SOS or call UKADA Control.', 409);
      await run(db, "UPDATE trips SET status='cancelled',cancelled_at=?,cancel_reason=?,updated_at=? WHERE id=?", now(), (body.reason || '').slice(0, 200), now(), t.id);
      if (t.driver_id) await run(db, "UPDATE drivers SET availability='online' WHERE id=? AND status='approved'", t.driver_id);
      return done('Trip cancelled.');
    }
    if (action === 'accept' || action === 'decline') {
      if (!myDriver || myDriver.status !== 'approved') return err('Only an approved driver can take trips.', 403);
      if (myDriver.vehicle_type !== t.vehicle_type) return err('This request is for a different vehicle type.', 403);
      if (action === 'accept' && myDriver.availability !== 'online') return err('Go online before accepting a trip.', 409);
      if (t.status !== 'searching') return err('This request is no longer available.', 409);
      const declinedIds = (() => { try { return JSON.parse(t.declined_driver_ids || '[]'); } catch { return []; } })();
      if (declinedIds.includes(myDriver.id)) return err('You declined this request.', 409);
      if (action === 'decline') {
        declinedIds.push(myDriver.id);
        // Sequential dispatch: offer the next nearest eligible driver.
        const blockedIds = new Set((await all(db, 'SELECT driver_id FROM blocked_drivers WHERE passenger_id=?', t.passenger_id).catch(() => [])).map(x => x.driver_id));
        const next = (await all(db, "SELECT * FROM drivers WHERE status='approved' AND availability='online' AND vehicle_type=? AND last_location_update>datetime('now','-15 minutes')", t.vehicle_type))
          .filter(d => !declinedIds.includes(d.id) && !blockedIds.has(d.id)
            && haversineKm(d.current_lat || 5.2891, d.current_lng || 7.6834, t.pickup_lat, t.pickup_lng) <= (d.max_radius_km || 8)
            && (t.final_fare || 0) >= (d.min_fare || 0))
          .sort((a, b) => haversineKm(a.current_lat || 5.2891, a.current_lng || 7.6834, t.pickup_lat, t.pickup_lng) - haversineKm(b.current_lat || 5.2891, b.current_lng || 7.6834, t.pickup_lat, t.pickup_lng))[0] || null;
        await run(db, 'UPDATE trips SET declined_driver_ids=?,offered_driver_id=?,offer_expires_at=?,updated_at=? WHERE id=?',
          JSON.stringify(declinedIds), next?.id || null, next ? new Date(Date.now() + 30000).toISOString() : null, now(), t.id);
        if (next) await notify(db, next.user_id, 'New UKADA request', `${t.pickup_name} to ${t.destination_name}, NGN${t.final_fare}`);
        return done('Request declined. UKADA keeps searching for the passenger.');
      }
      if (t.offered_driver_id && t.offered_driver_id !== myDriver.id && t.offer_expires_at && new Date(t.offer_expires_at) > new Date())
        return err('This request was offered to the nearest driver first. It opens to you shortly if they do not accept.', 409);
      if (haversineKm(myDriver.current_lat || 5.2891, myDriver.current_lng || 7.6834, t.pickup_lat, t.pickup_lng) > (myDriver.max_radius_km || 8))
        return err('Pickup is outside your maximum pickup distance.', 409);
      if ((t.final_fare || 0) < (myDriver.min_fare || 0)) return err('Fare is below your minimum fare.', 409);
      if (t.fare_mode === 'negotiate') return err('Send a fare offer. The passenger chooses the driver.', 409);
      const res = await run(db, "UPDATE trips SET status='accepted',driver_id=?,accepted_at=?,updated_at=? WHERE id=? AND status='searching' AND driver_id IS NULL", myDriver.id, now(), now(), t.id);
      if (!res.meta?.changes) return err('Another driver took this trip first.', 409);
      await run(db, "UPDATE drivers SET availability='busy' WHERE id=?", myDriver.id);
      await audit(db, user, 'trip.accepted', t.id); await notify(db, t.passenger_id, 'Driver found', `${myDriver.full_name} is coming to ${t.pickup_name}`);
      return done('Trip accepted. Go to the pickup point.');
    }
    if (action === 'arrived' || action === 'start' || action === 'complete') {
      if (!isTripDriver) return err('Only the assigned driver can do this.', 403);
      if (action === 'arrived') {
        if (t.status !== 'accepted') return err('Trip is not on the way to pickup.', 409);
        const r = await run(db, "UPDATE trips SET status='arrived',arrived_at=?,updated_at=? WHERE id=? AND status='accepted'", now(), now(), t.id); if (!r.meta?.changes) return err('Trip state changed. Refresh and try again.', 409);
        return done('Passenger notified: you have arrived.');
      }
      if (action === 'start') {
        if (t.status !== 'arrived') return err('Tap Arrived before starting.', 409);
        if (String(body.pin || '') !== String(t.ride_pin || '')) return err('Wrong ride PIN. Ask the passenger for the 4-digit PIN on their screen.', 403);
        const r = await run(db, "UPDATE trips SET status='in_progress',started_at=?,pin_verified_at=?,updated_at=? WHERE id=? AND status='arrived'", now(), now(), now(), t.id); if (!r.meta?.changes) return err('Trip state changed. Refresh and try again.', 409);
        return done('PIN correct. Trip started.');
      }
      if (t.status !== 'in_progress') return err('Trip has not started yet.', 409);
      if (t.trip_type === 'parcel' && String(body.recipientPin || '') !== String(t.recipient_pin || ''))
        return err('Wrong recipient PIN. Ask the recipient for the 4-digit PIN from the sender.', 403);
      const r = await run(db, "UPDATE trips SET status='completed',completed_at=?,updated_at=? WHERE id=? AND status='in_progress'", now(), now(), t.id); if (!r.meta?.changes) return err('Trip is already completed.', 409);
      await run(db, "UPDATE drivers SET availability='online',total_trips=total_trips+1 WHERE id=?", myDriver.id);
      await run(db, "INSERT INTO wallet_ledger(id,driver_id,trip_id,kind,amount,note) VALUES(?,?,?,'fare',?,?)", uid(), myDriver.id, t.id, t.final_fare, `${t.pickup_name} -> ${t.destination_name}`);
      const rateRow = await one(db, "SELECT value FROM settings WHERE key='commission_rate'").catch(() => null);
      const commission = Math.round(t.final_fare * Math.min(30, Math.max(0, parseFloat(rateRow?.value) || 0)) / 100);
      if (commission) await run(db, "INSERT INTO wallet_ledger(id,driver_id,trip_id,kind,amount,note) VALUES(?,?,?,'commission',?,?)", uid(), myDriver.id, t.id, -commission, 'UKADA commission');
      await notify(db, t.passenger_id, 'Trip completed', `Fare NGN${t.final_fare}. Please confirm payment and rate your driver.`);
      return done(`Trip completed. Collect NGN${t.final_fare.toLocaleString()} ${t.payment_method === 'transfer' ? 'by transfer' : 'cash'}.`);
    }
    if (action === 'paid') {
      if (!isPassenger) return err('Only the passenger can confirm payment.', 403);
      if (t.status !== 'completed') return err('Payment can be confirmed after the trip.', 409);
      await run(db, "UPDATE trips SET payment_status='paid_cash',updated_at=? WHERE id=?", now(), t.id);
      return done('Payment confirmed. Thank you.');
    }
    if (action === 'rate') {
      if (!isPassenger) return err('Only the passenger can rate this trip.', 403);
      if (t.status !== 'completed') return err('Rate the trip after it is completed.', 409);
      if (t.passenger_rating) return err('You already rated this trip.', 409);
      const stars = parseInt(body.stars, 10);
      if (!(stars >= 1 && stars <= 5)) return err('Choose 1 to 5 stars.');
      await run(db, 'UPDATE trips SET passenger_rating=?,passenger_feedback=?,updated_at=? WHERE id=?', stars, (body.feedback || '').slice(0, 300), now(), t.id);
      if (t.driver_id) {
        const d = await one(db, 'SELECT rating,total_trips FROM drivers WHERE id=?', t.driver_id);
        const n = Math.max(1, d?.total_trips || 1);
        const avg = ((d?.rating || stars) * (n - 1) + stars) / n;
        await run(db, 'UPDATE drivers SET rating=? WHERE id=?', +avg.toFixed(2), t.driver_id);
      }
      return done('Rating saved. Thank you.');
    }
    if (action === 'sos') {
      if (!isPassenger && !isTripDriver) return err('You do not have access to this trip.', 403);
      await run(db, 'UPDATE trips SET sos_at=?,updated_at=? WHERE id=?', now(), now(), t.id);
      await run(db, `INSERT INTO complaints(id,trip_id,reporter_id,reporter_role,reporter_name,reporter_phone,category,message)
        VALUES(?,?,?,?,?,?,?,?)`, uid(), t.id, user.id, user.role, user.name, user.phone || '', 'SOS', 'SOS pressed during trip. Control: call passenger and driver now.');
      await audit(db, user, 'trip.sos', t.id);
      return done('SOS sent to UKADA Control. For emergency call 112.');
    }
    if (action === 'offer') {
      if (!myDriver || myDriver.status !== 'approved' || myDriver.availability !== 'online') return err('Only an online approved driver can offer.', 403);
      if (myDriver.vehicle_type !== t.vehicle_type) return err('This request is for a different vehicle type.', 403);
      if (t.status !== 'searching' || t.fare_mode !== 'negotiate') return err('This trip is not open for fare offers.', 409);
      if ((() => { try { return JSON.parse(t.declined_driver_ids || '[]').includes(myDriver.id); } catch { return false; } })())
        return err('You declined this request.', 409);
      const amount = Math.round((parseInt(body.amount) || 0) / 50) * 50;
      if (amount < 250 || amount > (t.estimated_fare || 0) * 2) return err('Offer amount is outside the allowed range.');
      await run(db, `INSERT INTO fare_offers(id,trip_id,driver_id,amount,eta_mins,status) VALUES(?,?,?,?,?,'pending')
        ON CONFLICT(trip_id,driver_id) DO UPDATE SET amount=excluded.amount,eta_mins=excluded.eta_mins,status='pending',updated_at=datetime('now')`,
        uid(), t.id, myDriver.id, amount, parseInt(body.etaMins) || null);
      await notify(db, t.passenger_id, 'New fare offer', `${myDriver.full_name} offered NGN${amount}`);
      return done('Fare offer sent.');
    }
    if (action === 'choose_offer') {
      if (!isPassenger) return err('Only the passenger can choose an offer.', 403);
      const offer = await one(db, 'SELECT * FROM fare_offers WHERE id=? AND trip_id=? AND status=?', body.offerId, t.id, 'pending');
      if (!offer) return err('Offer not found.', 404);
      const driver = await one(db, "SELECT * FROM drivers WHERE id=? AND status='approved' AND availability='online' AND vehicle_type=?", offer.driver_id, t.vehicle_type);
      if (!driver) return err('That driver is no longer online.', 409);
      const res = await run(db, "UPDATE trips SET status='accepted',driver_id=?,final_fare=?,accepted_at=?,updated_at=? WHERE id=? AND status='searching'", driver.id, offer.amount, now(), now(), t.id);
      if (!res.meta?.changes) return err('Trip is no longer open.', 409);
      await run(db, "UPDATE fare_offers SET status=CASE WHEN id=? THEN 'chosen' ELSE 'rejected' END WHERE trip_id=?", offer.id, t.id);
      await run(db, "UPDATE drivers SET availability='busy' WHERE id=?", driver.id);
      await notify(db, driver.user_id, 'Offer accepted', `Go to ${t.pickup_name}`);
      return done('Driver chosen. They are coming to pickup.');
    }
    if (action === 'driver_rate') {
      if (!isTripDriver || t.status !== 'completed') return err('Rate the passenger after the trip.', 409);
      const stars = parseInt(body.stars, 10);
      if (!(stars >= 1 && stars <= 5)) return err('Choose 1 to 5 stars.');
      await run(db, 'UPDATE trips SET driver_rating=?,updated_at=? WHERE id=?', stars, now(), t.id);
      return done('Passenger rating saved.');
    }
    if (action === 'block_driver') {
      if (!isPassenger || !t.driver_id) return err('No driver to block.', 409);
      await run(db, 'INSERT OR IGNORE INTO blocked_drivers(passenger_id,driver_id) VALUES(?,?)', user.id, t.driver_id);
      return done('Driver blocked for future trips.');
    }
    if (action === 'report') {
      if (!isPassenger && !isTripDriver) return err('You do not have access to this trip.', 403);
      await run(db, `INSERT INTO complaints(id,trip_id,reporter_id,reporter_role,reporter_name,reporter_phone,category,message)
        VALUES(?,?,?,?,?,?,?,?)`, uid(), t.id, user.id, user.role, user.name, user.phone || '',
        (body.category || 'Support').slice(0, 40), (body.message || '').trim().slice(0, 1000) || 'Support requested');
      return done('Report sent to UKADA Control.');
    }
    return err('Unknown action.');
  }

  if (path === '/places/search') {
    const q = (url.searchParams.get('q') || '').trim();
    if (q.length < 3) return json({ places: [] });
    const local = (await all(db, 'SELECT * FROM landmarks WHERE lower(name) LIKE ? OR lower(area) LIKE ? ORDER BY name LIMIT 6',
      '%' + q.toLowerCase() + '%', '%' + q.toLowerCase() + '%').catch(() => []))
      .map(l => ({ id: l.id, name: l.name, lat: l.lat, lng: l.lng, area: l.area, type: l.type }));
    try {
      const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q + ' Akwa Ibom Nigeria')}&limit=6&lat=5.27&lon=7.68`, { signal: AbortSignal.timeout(5000) });
      const d = await r.json();
      const places = (d.features || []).map(f => ({ id: 'photon-' + f.properties.osm_id, name: [f.properties.name, f.properties.city || f.properties.county].filter(Boolean).join(', '), lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], area: f.properties.state || 'Akwa Ibom', type: 'search' }))
        .filter(x => x.name && x.lat >= 4.9 && x.lat <= 5.6 && x.lng >= 7.3 && x.lng <= 8.1);
      const merged = [...local, ...places.filter(x => !local.some(l => l.name === x.name))].slice(0, 8);
      return json({ places: merged, ...(merged.length ? {} : { message: 'No place found. Choose a landmark.' }) });
    } catch { return json({ places: local, ...(local.length ? {} : { message: 'Place search is unavailable. Choose a landmark.' }) }); }
  }
  if (path === '/route') {
    const n = k => parseFloat(url.searchParams.get(k));
    const [a,b,c,d] = [n('fromLat'),n('fromLng'),n('toLat'),n('toLng')];
    if (![a,b,c,d].every(Number.isFinite)) return err('Route points missing.');
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${b},${a};${d},${c}?overview=false`, { signal: AbortSignal.timeout(5000) });
      const j = await r.json(); const route = j.routes?.[0];
      if (!route) throw new Error('no route');
      return json({ km: +(route.distance / 1000).toFixed(2), mins: Math.max(3, Math.round(route.duration / 60)), source: 'OSRM' });
    } catch {
      const km = Math.max(0.3, haversineKm(a,b,c,d) * 1.25);
      return json({ km: +km.toFixed(2), mins: Math.max(3, Math.round(km / 22 * 60)), source: 'UKADA estimate' });
    }
  }
  if (path === '/saved-places' && req.method === 'POST') {
    const blocked = need(); if (blocked) return blocked;
    if (!body.label?.trim() || !body.name?.trim() || !Number.isFinite(body.lat) || !Number.isFinite(body.lng)) return err('Saved place is incomplete.');
    await run(db, 'INSERT INTO saved_places(id,user_id,label,name,lat,lng) VALUES(?,?,?,?,?,?)', uid(), user.id, body.label.trim().slice(0,40), body.name.trim().slice(0,100), body.lat, body.lng);
    return json({ ok: true, bootstrap: await bootstrap(db, user) });
  }
  if (path === '/trusted-contacts' && req.method === 'POST') {
    const blocked = need(); if (blocked) return blocked;
    if (!body.name?.trim() || !body.phone?.trim()) return err('Contact name and phone are required.');
    await run(db, 'INSERT INTO trusted_contacts(id,user_id,name,phone) VALUES(?,?,?,?)', uid(), user.id, body.name.trim().slice(0,80), body.phone.trim().slice(0,20));
    return json({ ok: true, bootstrap: await bootstrap(db, user) });
  }
  if (path === '/support' && req.method === 'POST') {
    const blocked = need(); if (blocked) return blocked;
    if (!body.message?.trim()) return err('Write your message first.');
    await run(db, `INSERT INTO complaints(id,trip_id,reporter_id,reporter_role,reporter_name,reporter_phone,category,message)
      VALUES(?,?,?,?,?,?,?,?)`, uid(), body.tripId || null, user.id, user.role, user.name, user.phone || '',
      (body.category || 'Support').slice(0,40), body.message.trim().slice(0,1000));
    return json({ ok: true, message: 'Support ticket sent to UKADA Control.', bootstrap: await bootstrap(db, user) });
  }
  if (path === '/notifications/read' && req.method === 'POST') {
    const blocked = need(); if (blocked) return blocked;
    await run(db, "UPDATE notifications SET read_at=datetime('now') WHERE user_id=? AND read_at IS NULL", user.id);
    return json({ ok: true, bootstrap: await bootstrap(db, user) });
  }
  if (path === '/driver/preferences' && req.method === 'POST') {
    const blocked = need(['driver']); if (blocked) return blocked;
    await run(db, 'UPDATE drivers SET destination_lat=?,destination_lng=?,max_radius_km=?,min_fare=?,licence_expiry=?,vehicle_papers_expiry=? WHERE user_id=?',
      Number.isFinite(body.destinationLat) ? body.destinationLat : null, Number.isFinite(body.destinationLng) ? body.destinationLng : null,
      Math.min(20, Math.max(1, parseFloat(body.maxRadiusKm) || 8)), Math.max(0, parseInt(body.minFare) || 0),
      body.licenceExpiry || null, body.vehiclePapersExpiry || null, user.id);
    return json({ ok: true, message: 'Driver preferences saved.', bootstrap: await bootstrap(db, user) });
  }
  if (path === '/admin/settings' && req.method === 'POST') {
    const blocked = need(['admin']); if (blocked) return blocked;
    if (body.announcement !== undefined) await run(db, "INSERT INTO settings(key,value) VALUES('announcement',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", String(body.announcement).slice(0,240));
    if (body.commissionRate !== undefined) await run(db, "INSERT INTO settings(key,value) VALUES('commission_rate',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", String(Math.min(30, Math.max(0, parseFloat(body.commissionRate) || 0))));
    if (body.vehicleType && body.baseFare) await run(db, 'UPDATE fare_rules SET base_fare=?,per_km_rate=?,min_fare=?,updated_at=datetime(\'now\') WHERE vehicle_type=?',
      parseInt(body.baseFare), parseInt(body.perKmRate), parseInt(body.minFare), body.vehicleType);
    return json({ ok: true, message: 'Settings saved.', bootstrap: await bootstrap(db, user) });
  }
  if (path === '/admin/promos' && req.method === 'POST') {
    const blocked = need(['admin']); if (blocked) return blocked;
    const code = (body.code || '').trim().toUpperCase();
    if (!code || !(parseInt(body.amount) > 0)) return err('Promo code and amount are required.');
    await run(db, 'INSERT INTO promo_codes(code,amount,max_uses,expires_at,active) VALUES(?,?,?,?,1) ON CONFLICT(code) DO UPDATE SET amount=excluded.amount,max_uses=excluded.max_uses,expires_at=excluded.expires_at,active=1',
      code, parseInt(body.amount), parseInt(body.maxUses) || 100, body.expiresAt || null);
    return json({ ok: true, message: 'Promo saved.', bootstrap: await bootstrap(db, user) });
  }
  const resolveMatch = path.match(/^\/admin\/alerts\/([^/]+)\/resolve$/);
  if (resolveMatch && req.method === 'POST') {
    const blocked = need(['admin']); if (blocked) return blocked;
    await run(db, "UPDATE complaints SET status='resolved',resolution_notes=? WHERE id=?", (body.note || 'Handled by Control').slice(0,300), resolveMatch[1]);
    return json({ ok: true, message: 'Alert resolved.', bootstrap: await bootstrap(db, user) });
  }
  if (path === '/driver/online'  && req.method === 'POST') {
    const blocked = need(['driver']); if (blocked) return blocked;
    const d = await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
    if (!d) return err('Driver profile not found.', 404);
    if (d.status !== 'approved') return err('UKADA Control has not approved your driver account yet.', 403);
    const lat = Number.isFinite(body.lat) ? body.lat : (d.current_lat ?? 5.2891);
    const lng = Number.isFinite(body.lng) ? body.lng : (d.current_lng ?? 7.6834);
    await run(db, 'UPDATE drivers SET availability=?,current_lat=?,current_lng=?,last_location_update=? WHERE id=?',
      body.online ? 'online' : 'offline', lat, lng, now(), d.id);
    return json({ ok: true, bootstrap: await bootstrap(db, user) });
  }
  if (path === '/driver/location' && req.method === 'POST') {
    const blocked = need(['driver']); if (blocked) return blocked;
    if (!Number.isFinite(body.lat) || !Number.isFinite(body.lng) || body.lat < 4.9 || body.lat > 5.6 || body.lng < 7.3 || body.lng > 8.1) return err('Location is outside the UKADA service area.');
    await run(db, 'UPDATE drivers SET current_lat=?,current_lng=?,last_location_update=? WHERE user_id=?', body.lat, body.lng, now(), user.id);
    return json({ ok: true });
  }
  const adminDriver = path.match(/^\/admin\/drivers\/([^/]+)\/(approve|reject|suspend)$/);
  if (adminDriver && req.method === 'POST') {
    const blocked = need(['admin']); if (blocked) return blocked;
    const status = adminDriver[2] === 'approve' ? 'approved' : adminDriver[2] === 'reject' ? 'rejected' : 'suspended';
    await run(db, 'UPDATE drivers SET status=?,availability=?,approval_date=?,approved_by=? WHERE id=?',
      status, 'offline', now(), user.name, adminDriver[1]);
    await audit(db, user, `driver.${status}`, adminDriver[1]);
    return json({ ok: true, bootstrap: await bootstrap(db, user) });
  }
  if (path === '/admin/assign' && req.method === 'POST') {
    const blocked = need(['admin']); if (blocked) return blocked;
    const trip = await one(db, 'SELECT * FROM trips WHERE id=?', body.tripId);
    const driver = await one(db, 'SELECT * FROM drivers WHERE id=?', body.driverId);
    if (!trip || !driver) return err('Trip or driver not found.', 404);
    if (driver.status !== 'approved' || driver.availability !== 'online' || driver.vehicle_type !== trip.vehicle_type)
      return err('Choose an approved online driver with the right vehicle.', 409);
    const res = await run(db, "UPDATE trips SET status='accepted',driver_id=?,accepted_at=?,dispatch_method='manual',manual_assigned_by=?,updated_at=? WHERE id=? AND status IN('searching','no_driver_found')",
      body.driverId, now(), user.id, now(), body.tripId);
    if (!res.meta?.changes) return err('Trip could not be assigned. It may already have a driver.', 409);
    await run(db, "UPDATE drivers SET availability='busy' WHERE id=?", body.driverId);
    return json({ ok: true, bootstrap: await bootstrap(db, user) });
  }
  return err('Not found.', 404);
}
