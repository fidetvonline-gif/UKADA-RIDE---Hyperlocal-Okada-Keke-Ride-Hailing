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

const mapDriver = d => d && ({ id: d.id, userId: d.user_id, fullName: d.full_name, phone: d.phone, photoUrl: d.photo_url || '', driverCode: d.driver_code, driverMode: d.driver_mode, vehicleType: d.vehicle_type, vehicleReg: d.vehicle_reg, vehicleColor: d.vehicle_color || '', vehicleModel: d.vehicle_model || '', status: d.status, availability: d.availability, rating: d.rating || 0, totalTrips: d.total_trips || 0, serviceZones: JSON.parse(d.service_zones || '[]'), currentLat: d.current_lat ?? 5.2875, currentLng: d.current_lng ?? 7.681, lastLocationUpdate: d.last_location_update || d.created_at, approvalDate: d.approval_date || '', approvedBy: d.approved_by || '' });
const mapTrip = (t, driver) => t && ({ id: t.id, passengerId: t.passenger_id, passengerName: t.passenger_name, passengerPhone: t.passenger_phone, vehicleType: t.vehicle_type, pickupName: t.pickup_name, pickupLat: t.pickup_lat, pickupLng: t.pickup_lng, destinationName: t.destination_name, destinationLat: t.destination_lat, destinationLng: t.destination_lng, distanceKm: t.distance_km, durationMins: t.duration_mins, estimatedFare: t.estimated_fare, finalFare: t.final_fare, status: t.status, driverId: t.driver_id || undefined, assignedDriver: driver ? mapDriver(driver) : undefined, dispatchMethod: t.dispatch_method, manualAssignedByAdminId: t.manual_assigned_by || undefined, createdAt: t.created_at, acceptedAt: t.accepted_at || undefined, startedAt: t.started_at || undefined, completedAt: t.completed_at || undefined, cancelledAt: t.cancelled_at || undefined, cancelReason: t.cancel_reason || undefined, passengerRating: t.passenger_rating || undefined, passengerFeedback: t.passenger_feedback || undefined, paymentStatus: t.payment_status });
async function tripsWithDrivers(db, rows) { const out = []; for (const t of rows) out.push(mapTrip(t, t.driver_id ? await one(db, 'SELECT * FROM drivers WHERE id=?', t.driver_id) : null)); return out; }
const mapUser = u => u && ({ id: u.id, name: u.name, email: u.email || '', phone: u.phone || '', role: u.role, avatar: u.avatar || '', mustChangePassword: !!u.must_change_password });

