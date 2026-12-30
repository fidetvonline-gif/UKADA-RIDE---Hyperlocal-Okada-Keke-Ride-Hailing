export interface Place { id?: string; name: string; area?: string; lat: number; lng: number; type?: string }
export interface FareRule { vehicleType: string; baseFare: number; perKmRate: number; minFare: number; cancelFee: number }
export const FALLBACK_LANDMARKS: Place[];
export const FALLBACK_FARES: FareRule[];
export function haversineKm(a: number, b: number, c: number, d: number): number;
export function routeKm(points: Place[]): number;
export function routeGeoJSON(points: (Place & { kind?: string })[]): { type: string; features: any[] };
export function estimateFare(rule: FareRule | undefined, km: number, surcharge?: number): number;
export function surchargeFor(draft: any): number;
export function proposeBounds(rule: FareRule | undefined, estimate: number): { min: number; max: number };
export function naira(n: number): string;
export const ACTIVE_STATUSES: string[];
export function statusLabel(s: string): string;
export function validateDraft(draft: any): string;
