// UKADA Phase 1 API, Cloudflare Pages Functions + D1 (free tier).
// Core loop only: book -> match -> arrived -> PIN -> trip -> pay -> rate.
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
    ]) { try { await run(db, sql); } catch {} }
    if (!(await one(db, "SELECT id FROM users WHERE email='test.driver@ukada.fidetv.online'"))) {
      const did = uid();
      await run(db, 'INSERT INTO users(id,name,email,phone,password_hash,role) VALUES(?,?,?,?,?,?)', did, 'UKADA Test Driver', 'test.driver@ukada.fidetv.online', '08030000001', await hashPassword('UkadaTest2027!'), 'driver');
      await run(db, `INSERT INTO drivers(id,user_id,full_name,phone,driver_code,vehicle_type,vehicle_reg,vehicle_color,vehicle_model,status,availability,rating,current_lat,current_lng,last_location_update,approval_date,approved_by)
        VALUES(?,?,?,?,?,?,?,?,?,'approved','online',5,5.2891,7.6834,?,?,'UKADA Control')`,
        uid(), did, 'UKADA Test Driver', '08030000001', 'UKADA-TEST-01', 'okada', 'TEST-001', 'Blue', 'Test Okada', now(), now());
    }
    if (!(await one(db, "SELECT id FROM users WHERE email='test.passenger@ukada.fidetv.online'")))
      await run(db, 'INSERT INTO users(id,name,email,phone,password_hash,role) VALUES(?,?,?,?,?,?)', uid(), 'UKADA Test Passenger', 'test.passenger@ukada.fidetv.online', '08030000002', await hashPassword('UkadaTest2027!'), 'passenger');
  })();
  try { await ready; } catch { ready = null; }
}