async function bootstrap(env, user) {
  const db = env.DB;
  const [landmarks, fares, zones, drivers] = await Promise.all([
    all(db, 'SELECT * FROM landmarks ORDER BY name'), all(db, 'SELECT * FROM fare_rules'),
    all(db, 'SELECT * FROM service_zones ORDER BY name'),
    all(db, "SELECT * FROM drivers WHERE status='approved' ORDER BY availability='online' DESC, full_name")]);
  let trips = [], complaints = [], applications = [], auditLogs = [], wallet = [], users = [];
  if (user) {
    if (isAdmin(user)) {
      trips = await all(db, 'SELECT * FROM trips ORDER BY created_at DESC LIMIT 300');
      complaints = await all(db, 'SELECT * FROM complaints ORDER BY created_at DESC LIMIT 200');
      applications = await all(db, 'SELECT * FROM driver_applications ORDER BY created_at DESC LIMIT 200');
      auditLogs = await all(db, 'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 300');
      users = await all(db, 'SELECT id,name,email,phone,role,avatar,suspended,created_at FROM users ORDER BY created_at DESC LIMIT 300');
    } else if (user.role === 'passenger') {
      trips = await all(db, 'SELECT * FROM trips WHERE passenger_id=? ORDER BY created_at DESC LIMIT 100', user.id);
      complaints = await all(db, 'SELECT * FROM complaints WHERE reporter_id=? ORDER BY created_at DESC', user.id);
    } else if (user.role === 'driver') {
      const drv = await one(db, 'SELECT * FROM drivers WHERE user_id=?', user.id);
      trips = drv ? await all(db, "SELECT * FROM trips WHERE driver_id=? OR (status IN('requested','searching','manual_dispatch') AND vehicle_type=?) ORDER BY created_at DESC LIMIT 100", drv.id, drv.vehicle_type) : [];
      if (drv) wallet = await all(db, 'SELECT * FROM wallet_ledger WHERE driver_id=? ORDER BY created_at DESC LIMIT 100', drv.id);
      complaints = await all(db, 'SELECT * FROM complaints WHERE reporter_id=? ORDER BY created_at DESC', user.id);
    }
  }
  const allDrivers = isAdmin(user) ? await all(db, 'SELECT * FROM drivers ORDER BY created_at DESC') : drivers;
  return {
    user: user ? mapUser(user.row || user) : null,
    landmarks: landmarks.map(l => ({ id: l.id, name: l.name, area: l.area, lat: l.lat, lng: l.lng, type: l.type })),
    fareRules: fares.map(f => ({ vehicleType: f.vehicle_type, baseFare: f.base_fare, perKmRate: f.per_km_rate, minFare: f.min_fare, cancelFee: f.cancel_fee })),
    serviceZones: zones.map(z => ({ id: z.id, name: z.name, description: z.description, active: !!z.active, centerLat: z.center_lat, centerLng: z.center_lng, radiusKm: z.radius_km })),
    drivers: allDrivers.map(mapDriver), trips: await tripsWithDrivers(db, trips),
    complaints: complaints.map(c => ({ id: c.id, tripId: c.trip_id || undefined, reporterRole: c.reporter_role, reporterName: c.reporter_name, reporterPhone: c.reporter_phone, category: c.category, message: c.message, status: c.status, resolutionNotes: c.resolution_notes || undefined, createdAt: c.created_at })),
    driverApplications: applications.map(a => ({ id: a.id, fullName: a.full_name, email: a.email, phone: a.phone, nin: a.nin, vehicleType: a.vehicle_type, driverMode: a.driver_mode, vehicleReg: a.vehicle_reg, vehicleModel: a.vehicle_model, serviceZone: a.service_zone, documents: JSON.parse(a.documents || '{}'), livenessVerified: !!a.liveness_verified, status: a.status, rejectionReason: a.rejection_reason || undefined, createdAt: a.created_at })),
    auditLogs: auditLogs.map(a => ({ id: a.id, adminName: a.actor_name, action: a.action, details: a.details, timestamp: a.created_at })),
    wallet: wallet.map(w => ({ id: w.id, driverId: w.driver_id, tripId: w.trip_id, kind: w.kind, amount: w.amount, note: w.note, createdAt: w.created_at })),
    users,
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

  // Trips
  if (path === '/trips' && req.method === 'POST') {
    const g = need(['passenger']); if (g) return g;
    const rule = await one(db, 'SELECT * FROM fare_rules WHERE vehicle_type=?', body.vehicleType);
    if (!rule || !body.pickupName || !body.destinationName) return err('Choose pickup, destination and vehicle.');
    const km = Math.max(0.3, haversineKm(+body.pickupLat, +body.pickupLng, +body.destinationLat, +body.destinationLng));
    const fare = fareFor(rule, km); const id = uid();
    await run(db, `INSERT INTO trips(id,passenger_id,passenger_name,passenger_phone,vehicle_type,pickup_name,pickup_lat,pickup_lng,destination_name,destination_lat,destination_lng,distance_km,duration_mins,estimated_fare,final_fare,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'searching')`,
      id, user.id, user.name, user.phone || body.phone || '', body.vehicleType, body.pickupName, +body.pickupLat, +body.pickupLng, body.destinationName, +body.destinationLat, +body.destinationLng, +km.toFixed(2), Math.max(3, Math.round(km * 4)), fare, fare);
    // Nearest available approved driver is offered first via polling (declined list respected).
    const cands = await all(db, "SELECT * FROM drivers WHERE status='approved' AND availability='online' AND vehicle_type=? AND current_lat IS NOT NULL", body.vehicleType);
    cands.sort((a, b) => haversineKm(+body.pickupLat, +body.pickupLng, a.current_lat, a.current_lng) - haversineKm(+body.pickupLat, +body.pickupLng, b.current_lat, b.current_lng));
    await audit(db, user, 'trip.requested', `${body.pickupName} to ${body.destinationName}, ${body.vehicleType}, fare ${fare}, nearest ${cands[0]?.driver_code || 'none online'}`);
    const t = await one(db, 'SELECT * FROM trips WHERE id=?', id);
    return json({ ok: true, trip: mapTrip(t), nearestDriver: cands[0] ? mapDriver(cands[0]) : null, bootstrap: await bootstrap(env, user) });
  }
  const tripAction = path.match(/^\/trips\/([^/]+)\/(accept|decline|arrived|start|complete|cancel|rate|assign|pay)$/);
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
        await run(db, "UPDATE trips SET driver_id=?,status='accepted',accepted_at=?,updated_at=? WHERE id=?", drv.id, now(), now(), id);
        await run(db, "UPDATE drivers SET availability='busy' WHERE id=?", drv.id);
      } else if (action === 'decline') {
        const declined = JSON.parse(t.declined_driver_ids || '[]'); if (!declined.includes(drv.id)) declined.push(drv.id);
        await run(db, 'UPDATE trips SET declined_driver_ids=? WHERE id=?', JSON.stringify(declined), id);
      } else {
        if (t.driver_id !== drv.id && !isAdmin(user)) return err('This trip is assigned to another driver.', 403);
        if (action === 'arrived') await run(db, "UPDATE trips SET status='arrived',arrived_at=?,updated_at=? WHERE id=?", now(), now(), id);
        if (action === 'start') await run(db, "UPDATE trips SET status='in_progress',started_at=?,updated_at=? WHERE id=?", now(), now(), id);
        if (action === 'complete') {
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
    await run(db, 'UPDATE drivers SET availability=?,current_lat=COALESCE(?,current_lat),current_lng=COALESCE(?,current_lng),last_location_update=? WHERE id=?', next, body.lat ?? null, body.lng ?? null, now(), drv.id);
    await audit(db, user, 'driver.availability', `${drv.driver_code} ${next}`);
    return json({ ok: true, bootstrap: await bootstrap(env, user) });
  }
  if (path === '/driver/location' && req.method === 'POST') {
    const g = need(['driver']); if (g) return g;
    await run(db, 'UPDATE drivers SET current_lat=?,current_lng=?,last_location_update=? WHERE user_id=?', +body.lat, +body.lng, now(), user.id);
    return json({ ok: true });
  }
  if (path === '/driver-applications' && req.method === 'POST') {
    const id = uid();
    await run(db, 'INSERT INTO driver_applications(id,user_id,full_name,email,phone,nin,vehicle_type,driver_mode,vehicle_reg,vehicle_model,vehicle_color,service_zone,documents,liveness_verified) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      id, user?.id || null, body.fullName, body.email || '', body.phone, body.nin || '', body.vehicleType || 'okada', body.driverMode || 'app', body.vehicleReg || '', body.vehicleModel || '', body.vehicleColor || '', body.serviceZone || '', JSON.stringify(body.documents || {}), body.livenessVerified ? 1 : 0);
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
      if (!existing) await run(db, `INSERT INTO drivers(id,user_id,full_name,phone,driver_code,driver_mode,vehicle_type,vehicle_reg,vehicle_color,vehicle_model,status,availability,service_zones,approval_date,approved_by) VALUES(?,?,?,?,?,?,?,?,?,?,'approved','offline',?,?,?)`,
        uid(), a.user_id, a.full_name, a.phone, code, a.driver_mode || 'app', a.vehicle_type || 'okada', a.vehicle_reg || 'Pending plate', a.vehicle_color || '', a.vehicle_model || '', JSON.stringify(a.service_zone ? [a.service_zone] : []), now(), user.name);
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
    await run(db, `INSERT INTO drivers(id,full_name,phone,photo_url,driver_code,driver_mode,vehicle_type,vehicle_reg,vehicle_color,vehicle_model,status,availability,service_zones,current_lat,current_lng,approval_date,approved_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, body.fullName, body.phone, body.photoUrl || '', code, body.driverMode || 'phone_only', body.vehicleType, body.vehicleReg, body.vehicleColor || '', body.vehicleModel || '', body.status || 'approved', body.availability || 'offline', JSON.stringify(body.serviceZones || []), body.currentLat ?? null, body.currentLng ?? null, now(), user.name);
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
    return json({ ok: true, insights: { trips, drivers, users: usersC, complaints, completionRate: completion, advice, modelGenerated: false } }); }
  if (path === '/admin/reset-demo' && req.method === 'POST') { const g = need(['super_admin']); if (g) return g; return err('Real data is never reset from the app. Use Super Admin account controls.', 403); }
  return err('Not found.', 404);
}
export default { fetch: (req, env) => handleApi(req, env) };
