import { useEffect, useState } from 'react';
import BookingForm from '../components/BookingForm';
import Map from '../components/Map';
import TripCard, { type Ctx } from '../components/TripCard';
import { Avatar, Badge, Btn, Empty, Field, Section } from '../components/ui';
import { api, fmtDate } from '../lib/api';
import type { Draft } from '../lib/draft';
import { ACTIVE_STATUSES, naira } from '../lib/logic.mjs';

const TABS = ['Dispatch', 'Drivers', 'Applications', 'Pricing & zones', 'Complaints', 'Callbacks', 'Payouts', 'Users', 'Insights', 'Audit'] as const;

export default function Admin({ ctx, draft, setDraft, book, busy }: {
  ctx: Ctx; draft: Draft; setDraft: (d: Draft) => void; book: () => void; busy: boolean;
}) {
  const { boot } = ctx;
  const [tab, setTab] = useState<(typeof TABS)[number]>('Dispatch');
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [insights, setInsights] = useState<any>(null);
  const [fare, setFare] = useState<Record<string, any>>({});
  const [newDriver, setNewDriver] = useState<any>({ vehicleType: 'okada', driverMode: 'phone_only', status: 'approved' });
  const [newUser, setNewUser] = useState<any>({ role: 'passenger' });
  const active = boot.trips.filter((t) => ACTIVE_STATUSES.includes(t.status));
  const online = boot.drivers.filter((d) => d.availability === 'online');
  useEffect(() => { if (tab === 'Insights') api('/admin/insights').then((d) => setInsights(d.insights)).catch((e) => ctx.toast(e.message)); }, [tab]);

  return (
    <div className="admin-layout">
      <nav className="admin-side" aria-label="Control sections">
        {TABS.map((t) => (
          <button key={t} type="button" aria-current={tab === t} className={tab === t ? 'on' : ''} onClick={() => setTab(t)}>
            {t}
            {t === 'Applications' && boot.driverApplications.filter((a) => a.status === 'pending').length > 0 && <span className="pill">{boot.driverApplications.filter((a) => a.status === 'pending').length}</span>}
            {t === 'Callbacks' && boot.callbackRequests.filter((c) => c.status === 'queued').length > 0 && <span className="pill">{boot.callbackRequests.filter((c) => c.status === 'queued').length}</span>}
            {t === 'Complaints' && boot.complaints.filter((c) => c.status === 'open').length > 0 && <span className="pill">{boot.complaints.filter((c) => c.status === 'open').length}</span>}
          </button>
        ))}
      </nav>
      <div className="stack admin-main">
        <div className="stat-row">
          <div className="stat"><strong>{active.length}</strong><span>Active trips</span></div>
          <div className="stat"><strong>{online.length}/{boot.drivers.filter((d) => d.status === 'approved').length}</strong><span>Drivers online</span></div>
          <div className="stat"><strong>{boot.trips.filter((t) => t.status === 'completed').length}</strong><span>Completed</span></div>
          <div className="stat"><strong>{naira(boot.trips.filter((t) => t.status === 'completed').reduce((a, t) => a + t.finalFare, 0))}</strong><span>Cash fares done</span></div>
        </div>

        {tab === 'Dispatch' && (
          <>
            <Map height={320} points={[
              ...online.map((d) => ({ name: `${d.fullName} (${d.vehicleReg})`, lat: d.currentLat, lng: d.currentLng, kind: 'driver' as const })),
              ...active.slice(0, 8).flatMap((t) => [
                { name: t.pickupName, lat: t.pickupLat, lng: t.pickupLng, kind: 'pickup' as const },
                { name: t.destinationName, lat: t.destinationLat, lng: t.destinationLng, kind: 'destination' as const }]),
            ]} />
            <Section title="Live board — unassigned first">
              {active.length === 0 && <Empty title="No active trips" body="Passenger requests appear here the moment they book." />}
              {[...active].sort((a, b) => Number(!!a.driverId) - Number(!!b.driverId)).map((t) => (
                <TripCard key={t.id} trip={t} ctx={ctx}>
                  <p className="muted">{t.passengerName} · <a href={`tel:${t.passengerPhone}`}>{t.passengerPhone}</a> · channel {t.bookingChannel}</p>
                  <div className="row wrap">
                    <select aria-label="Assign driver" value={assign[t.id] || ''} onChange={(e) => setAssign({ ...assign, [t.id]: e.target.value })}>
                      <option value="">Choose approved driver…</option>
                      {boot.drivers.filter((d) => d.status === 'approved').map((d) => (
                        <option key={d.id} value={d.id}>{d.fullName} · {d.vehicleType} · {d.vehicleReg} · {d.availability}</option>
                      ))}
                    </select>
                    <Btn disabled={!assign[t.id]} onClick={() => ctx.act(`/trips/${t.id}/assign`, { driverId: assign[t.id] }, 'Driver assigned by Control.')}>Assign</Btn>
                    <Btn variant="danger" onClick={() => { const r = prompt('Cancel reason?'); if (r !== null) ctx.act(`/trips/${t.id}/cancel`, { reason: r || 'Cancelled by Control' }, 'Trip cancelled.'); }}>Cancel</Btn>
                  </div>
                </TripCard>
              ))}
            </Section>
            <Section title="Phone / WhatsApp booking for a caller">
              <BookingForm boot={boot} draft={draft} setDraft={setDraft} onBook={book} busy={busy} adminMode compact />
            </Section>
            <Section title="Recent trips">
              {boot.trips.filter((t) => !ACTIVE_STATUSES.includes(t.status)).slice(0, 20).map((t) => <TripCard key={t.id} trip={t} ctx={ctx} />)}
              {boot.trips.length === 0 && <Empty title="No trips yet" />}
            </Section>
          </>
        )}

        {tab === 'Drivers' && (
          <>
            <Section title="All drivers">
              {boot.drivers.length === 0 && <Empty title="No drivers yet" body="Approve an application or register a phone-only driver below." />}
              {boot.drivers.map((d) => (
                <div className="row-between list-row wrap" key={d.id}>
                  <span className="row"><Avatar name={d.fullName} src={d.photoUrl} />
                    <span><strong>{d.fullName}</strong> {d.driverCode}<br />
                      <small>{d.vehicleType} · {d.vehicleReg} · {d.phone} · {d.availability} · ★ {d.rating || 'new'}
                        {d.safetyScore != null ? ` · safety ${d.safetyScore}` : ''} · docs L:{d.documentStates?.licence} I:{d.documentStates?.insurance} P:{d.documentStates?.vehiclePapers}</small></span></span>
                  <span className="row wrap"><Badge status={d.status} />
                    <Btn variant="soft" onClick={() => ctx.act('/driver/availability', { driverId: d.id, availability: d.availability === 'online' ? 'offline' : 'online' }, 'Availability updated.')}>
                      {d.availability === 'online' ? 'Set offline' : 'Set online'}</Btn>
                    {d.status !== 'approved' && <Btn onClick={() => ctx.act(`/admin/drivers/${d.id}/status`, { status: 'approved' }, 'Driver approved.')}>Approve</Btn>}
                    {d.status === 'approved' && <Btn variant="danger" onClick={() => ctx.act(`/admin/drivers/${d.id}/status`, { status: 'suspended' }, 'Driver suspended.')}>Suspend</Btn>}
                    <Btn variant="ghost" onClick={() => confirm(`Delete driver ${d.fullName}?`) && ctx.act(`/admin/drivers/${d.id}/delete`, {}, 'Driver deleted.')}>Delete</Btn>
                  </span>
                </div>
              ))}
            </Section>
            <Section title="Register phone-only driver">
              <form className="form" onSubmit={(e) => { e.preventDefault(); ctx.act('/admin/drivers', newDriver, 'Driver registered.'); }}>
                <div className="grid2">
                  <Field label="Full name"><input required onChange={(e) => setNewDriver({ ...newDriver, fullName: e.target.value })} /></Field>
                  <Field label="Phone"><input required onChange={(e) => setNewDriver({ ...newDriver, phone: e.target.value })} /></Field>
                  <Field label="Vehicle"><select value={newDriver.vehicleType} onChange={(e) => setNewDriver({ ...newDriver, vehicleType: e.target.value })}>
                    <option value="okada">Okada</option><option value="keke">Keke</option></select></Field>
                  <Field label="Plate"><input required onChange={(e) => setNewDriver({ ...newDriver, vehicleReg: e.target.value })} /></Field>
                  <Field label="Model"><input onChange={(e) => setNewDriver({ ...newDriver, vehicleModel: e.target.value })} /></Field>
                  <Field label="Gender (optional)"><select onChange={(e) => setNewDriver({ ...newDriver, gender: e.target.value })}>
                    <option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option></select></Field>
                </div>
                <Btn type="submit">Register driver</Btn>
              </form>
            </Section>
          </>
        )}

        {tab === 'Applications' && (
          <Section title="Driver applications">
            {boot.driverApplications.length === 0 && <Empty title="No applications yet" />}
            {boot.driverApplications.map((a) => (
              <div className="list-row" key={a.id}>
                <div className="row-between wrap"><strong>{a.fullName}</strong><Badge status={a.status} /></div>
                <p className="muted">{a.vehicleType} · {a.vehicleReg || 'no plate'} · {a.vehicleModel} · {a.phone} {a.email} · zone {a.serviceZone || '—'} · {fmtDate(a.createdAt)}</p>
                {a.status === 'pending' && (
                  <div className="row wrap">
                    <Btn onClick={() => ctx.act(`/driver-applications/${a.id}/approve`, {}, 'Driver approved. They can now go online.')}>Approve driver</Btn>
                    <Btn variant="danger" onClick={() => { const r = prompt('Rejection reason?'); if (r !== null) ctx.act(`/driver-applications/${a.id}/reject`, { reason: r }, 'Application rejected.'); }}>Reject</Btn>
                  </div>
                )}
                {a.rejectionReason && <p className="muted">Reason: {a.rejectionReason}</p>}
              </div>
            ))}
          </Section>
        )}

        {tab === 'Pricing & zones' && (
          <>
            <Section title="Fare rules">
              {boot.fareRules.map((r) => {
                const v = fare[r.vehicleType] || r;
                const setV = (k: string, val: number) => setFare({ ...fare, [r.vehicleType]: { ...v, [k]: val } });
                return (
                  <form key={r.vehicleType} className="row wrap list-row" onSubmit={(e) => { e.preventDefault();
                    ctx.act('/admin/fare-rules', { vehicleType: r.vehicleType, baseFare: v.baseFare, perKmRate: v.perKmRate, minFare: v.minFare, cancelFee: v.cancelFee }, 'Fare rule saved.'); }}>
                    <strong>{r.vehicleType === 'okada' ? 'Okada' : 'Keke'}</strong>
                    <label>Base ₦<input type="number" value={v.baseFare} onChange={(e) => setV('baseFare', +e.target.value)} /></label>
                    <label>Per km ₦<input type="number" value={v.perKmRate} onChange={(e) => setV('perKmRate', +e.target.value)} /></label>
                    <label>Minimum ₦<input type="number" value={v.minFare} onChange={(e) => setV('minFare', +e.target.value)} /></label>
                    <label>Cancel fee ₦<input type="number" value={v.cancelFee} onChange={(e) => setV('cancelFee', +e.target.value)} /></label>
                    <Btn type="submit" variant="soft">Save</Btn>
                  </form>
                );
              })}
            </Section>
            <Section title="Service zones">
              {boot.serviceZones.map((z) => (
                <div className="row-between list-row" key={z.id}>
                  <span><strong>{z.name}</strong><br /><small>{z.description} · {z.radiusKm} km radius</small></span>
                  <Btn variant={z.active ? 'soft' : 'ghost'} onClick={() => ctx.act('/admin/zones/toggle', { id: z.id }, 'Zone updated.')}>{z.active ? 'Active' : 'Inactive'}</Btn>
                </div>
              ))}
            </Section>
            <Section title="Landmarks passengers can pick">
              <ul className="doc-list">{boot.landmarks.map((l) => <li key={l.id}>{l.name} — {l.area}</li>)}</ul>
            </Section>
          </>
        )}

        {tab === 'Complaints' && (
          <Section title="Complaints & SOS">
            {boot.complaints.length === 0 && <Empty title="No complaints" />}
            {boot.complaints.map((c) => (
              <div className="list-row" key={c.id}>
                <div className="row-between wrap"><strong>{c.category.toUpperCase()} · {c.reporterName}</strong><Badge status={c.status} /></div>
                <p>{c.message}</p><p className="muted">{c.reporterPhone} · {fmtDate(c.createdAt)}{c.resolutionNotes ? ` · ${c.resolutionNotes}` : ''}</p>
                <div className="row wrap">
                  {['open', 'reviewing', 'resolved'].map((s) => (
                    <Btn key={s} variant={c.status === s ? 'primary' : 'ghost'}
                      onClick={() => ctx.act(`/complaints/${c.id}/status`, { status: s, resolutionNotes: s === 'resolved' ? prompt('Resolution note?') || '' : '' }, 'Complaint updated.')}>{s}</Btn>
                  ))}
                </div>
              </div>
            ))}
          </Section>
        )}

        {tab === 'Callbacks' && (
          <Section title="Callback queue">
            {boot.callbackRequests.length === 0 && <Empty title="No callback requests" />}
            {boot.callbackRequests.map((c) => (
              <div className="list-row" key={c.id}>
                <div className="row-between wrap"><strong>{c.name} · <a href={`tel:${c.phone}`}>{c.phone}</a></strong><Badge status={c.status} /></div>
                <p className="muted">{c.pickupName} → {c.destinationName} · {c.vehicleType || ''} · {c.channel} · {fmtDate(c.createdAt)} {c.note}</p>
                <div className="row wrap">
                  {['queued', 'called', 'booked', 'closed'].map((s) => (
                    <Btn key={s} variant={c.status === s ? 'primary' : 'ghost'}
                      onClick={() => ctx.act(`/admin/callback-requests/${c.id}/status`, { status: s }, 'Callback updated.')}>{s}</Btn>
                  ))}
                </div>
              </div>
            ))}
          </Section>
        )}

        {tab === 'Payouts' && (
          <Section title="Driver payout requests">
            {boot.payoutRequests.length === 0 && <Empty title="No payout requests" />}
            {boot.payoutRequests.map((p) => (
              <div className="row-between list-row wrap" key={p.id}>
                <span><strong>{p.driverName}</strong> {p.driverCode} · {naira(p.amount)} → {p.destination}<br /><small>{fmtDate(p.createdAt)}</small></span>
                <span className="row wrap"><Badge status={p.status} />
                  {p.status === 'pending' && <>
                    <Btn onClick={() => ctx.act(`/admin/payout-requests/${p.id}/approve`, {}, 'Payout approved and wallet debited.')}>Approve</Btn>
                    <Btn variant="danger" onClick={() => ctx.act(`/admin/payout-requests/${p.id}/reject`, {}, 'Payout rejected.')}>Reject</Btn></>}
                  {p.status === 'approved' && <Btn variant="soft" onClick={() => ctx.act(`/admin/payout-requests/${p.id}/paid`, {}, 'Marked paid.')}>Mark paid</Btn>}
                </span>
              </div>
            ))}
            <p className="muted">Bank transfer itself is manual — approve here, transfer from your bank, then mark paid.</p>
          </Section>
        )}

        {tab === 'Users' && (
          <>
            <Section title="Accounts">
              {boot.users.map((u) => (
                <div className="row-between list-row wrap" key={u.id}>
                  <span><strong>{u.name}</strong><br /><small>{u.email || u.phone} · {u.role}{u.suspended ? ' · suspended' : ''}</small></span>
                  <span className="row wrap">
                    <Btn variant="soft" onClick={async () => { const d = await ctx.act(`/admin/users/${u.id}/reset-password`, {}); if (d?.temporaryPassword) prompt('Temporary password — copy and give to the user:', d.temporaryPassword); }}>Reset password</Btn>
                    <Btn variant="ghost" onClick={() => ctx.act(`/admin/users/${u.id}/suspend`, {}, 'Account updated.')}>{u.suspended ? 'Unsuspend' : 'Suspend'}</Btn>
                    <Btn variant="danger" onClick={() => confirm(`Delete account ${u.name}?`) && ctx.act(`/admin/users/${u.id}/delete`, {}, 'Account deleted.')}>Delete</Btn>
                  </span>
                </div>
              ))}
            </Section>
            <Section title="Create account (staff / driver / passenger)">
              <form className="form" onSubmit={(e) => { e.preventDefault(); ctx.act('/admin/users', newUser, 'Account created. They must change password at first sign-in.'); }}>
                <div className="grid2">
                  <Field label="Name"><input required onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} /></Field>
                  <Field label="Role"><select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                    <option value="passenger">Passenger</option><option value="driver">Driver</option><option value="admin">Admin / dispatch</option></select></Field>
                  <Field label="Email"><input type="email" onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} /></Field>
                  <Field label="Phone"><input onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} /></Field>
                  <Field label="Temporary password"><input required minLength={8} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} /></Field>
                </div>
                <Btn type="submit">Create account</Btn>
              </form>
            </Section>
          </>
        )}

        {tab === 'Insights' && (
          <Section title="Insights (from real records)">
            {!insights ? <p className="muted">Loading…</p> : (
              <>
                <div className="stat-row">
                  <div className="stat"><strong>{insights.trips.total}</strong><span>Trips</span></div>
                  <div className="stat"><strong>{insights.completionRate}%</strong><span>Completion</span></div>
                  <div className="stat"><strong>{naira(insights.trips.gmv || 0)}</strong><span>Completed fares</span></div>
                  <div className="stat"><strong>{insights.drivers.online || 0}</strong><span>Drivers online</span></div>
                  <div className="stat"><strong>{insights.parcels.completed || 0}/{insights.parcels.total}</strong><span>Parcels done</span></div>
                  <div className="stat"><strong>{insights.callbacks.queued || 0}</strong><span>Callbacks queued</span></div>
                </div>
                <h3>Advice — possible actions, you decide</h3>
                <ul>{insights.advice.map((a: string, i: number) => <li key={i}>{a}</li>)}</ul>
                <p className="muted">Deterministic counts from D1 records, not model-generated. Safety samples: {insights.safety.samples}, possible high-speed: {insights.safety.possible_high || 0} (review only).</p>
              </>
            )}
          </Section>
        )}

        {tab === 'Audit' && (
          <Section title="Audit log">
            {boot.auditLogs.length === 0 && <Empty title="No audit entries yet" />}
            {boot.auditLogs.map((a) => (
              <div className="row-between list-row" key={a.id}>
                <span><strong>{a.action}</strong> — {a.details}<br /><small>by {a.adminName}</small></span>
                <small>{fmtDate(a.timestamp)}</small>
              </div>
            ))}
          </Section>
        )}
      </div>
    </div>
  );
}