const mapDriver = (d, showPhone = false) => d && ({ id: d.id, userId: showPhone ? d.user_id : '', fullName: d.full_name, phone: showPhone ? d.phone : '', photoUrl: d.photo_url || '', driverCode: d.driver_code, vehicleType: d.vehicle_type, vehicleReg: d.vehicle_reg, vehicleColor: d.vehicle_color || '', vehicleModel: d.vehicle_model || '', status: d.status, availability: d.availability, rating: d.rating || 0, totalTrips: d.total_trips || 0, currentLat: d.current_lat ?? 5.2891, currentLng: d.current_lng ?? 7.6834 });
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
    declinedDriverIds: (() => { try { return JSON.parse(t.declined_driver_ids || '[]'); } catch { return []; } })() };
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
  await run(db, "UPDATE trips SET status='no_driver_found',updated_at=? WHERE status='searching' AND created_at < datetime('now','-90 seconds')", now()).catch(() => {});
  const [landmarks, fares, zones, online] = await Promise.all([
    all(db, 'SELECT * FROM landmarks ORDER BY name'), all(db, 'SELECT * FROM fare_rules'),
    all(db, 'SELECT * FROM service_zones WHERE active=1 ORDER BY name'),
    all(db, "SELECT * FROM drivers WHERE status='approved' AND availability='online' AND last_location_update > datetime('now','-15 minutes')")]);
  let trips = [], drivers = online, myDriver = null, earnings = 0, alerts = [];
  if (user && isAdmin(user)) {
    trips = await all(db, 'SELECT * FROM trips ORDER BY created_at DESC LIMIT 100');
    drivers = await all(db, 'SELECT * FROM drivers ORDER BY created_at DESC LIMIT 100');
    alerts = (await all(db, "SELECT * FROM complaints WHERE status='open' ORDER BY created_at DESC LIMIT 20")).map(a => ({ id: a.id, tripId: a.trip_id, category: a.category, message: a.message, reporterName: a.reporter_name, reporterPhone: a.reporter_phone, createdAt: a.created_at }));
  } else if (user?.role === 'passenger') {
    trips = await all(db, 'SELECT * FROM trips WHERE passenger_id=? ORDER BY created_at DESC LIMIT 30', user.id);
  } else if (user?.role === 'driver') {
    myDriver = await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
    if (myDriver) {
      trips = await all(db, `SELECT * FROM trips WHERE driver_id=? OR (status='searching' AND vehicle_type=?)
        ORDER BY created_at DESC LIMIT 30`, myDriver.id, myDriver.vehicle_type);
      const e = await one(db, "SELECT COALESCE(SUM(amount),0) total FROM wallet_ledger WHERE driver_id=? AND kind='fare'", myDriver.id);
      earnings = e?.total || 0;
    }
  }
  return { user, landmarks: landmarks.map(l => ({ id: l.id, name: l.name, area: l.area, lat: l.lat, lng: l.lng, type: l.type })),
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
    if (!pickup?.name || !destination?.name || ![pickup.lat, pickup.lng, destination.lat, destination.lng].every(Number.isFinite))
      return err('Choose a pickup and destination.');
    if (pickup.name === destination.name && pickup.lat === destination.lat && pickup.lng === destination.lng) return err('Pickup and destination cannot be the same place.');
    const inArea = x => x.lat >= 4.9 && x.lat <= 5.6 && x.lng >= 7.3 && x.lng <= 8.1;
    if (!inArea(pickup) || !inArea(destination)) return err('UKADA currently covers Ukana, Essien Udim and Ikot Ekpene only.');
    const active = await one(db, "SELECT id FROM trips WHERE passenger_id=? AND status IN('searching','accepted','arrived','in_progress')", user.id);
    if (active) return err('You already have an active trip. Finish or cancel it first.', 409);
    const rule = await one(db, 'SELECT * FROM fare_rules WHERE vehicle_type=?', vehicleType);
    if (!rule) return err('Fare is not available right now. Please try again shortly.', 503);
    const km = Math.max(0.3, haversineKm(pickup.lat, pickup.lng, destination.lat, destination.lng) * 1.25);
    const fare = fareFor(rule, km);
    const id = uid(), share = b64u(crypto.getRandomValues(new Uint8Array(18)));
    await run(db, `INSERT INTO trips(id,passenger_id,passenger_name,passenger_phone,vehicle_type,pickup_name,pickup_lat,pickup_lng,
      destination_name,destination_lat,destination_lng,distance_km,duration_mins,estimated_fare,final_fare,status,ride_pin,share_token,payment_method,passenger_note)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'searching',?,?,?,?)`,
      id, user.id, user.name, user.phone || '', vehicleType, pickup.name, pickup.lat, pickup.lng,
      destination.name, destination.lat, destination.lng, +km.toFixed(2), Math.max(3, Math.round(km / 22 * 60)), fare, fare,
      pin4(), share, body.paymentMethod === 'transfer' ? 'transfer' : 'cash', (body.note || '').trim().slice(0, 160));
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
      if (action === 'decline') {
        const declined = (() => { try { return JSON.parse(t.declined_driver_ids || '[]'); } catch { return []; } })();
        if (!declined.includes(myDriver.id)) declined.push(myDriver.id);
        await run(db, 'UPDATE trips SET declined_driver_ids=?,updated_at=? WHERE id=?', JSON.stringify(declined), now(), t.id);
        return done('Request declined. UKADA keeps searching for the passenger.');
      }
      const res = await run(db, "UPDATE trips SET status='accepted',driver_id=?,accepted_at=?,updated_at=? WHERE id=? AND status='searching' AND driver_id IS NULL", myDriver.id, now(), now(), t.id);
      if (!res.meta?.changes) return err('Another driver took this trip first.', 409);
      await run(db, "UPDATE drivers SET availability='busy' WHERE id=?", myDriver.id);
      await audit(db, user, 'trip.accepted', t.id);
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
      const r = await run(db, "UPDATE trips SET status='completed',completed_at=?,updated_at=? WHERE id=? AND status='in_progress'", now(), now(), t.id); if (!r.meta?.changes) return err('Trip is already completed.', 409);
      await run(db, "UPDATE drivers SET availability='online',total_trips=total_trips+1 WHERE id=?", myDriver.id);
      await run(db, "INSERT INTO wallet_ledger(id,driver_id,trip_id,kind,amount,note) VALUES(?,?,?,'fare',?,?)", uid(), myDriver.id, t.id, t.final_fare, `${t.pickup_name} -> ${t.destination_name}`);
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
      const stars = Math.min(5, Math.max(1, parseInt(body.stars, 10) || 0));
      if (!stars) return err('Choose 1 to 5 stars.');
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
    return err('Unknown action.');
  }

  if (path === '/driver/online' && req.method === 'POST') {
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
