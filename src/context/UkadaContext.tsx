import React, { createContext, useContext, useState, useEffect, useRef, ReactNode, useCallback } from 'react';
import { Driver, TripBooking, FareRule, ServiceZone, ComplaintTicket, AuditLog, VehicleType, DriverStatus, InAppVoiceCall, DriverApplication, LocationLandmark } from '../types';
import { INITIAL_LANDMARKS, INITIAL_FARE_RULES, INITIAL_SERVICE_ZONES, INITIAL_DRIVERS, INITIAL_TRIPS } from '../data/mockData';
import { api, compressImage } from '../lib/api';

export interface AuthUser { id: string; name: string; email: string; phone: string; role: 'passenger'|'driver'|'admin'|'super_admin'; avatar?: string; mustChangePassword?: boolean; autoShareNight?: boolean }
type View = 'home'|'passenger'|'driver'|'admin'|'simulator'|'driver-job';
interface Ctx {
  isSupabaseConfigured: boolean; backendConnected: boolean; user: AuthUser|null; authOpen: boolean; setAuthOpen:(v:boolean)=>void;
  login:(id:string,pw:string)=>Promise<void>; register:(d:any)=>Promise<void>; logout:()=>Promise<void>;
  superSetup:(d:any)=>Promise<void>; changePassword:(c:string,n:string)=>Promise<void>; uploadPicture:(f:File|null)=>Promise<void>;
  activeView: View; setActiveView:(v:View)=>void;
  passengerProfile:{id:string;name:string;phone:string}; setPassengerProfile:(p:any)=>void;
  activeDriverId:string; setActiveDriverId:(id:string)=>void; currentDriver:Driver|undefined;
  trips:TripBooking[]; activeTrip:TripBooking|undefined; incomingTripForDriver:TripBooking|undefined;
  drivers:Driver[]; fareRules:FareRule[]; serviceZones:ServiceZone[]; complaints:ComplaintTicket[]; auditLogs:AuditLog[];
  landmarks:LocationLandmark[]; driverApplications:DriverApplication[]; wallet:any[]; users:any[]; insights:any;
  demoTrips:TripBooking[]; demoDrivers:Driver[]; error:string; refresh:()=>Promise<void>;
  savedPlaces:any[]; trustedContacts:any[]; recentDestinations:any[]; fareOffers:any[];
  payoutRequests:any[]; callbackRequests:any[]; safetyEvents:any[]; walletBalance:number; whatsappBookingNumber:string;
  apiAct:(path:string,body?:any)=>Promise<any>; bookWithOptions:(data:any)=>Promise<any>;
  requestRide:(p:string,d:string,v:VehicleType,cp?:string,cd?:string)=>TripBooking;
  cancelTrip:(id:string,r:string)=>void; rateTrip:(id:string,r:number,f:string)=>void;
  submitComplaint:(c:ComplaintTicket['category'],m:string,t?:string,r?:'passenger'|'driver')=>void;
  acceptRide:(id:string)=>void; rejectRide:(id:string)=>void; markArrivedAtPickup:(id:string)=>void;
  startTrip:(id:string,pin?:string)=>void; completeTrip:(id:string,f?:number)=>void; toggleDriverOnline:(id:string)=>void;
  updateDriverGps:(id:string,lat:number,lng:number)=>void;
  assignManualDispatch:(t:string,d:string,f:number,a:string)=>void;
  registerDriver:(d:Omit<Driver,'id'|'rating'|'totalTrips'|'approvalDate'>)=>Driver;
  submitDriverApplication:(d:Omit<DriverApplication,'id'|'status'|'createdAt'>)=>void;
  approveDriverApplication:(id:string)=>void; rejectDriverApplication:(id:string,r?:string)=>void;
  updateDriverStatus:(id:string,s:DriverStatus,r:string,a:string)=>void; updateFareRule:(r:FareRule)=>void;
  updateComplaintStatus:(id:string,s:ComplaintTicket['status'],n?:string)=>void; toggleServiceZone:(id:string)=>void;
  simulateIncomingRequest:(v?:VehicleType)=>void; fastForwardTrip:(id:string)=>void; resetAllData:()=>void;
  sendMessage:(tripId:string,body:string)=>Promise<any[]>; loadMessages:(tripId:string)=>Promise<any[]>;
  activeCall:InAppVoiceCall|null;
  startInAppCall:(p?:{targetDriver?:Driver;targetPassenger?:{name:string;phone:string};tripId?:string;callerRole?:'passenger'|'driver'})=>void;
  answerCall:()=>void; declineCall:()=>void; endCall:()=>void; toggleCallMute:()=>void; toggleCallSpeaker:()=>void;
  toggleCallMinimized:()=>void; sendCallQuickVoiceMessage:(t:string)=>void;
}
const C = createContext<Ctx|undefined>(undefined);
export const UkadaProvider: React.FC<{children:ReactNode}> = ({children}) => {
  const [activeView,setActiveView]=useState<View>('home');
  const [user,setUser]=useState<AuthUser|null>(null);
  const [authOpen,setAuthOpen]=useState(false);
  const [backendConnected,setBackendConnected]=useState(false);
  const [error,setError]=useState('');
  const [passengerProfile,setPassengerProfile]=useState({id:'',name:'Guest',phone:''});
  const [activeDriverId,setActiveDriverId]=useState('');
  const [trips,setTrips]=useState<TripBooking[]>([]);
  const [drivers,setDrivers]=useState<Driver[]>([]);
  const [fareRules,setFareRules]=useState<FareRule[]>(INITIAL_FARE_RULES);
  const [serviceZones,setServiceZones]=useState<ServiceZone[]>(INITIAL_SERVICE_ZONES);
  const [landmarks,setLandmarks]=useState<LocationLandmark[]>(INITIAL_LANDMARKS);
  const [complaints,setComplaints]=useState<ComplaintTicket[]>([]);
  const [auditLogs,setAuditLogs]=useState<AuditLog[]>([]);
  const [driverApplications,setDriverApplications]=useState<DriverApplication[]>([]);
  const [wallet,setWallet]=useState<any[]>([]); const [users,setUsers]=useState<any[]>([]); const [insights,setInsights]=useState<any>(null);
  const [savedPlaces,setSavedPlaces]=useState<any[]>([]); const [trustedContacts,setTrustedContacts]=useState<any[]>([]);
  const [recentDestinations,setRecentDestinations]=useState<any[]>([]); const [fareOffers,setFareOffers]=useState<any[]>([]);
  const [payoutRequests,setPayoutRequests]=useState<any[]>([]); const [callbackRequests,setCallbackRequests]=useState<any[]>([]);
  const [safetyEvents,setSafetyEvents]=useState<any[]>([]); const [walletBalance,setWalletBalance]=useState(0);
  const [whatsappBookingNumber,setWhatsappBookingNumber]=useState('');
  const [activeCall,setActiveCall]=useState<InAppVoiceCall|null>(null);
  const callTimer=useRef<any>(null);

  const apply=useCallback((b:any)=>{
    if(!b) return; setBackendConnected(true);
    if(b.user!==undefined){ setUser(b.user); if(b.user) setPassengerProfile({id:b.user.id,name:b.user.name,phone:b.user.phone||''}); }
    if(b.trips) setTrips(b.trips); if(b.drivers) setDrivers(b.drivers);
    if(b.fareRules?.length) setFareRules(b.fareRules); if(b.serviceZones?.length) setServiceZones(b.serviceZones);
    if(b.landmarks?.length) setLandmarks(b.landmarks); if(b.complaints) setComplaints(b.complaints);
    if(b.auditLogs) setAuditLogs(b.auditLogs); if(b.driverApplications) setDriverApplications(b.driverApplications);
    if(b.wallet) setWallet(b.wallet); if(b.users) setUsers(b.users);
    if(b.savedPlaces) setSavedPlaces(b.savedPlaces); if(b.trustedContacts) setTrustedContacts(b.trustedContacts);
    if(b.recentDestinations) setRecentDestinations(b.recentDestinations); if(b.fareOffers) setFareOffers(b.fareOffers);
    if(b.payoutRequests) setPayoutRequests(b.payoutRequests); if(b.callbackRequests) setCallbackRequests(b.callbackRequests);
    if(b.safetyEvents) setSafetyEvents(b.safetyEvents); if(b.walletBalance!==undefined) setWalletBalance(b.walletBalance);
    if(b.whatsappBookingNumber!==undefined) setWhatsappBookingNumber(b.whatsappBookingNumber);
  },[]);
  const refresh=useCallback(async()=>{ try{ apply(await api('/bootstrap')); setError(''); }catch(e:any){ setBackendConnected(false); setError(e.message); } },[apply]);
  useEffect(()=>{ refresh(); const t=setInterval(refresh,8000); return ()=>clearInterval(t); },[refresh]);
  useEffect(()=>{ if(user && ['admin','super_admin'].includes(user.role)) api('/admin/insights').then(d=>setInsights(d.insights)).catch(()=>{}); },[user,trips.length]);
  useEffect(()=>{ const mine=drivers.find((d:any)=>d.userId===user?.id); if(mine) setActiveDriverId(mine.id); },[drivers,user]);

  const act=useCallback(async(fn:()=>Promise<any>)=>{ try{ const d=await fn(); if(d?.bootstrap) apply(d.bootstrap); else await refresh(); setError(''); return d; }catch(e:any){ setError(e.message); if(/sign in/i.test(e.message)) setAuthOpen(true); } },[apply,refresh]);
  const login=async(identifier:string,password:string)=>{ const d=await api('/auth/login',{identifier,password}); apply(d.bootstrap); setAuthOpen(false); };
  const register=async(data:any)=>{ const d=await api('/auth/register',data); apply(d.bootstrap); setAuthOpen(false); };
  const superSetup=async(data:any)=>{ await api('/super/setup',data); await refresh(); setAuthOpen(false); setActiveView('admin'); };
  const logout=async()=>{ await api('/auth/logout',{}); setUser(null); setTrips([]); await refresh(); setActiveView('home'); };
  const changePassword=async(currentPassword:string,newPassword:string)=>{ await api('/auth/change-password',{currentPassword,newPassword}); await refresh(); };
  const uploadPicture=async(file:File|null)=>{ const image=file?await compressImage(file):null; const d=await api('/profile-picture',{image,target:'self'}); apply(d.bootstrap); };

  const currentDriver=drivers.find(d=>d.id===activeDriverId) || drivers.find((d:any)=>d.userId===user?.id);
  const activeTrip=trips.find(t=>t.passengerId===user?.id && !['completed','cancelled'].includes(t.status)) || trips.find(t=>!['completed','cancelled'].includes(t.status));
  const incomingTripForDriver=trips.find(t=>['searching','manual_dispatch'].includes(t.status) && t.fareMode!=='propose' && (!t.scheduledAt || new Date(t.scheduledAt)<=new Date()) && (!currentDriver || t.vehicleType===currentDriver.vehicleType) && (!t.femaleDriverPreferred || (currentDriver as any)?.gender==='female'));

  const requestRide=(pickupId:string,destinationId:string,vehicleType:VehicleType,customPickupName?:string,customDestName?:string):TripBooking=>{
    const p=landmarks.find(l=>l.id===pickupId)||landmarks[0]; const d=landmarks.find(l=>l.id===destinationId)||landmarks[1];
    const placeholder:TripBooking={id:'pending',passengerId:user?.id||'',passengerName:user?.name||'Guest',passengerPhone:user?.phone||'',vehicleType,pickupName:customPickupName||p.name,pickupLat:p.lat,pickupLng:p.lng,destinationName:customDestName||d.name,destinationLat:d.lat,destinationLng:d.lng,distanceKm:1,durationMins:5,estimatedFare:vehicleType==='okada'?250:400,finalFare:vehicleType==='okada'?250:400,status:'searching',dispatchMethod:'auto',createdAt:new Date().toISOString(),paymentStatus:'pending'};
    if(!user){ setAuthOpen(true); return placeholder; }
    act(()=>api('/trips',{vehicleType,pickupName:placeholder.pickupName,pickupLat:p.lat,pickupLng:p.lng,destinationName:placeholder.destinationName,destinationLat:d.lat,destinationLng:d.lng}));
    return placeholder;
  };
  const tripAct=(id:string,a:string,body:any={})=>act(()=>api(`/trips/${id}/${a}`,body));
  const startInAppCall=(params:any={})=>{
    const drv=params.targetDriver||activeTrip?.assignedDriver;
    setActiveCall({id:`call-${Date.now()}`,tripId:params.tripId||activeTrip?.id,callerRole:params.callerRole||(user?.role==='driver'?'driver':'passenger'),callerName:user?.name||'UKADA user',receiverRole:params.callerRole==='driver'?'passenger':'driver',receiverName:drv?.fullName||params.targetPassenger?.name||'UKADA Control',receiverPhone:drv?.phone||params.targetPassenger?.phone,receiverPhoto:drv?.photoUrl||'',receiverCode:drv?.driverCode,vehicleInfo:drv?`${drv.vehicleModel} ${drv.vehicleColor}`:undefined,vehiclePlate:drv?.vehicleReg,status:'outgoing_ringing',durationSeconds:0,isMuted:false,isSpeakerOn:false});
    if(params.tripId||activeTrip?.id) api(`/trips/${params.tripId||activeTrip?.id}/call-signals`,{kind:'ring',payload:{}}).catch(()=>{});
    // Honest state: ringing until other party answers via signal polling; no fake connected voice.
    callTimer.current=setInterval(async()=>{ const tid=params.tripId||activeTrip?.id; if(!tid) return;
      try{ const d=await api(`/trips/${tid}/call-signals`); const ans=d.items?.find((s:any)=>s.kind==='answer'&&s.sender_id!==user?.id);
        if(ans) setActiveCall(c=>c?{...c,status:'connected',durationSeconds:c.durationSeconds+1}:c);
      }catch{} },3000);
  };
  const endCall=()=>{ if(callTimer.current) clearInterval(callTimer.current);
    if(activeCall?.tripId) api(`/trips/${activeCall.tripId}/call-signals`,{kind:'end',payload:{}}).catch(()=>{});
    setActiveCall(c=>c?{...c,status:'ended'}:null); setTimeout(()=>setActiveCall(null),800); };

  const value:Ctx={
    isSupabaseConfigured:backendConnected, backendConnected, user, authOpen, setAuthOpen, login, register, logout, superSetup, changePassword, uploadPicture,
    activeView,setActiveView,passengerProfile,setPassengerProfile,activeDriverId,setActiveDriverId,currentDriver,
    trips,activeTrip,incomingTripForDriver,drivers,fareRules,serviceZones,complaints,auditLogs,landmarks,driverApplications,wallet,users,insights,
    demoTrips:INITIAL_TRIPS,demoDrivers:INITIAL_DRIVERS,error,refresh,requestRide,
    savedPlaces,trustedContacts,recentDestinations,fareOffers,payoutRequests,callbackRequests,safetyEvents,walletBalance,whatsappBookingNumber,
    apiAct:(path,body)=>act(()=>api(path,body)), bookWithOptions:(data)=>act(()=>api('/trips',data)),
    cancelTrip:(id,r)=>tripAct(id,'cancel',{reason:r}), rateTrip:(id,r,f)=>tripAct(id,'rate',{rating:r,feedback:f}),
    submitComplaint:(category,message,tripId)=>act(()=>api('/complaints',{category,message,tripId})),
    acceptRide:id=>tripAct(id,'accept'), rejectRide:id=>tripAct(id,'decline'), markArrivedAtPickup:id=>tripAct(id,'arrived'),
    startTrip:(id,pin)=>tripAct(id,'start',{pin}), completeTrip:(id,f)=>tripAct(id,'complete',{finalFare:f}),
    toggleDriverOnline:(id)=>{ const d=drivers.find(x=>x.id===id); const go=d?.availability!=='online';
      const helmetConfirmed=go ? window.confirm('Helmet checklist: rider helmet on, passenger helmet ready, straps checked?') : false;
      if(go && !helmetConfirmed) return;
      const send=(lat?:number,lng?:number)=>act(()=>api('/driver/availability',{driverId:id,availability:go?'online':'offline',lat,lng,helmetConfirmed}));
      if(go&&navigator.geolocation) navigator.geolocation.getCurrentPosition(p=>send(p.coords.latitude,p.coords.longitude),()=>send(),{timeout:4000}); else send(); },
    updateDriverGps:(id,lat,lng)=>{ setDrivers(ds=>ds.map(d=>d.id===id?{...d,currentLat:lat,currentLng:lng}:d)); api('/driver/location',{lat,lng}).catch(()=>{}); },
    assignManualDispatch:(t,d,f)=>tripAct(t,'assign',{driverId:d,agreedFare:f}),
    registerDriver:(data)=>{ act(()=>api('/admin/drivers',data)); return {...data,id:'pending',rating:0,totalTrips:0,approvalDate:''} as Driver; },
    submitDriverApplication:(data)=>act(()=>api('/driver-applications',data)),
    approveDriverApplication:id=>act(()=>api(`/driver-applications/${id}/approve`,{})),
    rejectDriverApplication:(id,r)=>act(()=>api(`/driver-applications/${id}/reject`,{reason:r})),
    updateDriverStatus:(id,s,r)=>act(()=>api(`/admin/drivers/${id}/status`,{status:s,reason:r})),
    updateFareRule:r=>act(()=>api('/admin/fare-rules',r)),
    updateComplaintStatus:(id,s,n)=>act(()=>api(`/complaints/${id}/status`,{status:s,resolutionNotes:n})),
    toggleServiceZone:id=>act(()=>api('/admin/zones/toggle',{id})),
    simulateIncomingRequest:()=>{ setActiveView('passenger'); if(!user) setAuthOpen(true); }, fastForwardTrip:()=>{}, resetAllData:()=>{},
    sendMessage:async(tripId,body)=>{ await api(`/trips/${tripId}/messages`,{body}); return (await api(`/trips/${tripId}/messages`)).items; },
    loadMessages:async(tripId)=>(await api(`/trips/${tripId}/messages`)).items,
    activeCall,startInAppCall,
    answerCall:()=>{ if(activeCall?.tripId) api(`/trips/${activeCall.tripId}/call-signals`,{kind:'answer',payload:{}}).catch(()=>{}); setActiveCall(c=>c?{...c,status:'connected'}:c); },
    declineCall:endCall,endCall,
    toggleCallMute:()=>setActiveCall(c=>c?{...c,isMuted:!c.isMuted}:c),
    toggleCallSpeaker:()=>setActiveCall(c=>c?{...c,isSpeakerOn:!c.isSpeakerOn}:c),
    toggleCallMinimized:()=>setActiveCall(c=>c?{...c,isMinimized:!c.isMinimized}:c),
    sendCallQuickVoiceMessage:(text)=>{ if(activeTrip) act(()=>api(`/trips/${activeTrip.id}/messages`,{body:text})); },
  };
  return <C.Provider value={value}>{children}</C.Provider>;
};
export const useUkada=()=>{ const c=useContext(C); if(!c) throw new Error('useUkada must be used within a UkadaProvider'); return c; };
