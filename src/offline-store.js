// Private account-scoped browser data. Never store tokens here. A pending operation is
// intentionally retained until the server confirms it or the user explicitly discards it.
const DB='masroof-v5-private-sync';
const open=()=>new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{for(const s of ['pending','offline'])if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Storage blocked'));});
async function transaction(store,mode,work){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),s=tx.objectStore(store);let value;tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Storage transaction aborted'));try{work(s,v=>{value=v;});}catch(e){tx.abort();reject(e);}});}finally{db.close();}}
export const readPending=userId=>transaction('pending','readonly',(s,done)=>{const r=s.get(userId);r.onsuccess=()=>done(r.result||null);});
export const addPending=(userId,request)=>transaction('pending','readwrite',(s,done)=>{if(!validPending(userId,request))throw Error('Invalid pending request');const r=s.add(request,userId);r.onsuccess=()=>done(request);});
export const removePending=(userId,opId)=>transaction('pending','readwrite',(s,done)=>{const r=s.get(userId);r.onsuccess=()=>{if(r.result?.p_operation_id===opId){s.delete(userId);done(true);}else done(false);};});
export const readOffline=userId=>transaction('offline','readonly',(s,done)=>{const r=s.get(userId);r.onsuccess=()=>done(r.result||null);});
export const setOffline=(userId,payload)=>transaction('offline','readwrite',(s,done)=>{if(payload?.user_id!==userId)throw Error('Account mismatch');s.put({payload,savedAt:Date.now()},userId);done(true);});
export const clearOffline=userId=>transaction('offline','readwrite',(s,done)=>{s.delete(userId);done(true);});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function validPending(userId,r){return Boolean(uuid.test(userId)&&r?.p_expected_user_id===userId&&uuid.test(r.p_operation_id)&&/^[a-f0-9]{64}$/.test(r.p_revision)&&typeof r.p_action==='string'&&r.p_data&&typeof r.p_data==='object'&&!Array.isArray(r.p_data));}
// Network failures have an unknown outcome. Never rewrite the operation ID or revision.
export const isDefiniteRejection=code=>['40001','22023','23505','23503','23514','23502','22P02','P0002','42501','22003','22007','22008'].includes(code);
