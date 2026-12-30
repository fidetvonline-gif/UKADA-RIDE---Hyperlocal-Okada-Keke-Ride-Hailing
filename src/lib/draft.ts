import type { Place } from './logic.mjs';
export interface Draft {
  pickup: Place; destination: Place; vehicleType: 'okada' | 'keke';
  tripType: 'ride' | 'parcel'; fareMode: 'fixed' | 'propose'; proposedFare: number;
  scheduledAt: string; stops: Place[]; femaleDriverPreferred: boolean;
  luggage: boolean; extraPassengers: number;
  recipientName: string; recipientPhone: string; parcelSize: 'small' | 'medium' | 'large'; parcelDescription: string;
  callbackPhone: string; passengerName: string; passengerPhone: string; bookingChannel: 'app' | 'phone' | 'whatsapp';
}
export const newDraft = (pickup: Place, destination: Place): Draft => ({
  pickup, destination, vehicleType: 'okada', tripType: 'ride', fareMode: 'fixed', proposedFare: 0,
  scheduledAt: '', stops: [], femaleDriverPreferred: false, luggage: false, extraPassengers: 0,
  recipientName: '', recipientPhone: '', parcelSize: 'small', parcelDescription: '',
  callbackPhone: '', passengerName: '', passengerPhone: '', bookingChannel: 'app',
});
