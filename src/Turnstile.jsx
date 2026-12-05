import React, {useEffect,useRef,useState} from 'react';
let loading;
function loadScript(){
 if(window.turnstile)return Promise.resolve(window.turnstile);
 if(!loading)loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
  const timer=setTimeout(()=>fail(),20000);
  function fail(){clearTimeout(timer);script.remove();loading=undefined;reject(Error('Turnstile unavailable'));}
  script.onload=()=>{clearTimeout(timer);if(window.turnstile)resolve(window.turnstile);else fail();};script.onerror=fail;document.head.appendChild(script);
 });
 return loading;
}
export default function Turnstile({siteKey,onToken}){
 const node=useRef(null),callback=useRef(onToken);callback.current=onToken;
 const [failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let alive=true,widget,api;setFailed(false);callback.current('');
  if(!siteKey){setFailed(true);return;}
  loadScript().then(t=>{if(!alive)return;api=t;widget=t.render(node.current,{sitekey:siteKey,theme:'light',size:node.current.clientWidth<300?'compact':'flexible',language:'ar',appearance:'interaction-only',callback:token=>{if(alive){setFailed(false);callback.current(token);}},'expired-callback':()=>{if(alive)callback.current('');},'error-callback':()=>{if(alive){callback.current('');setFailed(true);}},'timeout-callback':()=>{if(alive){callback.current('');setFailed(true);}}});}).catch(()=>{if(alive)setFailed(true);});
  return()=>{alive=false;if(widget!=null)api.remove(widget);};
 },[siteKey,attempt]);
 return <div className="auth-captcha"><div ref={node} className="auth-captcha-slot"/>{failed&&<><p role="alert">تعذر التحقق من الحماية. تأكد من الاتصال وحاول مرة أخرى.</p><button type="button" className="auth-link" onClick={()=>setAttempt(a=>a+1)}>إعادة المحاولة</button></>}</div>;
}
