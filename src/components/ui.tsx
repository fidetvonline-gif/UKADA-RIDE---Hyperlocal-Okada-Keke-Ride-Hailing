import React from 'react';
import { statusLabel } from '../lib/logic.mjs';

export const Btn = ({ children, variant = 'primary', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'soft' }) => (
  <button type="button" className={`btn btn-${variant}`} {...rest}>{children}</button>
);
export const Field = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
);
export const Empty = ({ title, body }: { title: string; body?: string }) => (
  <div className="empty"><strong>{title}</strong>{body && <p>{body}</p>}</div>
);
export const Badge = ({ status }: { status: string }) => {
  const tone = status === 'completed' ? 'present' : status === 'cancelled' || status === 'no_driver_found' ? 'absent'
    : ['searching', 'requested', 'manual_dispatch', 'pending', 'queued'].includes(status) ? 'late' : 'brand';
  return <span className={`badge badge-${tone}`}>{statusLabel(status) === status ? status.replace(/_/g, ' ') : statusLabel(status)}</span>;
};
export const Avatar = ({ name, src, size = 44 }: { name: string; src?: string; size?: number }) =>
  src ? <img className="avatar" style={{ width: size, height: size }} src={src} alt={name} />
    : <span className="avatar avatar-fallback" style={{ width: size, height: size }} aria-hidden>{name.split(' ').map((x) => x[0]).slice(0, 2).join('')}</span>;
export const Section = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <section className="card"><div className="card-head"><h2>{title}</h2>{action}</div>{children}</section>
);
