import type { FareRule, Place } from './logic.mjs';

export type Role = 'passenger' | 'driver' | 'admin' | 'super_admin';
export interface User { id: string; name: string; email: string; phone: string; role: Role; avatar?: string; mustChangePassword?: boolean; autoShareNight?: boolean }
export interface Driver {
  id: string; userId?: string; fullName: string; phone: string; photoUrl?: string; driverCode: string;
  driverMode: string; vehicleType: 'okada' | 'keke'; vehicleReg: string; vehicleColor: string; vehicleModel: string;
  status: string; availability: string; rating: number; totalTrips: number; serviceZones: string[];
  currentLat: number; currentLng: number; gender?: string; safetyScore: number | null; safetySamples: number;
  helmetConfirmedAt?: string; licenceExpiry?: string; insuranceExpiry?: string; vehiclePapersExpiry?: string;
  documentStates?: Record<string, string>;
}
export interface Trip {
  id: string; passengerId: string; passengerName: string; passengerPhone: string; vehicleType: 'okada' | 'keke';
  pickupName: string; pickupLat: number; pickupLng: number; destinationName: string; destinationLat: number; destinationLng: number;
  distanceKm: number; durationMins: number; estimatedFare: number; finalFare: number; status: string;
  driverId?: string; assignedDriver?: Driver; dispatchMethod: string; createdAt: string; scheduledAt?: string;
  tripType: 'ride' | 'parcel'; fareMode: 'fixed' | 'propose'; proposedFare?: number; ridePin?: string;
  shareToken?: string; stops: Place[]; femaleDriverPreferred: boolean; luggage: boolean; extraPassengers: number; surcharge: number;
  recipientName?: string; recipientPhone?: string; parcelSize?: string; parcelDescription?: string; recipientPin?: string;
  parcelPhoto?: string; deliveredAt?: string; bookingChannel: string; paymentStatus: string;
  passengerRating?: number; passengerFeedback?: string; cancelReason?: string;
}
export interface Bootstrap {
  user: User | null; landmarks: Place[]; fareRules: FareRule[];
  serviceZones: { id: string; name: string; description: string; active: boolean; centerLat: number; centerLng: number; radiusKm: number }[];
  drivers: Driver[]; trips: Trip[];
  complaints: any[]; driverApplications: any[]; auditLogs: any[]; wallet: any[]; walletBalance: number; users: any[];
  savedPlaces: { id: string; label: string; name: string; lat: number; lng: number }[];
  trustedContacts: { id: string; name: string; phone: string }[];
  recentDestinations: { name: string; lat: number; lng: number }[];
  fareOffers: any[]; payoutRequests: any[]; callbackRequests: any[]; safetyEvents: any[];
  whatsappBookingNumber: string;
}
export const emptyBootstrap: Bootstrap = {
  user: null, landmarks: [], fareRules: [], serviceZones: [], drivers: [], trips: [], complaints: [],
  driverApplications: [], auditLogs: [], wallet: [], walletBalance: 0, users: [], savedPlaces: [],
  trustedContacts: [], recentDestinations: [], fareOffers: [], payoutRequests: [], callbackRequests: [],
  safetyEvents: [], whatsappBookingNumber: '',
};

export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json' },
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data as T;
}

export async function compressImage(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const size = Math.min(256, bmp.width, bmp.height);
  const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const s = Math.min(bmp.width, bmp.height);
  ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
  let q = 0.82, out = canvas.toDataURL('image/jpeg', q);
  while (out.length > 80000 && q > 0.35) { q -= 0.12; out = canvas.toDataURL('image/jpeg', q); }
  return out;
}
export const fmtDate = (v?: string) => (v ? new Date(v.replace(' ', 'T') + (v.includes('Z') || v.includes('+') ? '' : 'Z')).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
