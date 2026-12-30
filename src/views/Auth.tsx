import { useEffect, useState } from 'react';
import { api, compressImage, type Bootstrap } from '../lib/api';
import { Btn, Field, Section } from '../components/ui';
import type { Ctx } from '../components/TripCard';

export default function Auth({ ctx, setBoot }: { ctx: Ctx; setBoot: (b: Bootstrap) => void }) {
  const [mode, setMode] = useState<'login' | 'passenger' | 'driver' | 'super'>('login');
  const [f, setF] = useState<any>({ vehicleType: 'okada', driverMode: 'app' });
  const [busy, setBusy] = useState(false);
  const [superAvailable, setSuperAvailable] = useState(false);
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  useEffect(() => { api('/super/status').then((d) => setSuperAvailable(!!d.setupAvailable)).catch(() => {}); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      let data: any;
      if (mode === 'login') data = await api('/auth/login', { identifier: f.identifier, password: f.password });
      else if (mode === 'super') data = await api('/super/setup', f);
      else data = await api('/auth/register', { ...f, role: mode });
      if (data.bootstrap) setBoot(data.bootstrap);
      ctx.toast(mode === 'driver' ? 'Driver account created. Control must approve you before you can go online.' : 'Welcome to UKADA.');
      ctx.go(data.user?.role === 'driver' ? 'drive' : ['admin', 'super_admin'].includes(data.user?.role) ? 'control' : 'ride');
    } catch (err: any) { ctx.toast(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="narrow">
      <Section title={mode === 'login' ? 'Sign in' : mode === 'super' ? 'Super Admin setup' : mode === 'driver' ? 'Become a driver' : 'Create passenger account'}>
        <div className="seg" role="tablist" aria-label="Account type">
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Sign in</button>
          <button type="button" className={mode === 'passenger' ? 'on' : ''} onClick={() => setMode('passenger')}>Passenger</button>
          <button type="button" className={mode === 'driver' ? 'on' : ''} onClick={() => setMode('driver')}>Driver</button>
        </div>
        <form onSubmit={submit} className="form">
          {mode !== 'login' && <Field label="Full name"><input required value={f.name || ''} onChange={(e) => set('name', e.target.value)} autoComplete="name" /></Field>}
          {mode === 'login'
            ? <Field label="Email or phone"><input required value={f.identifier || ''} onChange={(e) => set('identifier', e.target.value)} autoComplete="username" /></Field>
            : <div className="grid2">
                <Field label="Email"><input type="email" value={f.email || ''} onChange={(e) => set('email', e.target.value)} autoComplete="email" /></Field>
                <Field label="Phone"><input value={f.phone || ''} onChange={(e) => set('phone', e.target.value)} inputMode="tel" autoComplete="tel" /></Field>
              </div>}
          {mode === 'super' && <Field label="Setup token"><input required value={f.token || ''} onChange={(e) => set('token', e.target.value)} /></Field>}
          <Field label="Password" hint={mode === 'login' ? undefined : 'At least 8 characters'}>
            <input type="password" required minLength={mode === 'super' ? 10 : 8} value={f.password || ''} onChange={(e) => set('password', e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          </Field>
          {mode === 'driver' && (
            <>
              <div className="grid2">
                <Field label="Vehicle">
                  <select value={f.vehicleType} onChange={(e) => set('vehicleType', e.target.value)}>
                    <option value="okada">Okada</option><option value="keke">Keke</option>
                  </select>
                </Field>
                <Field label="Plate number"><input required value={f.vehicleReg || ''} onChange={(e) => set('vehicleReg', e.target.value)} placeholder="AKW-123-UK" /></Field>
                <Field label="Vehicle model"><input value={f.vehicleModel || ''} onChange={(e) => set('vehicleModel', e.target.value)} placeholder="Bajaj Boxer" /></Field>
                <Field label="Service zone"><input value={f.serviceZone || ''} onChange={(e) => set('serviceZone', e.target.value)} placeholder="Ukana Central Zone" /></Field>
                <Field label="Gender (optional, for female-driver requests)">
                  <select value={f.gender || ''} onChange={(e) => set('gender', e.target.value)}>
                    <option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option>
                  </select>
                </Field>
                <Field label="Licence expiry"><input type="date" value={f.licenceExpiry || ''} onChange={(e) => set('licenceExpiry', e.target.value)} /></Field>
                <Field label="Insurance expiry"><input type="date" value={f.insuranceExpiry || ''} onChange={(e) => set('insuranceExpiry', e.target.value)} /></Field>
                <Field label="Vehicle papers expiry"><input type="date" value={f.vehiclePapersExpiry || ''} onChange={(e) => set('vehiclePapersExpiry', e.target.value)} /></Field>
              </div>
              <p className="muted">Control verifies your details before approval. Bring licence, vehicle papers and helmets for inspection.</p>
            </>
          )}
          <Btn type="submit" disabled={busy} className="btn btn-primary btn-big">
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'super' ? 'Create Super Admin' : mode === 'driver' ? 'Apply as driver' : 'Create account'}
          </Btn>
        </form>
        {superAvailable && mode !== 'super' && (
          <button type="button" className="link-btn" onClick={() => setMode('super')}>Super Admin setup</button>
        )}
      </Section>
    </div>
  );
}

export function Account({ ctx, refresh }: { ctx: Ctx; refresh: () => void }) {
  const user = ctx.boot.user!;
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const upload = async (file?: File) => {
    if (!file) return;
    try { await ctx.act('/profile-picture', { image: await compressImage(file) }, 'Profile picture updated.'); }
    catch (e: any) { ctx.toast(e.message); }
  };
  return (
    <div className="narrow">
      <Section title="Your account">
        <p><strong>{user.name}</strong><br /><span className="muted">{user.email || user.phone} · {user.role.replace('_', ' ')}</span></p>
        {user.mustChangePassword && <p className="notice">Please choose a new password now.</p>}
        <Field label="Profile picture">
          <input type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0])} />
        </Field>
        <div className="row">
          <Btn variant="ghost" onClick={() => ctx.act('/profile-picture', { image: null }, 'Picture removed.')}>Remove picture</Btn>
        </div>
      </Section>
      <Section title="Change password">
        <form className="form" onSubmit={async (e) => { e.preventDefault(); await ctx.act('/auth/change-password', pw, 'Password changed.'); refresh(); }}>
          <Field label="Current password"><input type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
          <Field label="New password"><input type="password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
          <Btn type="submit">Change password</Btn>
        </form>
      </Section>
      <Btn variant="danger" onClick={async () => { await ctx.act('/auth/logout', {}, 'Signed out.'); ctx.go('home'); }}>Sign out</Btn>
    </div>
  );
}
