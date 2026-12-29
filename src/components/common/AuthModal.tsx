import React, { useState } from 'react';
import { useUkada } from '../../context/UkadaContext';
import { X } from 'lucide-react';

export const AuthModal: React.FC = () => {
  const { authOpen, setAuthOpen, login, register, superSetup, user, logout, uploadPicture, changePassword } = useUkada();
  const [mode, setMode] = useState<'login'|'register'|'super'|'profile'>('login');
  const [f, setF] = useState<any>({ role: 'passenger', vehicleType: 'okada' });
  const [msg, setMsg] = useState('');
  if (!authOpen) return null;
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    setMsg('');
    try {
      if (mode === 'login') await login(f.identifier, f.password);
      else if (mode === 'register') await register(f);
      else if (mode === 'super') await superSetup({ name: f.name, email: f.email || 'fidetvonline@gmail.com', password: f.password, token: f.token });
      else if (mode === 'profile') { await changePassword(f.currentPassword, f.newPassword); setMsg('Password changed.'); }
    } catch (e: any) { setMsg(e.message); }
  };
  const input = "w-full border border-subtle rounded-md px-3 py-2.5 text-sm bg-surface text-ink";
  return (
    <div className="fixed inset-0 z-[80] bg-black/40 flex items-end sm:items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="UKADA account">
      <div className="bg-surface rounded-md border border-subtle w-full max-w-md p-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-ink">{user ? 'Your account' : mode === 'register' ? 'Create account' : mode === 'super' ? 'Super Admin setup' : 'Sign in'}</h2>
          <button aria-label="Close" onClick={() => setAuthOpen(false)} className="p-2 text-secondary"><X className="w-5 h-5" /></button>
        </div>
        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {user.avatar ? <img src={user.avatar} alt="" className="w-14 h-14 rounded-full object-cover" /> : <div className="w-14 h-14 rounded-full bg-brand-soft text-brand flex items-center justify-center font-bold">{user.name.slice(0,1)}</div>}
              <div><p className="font-bold text-ink">{user.name}</p><p className="text-sm text-secondary">{user.role.replace('_',' ')} · {user.email || user.phone}</p></div>
            </div>
            <label className="block text-sm font-semibold text-ink">Profile picture
              <input type="file" accept="image/*" className="mt-1 w-full text-sm" onChange={e => e.target.files?.[0] && uploadPicture(e.target.files[0]).catch(err => setMsg(err.message))} />
            </label>
            {user.avatar && <button className="text-sm text-brand font-semibold" onClick={() => uploadPicture(null)}>Remove picture</button>}
            <div className="space-y-2">
              <input type="password" placeholder="Current password" className={input} onChange={set('currentPassword')} />
              <input type="password" placeholder="New password" className={input} onChange={set('newPassword')} />
              <button className="w-full bg-brand text-brand-text font-bold rounded-md py-2.5" onClick={() => { setMode('profile'); setTimeout(submit, 0); }}>Change password</button>
            </div>
            <button className="w-full border border-subtle rounded-md py-2.5 font-semibold text-ink" onClick={logout}>Sign out</button>
          </div>
        ) : (
          <div className="space-y-3">
            {mode === 'register' && <>
              <input placeholder="Full name" className={input} onChange={set('name')} />
              <select className={input} value={f.role} onChange={set('role')} aria-label="Account type">
                <option value="passenger">Passenger</option><option value="driver">Driver (application reviewed)</option>
              </select>
              {f.role === 'driver' && <>
                <select className={input} value={f.vehicleType} onChange={set('vehicleType')} aria-label="Vehicle"><option value="okada">Okada</option><option value="keke">Keke</option></select>
                <input placeholder="Vehicle plate number" className={input} onChange={set('vehicleReg')} />
                <input placeholder="Vehicle model" className={input} onChange={set('vehicleModel')} />
              </>}
            </>}
            {mode === 'super' && <><input placeholder="Full name" className={input} onChange={set('name')} /><input placeholder="Setup token" className={input} onChange={set('token')} /></>}
            {mode !== 'login' && <input placeholder="Email" type="email" className={input} onChange={set('email')} />}
            {mode === 'register' && <input placeholder="Phone" className={input} onChange={set('phone')} />}
            {mode === 'login' && <input placeholder="Email or phone" className={input} onChange={set('identifier')} />}
            <input placeholder="Password" type="password" className={input} onChange={set('password')} />
            {msg && <p className="text-sm text-absent-text bg-absent-bg rounded-md px-3 py-2" role="alert">{msg}</p>}
            <button className="w-full bg-brand text-brand-text font-bold rounded-md py-2.5" onClick={submit}>
              {mode === 'register' ? 'Create account' : mode === 'super' ? 'Create Super Admin' : 'Sign in'}
            </button>
            <div className="flex justify-between text-sm">
              <button className="text-brand font-semibold" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create account' : 'Sign in'}</button>
              <button className="text-secondary" onClick={() => setMode('super')}>Super Admin setup</button>
            </div>
          </div>
        )}
        {user && msg && <p className="text-sm mt-3 text-secondary" role="status">{msg}</p>}
      </div>
    </div>
  );
};
