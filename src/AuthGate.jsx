import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { supabase } from './supabase.js';
import { authRedirect, canUseSession, normalizeConfirmationCode, isConfirmationCode, isRecoveryCode } from './auth-config.js';
import './auth.css';
import AuthMascot from './AuthMascot.jsx';
import CloudDashboard from './CloudDashboard.jsx';
import { normalizeDisplayName } from './profile.js';
import {clearOffline} from './offline-store.js';
import Turnstile from './Turnstile.jsx';
import { needsCaptcha, showsCaptcha, captchaOptions } from './turnstile-config.js';
const siteKey = (import.meta.env.VITE_TURNSTILE_SITE_KEY || '').trim();
const captchaEnabled = import.meta.env.PROD || Boolean(siteKey);

// Subscribe immediately, including on OAuth/password-recovery redirects.
const recoveryKey = 'masroof-v5-recovery';
const recoveryWindow = 15 * 60 * 1000;
let snapshot = { ready: !supabase, session: null, recovery: false };
const listeners = new Set();
function emit(value) { snapshot = value; listeners.forEach(fn => fn()); }
function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function markRecovery(session) {
  try { sessionStorage.setItem(recoveryKey, JSON.stringify({ userId: session.user.id, until: Date.now() + recoveryWindow })); } catch {}
}
function clearRecovery() { try { sessionStorage.removeItem(recoveryKey); } catch {} }
function isRecovery(session) {
  try {
    const record = JSON.parse(sessionStorage.getItem(recoveryKey) || 'null');
    return Boolean(record && session?.user?.id === record.userId && record.until > Date.now());
  } catch { return false; }
}
function cleanCallback() {
  const url = new URL(window.location.href);
  for (const key of ['auth', 'code', 'error', 'error_code', 'error_description']) url.searchParams.delete(key);
  url.hash = '';
  history.replaceState(null, '', url.pathname + url.search);
}
const callbackUrl = new URL(window.location.href);
const hashParams = new URLSearchParams(callbackUrl.hash.slice(1));
const callbackFailed = callbackUrl.searchParams.has('error') || callbackUrl.searchParams.has('error_code') || hashParams.has('error') || hashParams.has('error_code');
const recoveryRequested = callbackUrl.searchParams.get('auth') === 'recovery';
if (callbackFailed) { clearRecovery(); cleanCallback(); }

if (supabase) supabase.auth.onAuthStateChange((event, session) => {
  // No async calls to Supabase inside this callback. Clear private snapshot on sign-out/switch.
  const previousId=snapshot.session?.user?.id;
  if(previousId&&(event==='SIGNED_OUT'||(session?.user?.id&&session.user.id!==previousId)))clearOffline(previousId).catch(()=>{});
  let recovery = isRecovery(session);
  if (event === 'PASSWORD_RECOVERY' && session?.user?.id) {
    recovery = true;
    markRecovery(session);
    cleanCallback();
  } else if (event === 'SIGNED_OUT' || !session) {
    clearRecovery(); recovery = false;
  }
  emit({ ready: true, session, recovery });
});

const messages = {
  login: 'تعذر تسجيل الدخول. تأكد من البريد وكلمة المرور وتأكيد البريد، ثم حاول مرة أخرى.',
  signup: 'تعذر إنشاء الحساب الآن. تأكد من البيانات أو حاول مرة أخرى لاحقًا.',
  reset: 'تعذر إرسال الطلب الآن. حاول مرة أخرى لاحقًا.',
  recovery: 'تعذر تحديث كلمة المرور. اطلب كود استعادة جديدًا وحاول مرة أخرى.',
  'verify-reset': 'الكود غير صالح أو انتهت مدته. راجع الرسالة أو اطلب كودًا جديدًا.',
  google: 'تعذر بدء تسجيل الدخول بجوجل. تحقق من إعداد الخدمة وحاول مرة أخرى.',
};
const title = { login: 'تسجيل الدخول', signup: 'إنشاء حساب', verify: 'تأكيد البريد الإلكتروني', reset: 'استعادة كلمة المرور', 'verify-reset': 'تأكيد كود الاستعادة', recovery: 'كلمة مرور جديدة' };
const pendingKey = 'masroof-v5-pending-email';
function readPendingEmail() {
  try { return sessionStorage.getItem(pendingKey) || ''; } catch { return ''; }
}
function savePendingEmail(email = '') {
  try { if (email) sessionStorage.setItem(pendingKey, email); else sessionStorage.removeItem(pendingKey); } catch {}
}

export default function AuthGate() {
  const { ready, session, recovery } = useSyncExternalStore(subscribe, () => snapshot);
  const [mode, setMode] = useState(() => readPendingEmail() ? 'verify' : 'login');
  const [email, setEmail] = useState(readPendingEmail);
  const [displayName, setDisplayName] = useState('');
  const [otp, setOtp] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [focusedField, setFocusedField] = useState('');
  const [visible, setVisible] = useState({ password: false, confirm: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(callbackFailed ? 'الرابط غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.' : '');
  const [notice, setNotice] = useState('');
  const [captcha, setCaptcha] = useState(null);
  const [captchaEpoch, setCaptchaEpoch] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => { setPassword(''); setConfirm(''); }, [session?.user?.id, recovery]);
  const active = canUseSession(session);
  const screen = recovery && active ? 'recovery' : mode;
  const captchaToken = captcha?.screen === screen && captcha?.epoch === captchaEpoch ? captcha.token : '';
  const captchaReady = !captchaEnabled || Boolean(captchaToken);
  function resetCaptcha() { setCaptcha(null); setCaptchaEpoch(n=>n+1); }
  const resendSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));
  useEffect(() => {
    if (active && !recovery && !(mode === 'verify-reset' && busy)) {
      savePendingEmail();
      setMode('login');
      setOtp('');
      if (!recoveryRequested && callbackUrl.searchParams.has('code')) cleanCallback();
    }
  }, [active, recovery, mode, busy]);
  useEffect(() => { setFocusedField(''); setVisible({ password: false, confirm: false }); }, [screen, session?.user?.id]);
  const mascotState = focusedField === 'email' ? 'email' : ['password', 'confirm'].includes(focusedField) && !visible[focusedField] ? 'hidden' : 'idle';
  function fieldBlur(event) { if (!event.currentTarget.contains(event.relatedTarget)) setFocusedField(''); }
  function passwordField(field, label, value, setter) {
    const shown = visible[field];
    const inputId = `auth-${field}`;
    return <div className="auth-password-field" onFocus={() => setFocusedField(field)} onBlur={fieldBlur}>
      <label htmlFor={inputId}>{label}</label>
      <div className="auth-password-wrap">
        <input id={inputId} dir="ltr" type={shown ? 'text' : 'password'} required autoComplete={screen === 'login' ? 'current-password' : 'new-password'} minLength={screen === 'login' ? undefined : 12} maxLength={128} value={value} onChange={e => setter(e.target.value)} />
        <button type="button" className="auth-eye" aria-label={`${shown ? 'إخفاء' : 'إظهار'} ${label}`} onClick={() => setVisible(v => ({ ...v, [field]: !v[field] }))}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.7"/>{shown && <path d="m3 3 18 18"/>}</svg>
        </button>
      </div>
    </div>;
  }
  function switchMode(next) {
    resetCaptcha();
    if (next !== 'verify') savePendingEmail();
    setMode(next); setError(''); setNotice(''); setPassword(''); setConfirm(''); setOtp('');
  }
  function beginCooldown() { const time = Date.now(); setNow(time); setResendAt(time + 60_000); }

  async function requestRecovery() {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: authRedirect(location.origin, true), ...captchaOptions(captchaToken) });
    if (error) throw error;
  }

  async function resendConfirmation() {
    if (busy || !supabase || resendSeconds > 0 || !captchaReady) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (screen === 'verify-reset') {
        await requestRecovery();
      } else {
        const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: authRedirect(location.origin), ...captchaOptions(captchaToken) } });
        if (error) throw error;
      }
      setNotice('لو أمكن إرسال رسالة جديدة، هتوصلك على بريدك. راجع الرسائل غير المرغوب فيها كمان.');
      setOtp('');
    } catch { setError('تعذر إعادة الإرسال دلوقتي. حاول مرة أخرى بعد قليل.'); }
    finally { resetCaptcha(); beginCooldown(); setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !supabase || (needsCaptcha(screen) && !captchaReady)) return;
    setError(''); setNotice('');
    if (screen === 'verify' && !isConfirmationCode(otp)) {
      setError('اكتب كود التأكيد كاملًا كما وصلك في البريد.'); return;
    }
    if (screen === 'verify-reset' && !isRecoveryCode(otp)) {
      setError('اكتب كود الاستعادة المكون من 8 أرقام.'); return;
    }
    if (['signup', 'recovery'].includes(screen) && (password.length < 12 || password !== confirm)) {
      setError('اكتب كلمة مرور من 12 حرفًا على الأقل وتأكد من تطابقها.'); return;
    }
    if (screen === 'signup' && !normalizeDisplayName(displayName)) {
      setError('اكتب الاسم اللي تحب نناديك بيه.'); return;
    }
    setVisible({ password: false, confirm: false });
    setBusy(true);
    try {
      if (screen === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: captchaOptions(captchaToken) });
        if (error) throw error;
      } else if (screen === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: authRedirect(location.origin), data: { display_name: normalizeDisplayName(displayName) }, ...captchaOptions(captchaToken) } });
        if (error) throw error;
        // Email confirmation must remain enabled in the Supabase dashboard.
        if (data.session) {
          await supabase.auth.signOut({ scope: 'local' });
          throw new Error('Unexpected session during signup');
        }
        setEmail(email.trim()); savePendingEmail(email.trim()); switchMode('verify'); beginCooldown();
      } else if (screen === 'verify') {
        const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: otp, type: 'email' });
        if (error || !canUseSession(data.session)) throw new Error('Confirmation failed');
        savePendingEmail(); setOtp('');
      } else if (screen === 'reset') {
        await requestRecovery();
        setEmail(email.trim()); switchMode('verify-reset'); beginCooldown();
      } else if (screen === 'verify-reset') {
        const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: otp, type: 'recovery' });
        if (error || !canUseSession(data.session)) throw new Error('Recovery verification failed');
        // Only enter recovery after successful server verification.
        markRecovery(data.session);
        cleanCallback();
        emit({ ready: true, session: data.session, recovery: true });
        setOtp('');
      } else if (screen === 'recovery') {
        if (!active || !recovery) throw new Error('No recovery session');
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        // Revoke refresh sessions after recovery, then require a fresh login.
        const { error: logoutError } = await supabase.auth.signOut({ scope: 'global' });
        if (logoutError) {
          setError('تم تغيير كلمة المرور، لكن تعذر تسجيل الخروج. اضغط إلغاء وتسجيل الخروج ثم سجل دخولك من جديد.');
          return;
        }
        clearRecovery(); cleanCallback();
        emit({ ready: true, session: null, recovery: false });
        switchMode('login');
        setNotice('تم تغيير كلمة المرور. سجل الدخول بكلمة المرور الجديدة.');
      }
    } catch { setError(screen === 'verify' ? 'الكود غير صالح أو انتهت مدته. راجع الرسالة أو اطلب كودًا جديدًا.' : messages[screen]); }
    finally { resetCaptcha(); setBusy(false); setPassword(''); setConfirm(''); }
  }

  async function google() {
    if (busy || !supabase) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authRedirect(location.origin) } });
      if (error) throw error;
    } catch { setError(messages.google); setBusy(false); }
  }

  async function logout() {
    if (busy || !supabase) return;
    setBusy(true); setError('');
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      clearRecovery(); cleanCallback(); switchMode('login'); setEmail(''); setDisplayName('');
    } catch { setError('تعذر تسجيل الخروج. تحقق من الاتصال وحاول مرة أخرى.'); }
    finally { setBusy(false); }
  }

  if (supabase && ready && active && !recovery && !(mode === 'verify-reset' && busy)) return <CloudDashboard key={session.user.id} user={session.user} onLogout={logout} logoutBusy={busy} logoutError={error} />;
  return <main className="auth-shell" dir="rtl">
    <section className="auth-card" aria-label="حساب مصروف">
      <div className="auth-brand identity"><img src="/icons/masroof-192.png" alt=""/><div><strong>مصروف <span>Masroof</span></strong><small>فلوسك، ببساطة</small></div></div>
      {!supabase ? <><h1>إعداد الاتصال</h1><p>أضف رابط المشروع والمفتاح العام في ملف الإعدادات ثم أعد تشغيل التطبيق.</p></>
      : !ready ? <p role="status">جاري التحقق من الجلسة...</p>
      : active && !recovery && mode === 'verify-reset' && busy ? <p role="status">جاري التحقق من كود الاستعادة...</p>
      : <>
        <div className="auth-heading"><AuthMascot state={mascotState} /><h1>{title[screen]}</h1></div>
        {screen === 'login' && <p className="auth-intro">أهلاً بيك في مصروف.</p>}
        {screen === 'verify' && <div className="auth-verification">
          <p className="auth-intro">راجع بريدك لتأكيد الحساب.</p>
          <p className="auth-target-email" dir="ltr">{email}</p>
          <p className="auth-verify-help">لو أمكن إنشاء الحساب، هتوصلك رسالة فيها رابط وكود تأكيد. اضغط الرابط من نفس المتصفح أو اكتب الكود هنا.</p>
        </div>}
        {screen === 'verify-reset' && <div className="auth-verification">
          <p className="auth-intro">راجع بريدك الإلكتروني.</p>
          <p className="auth-target-email" dir="ltr">{email}</p>
          <p className="auth-verify-help">لو البريد مسجل، هتوصلك رسالة فيها كود استعادة من 8 أرقام. اكتب الكود هنا خلال 10 دقائق.</p>
        </div>}
        {screen === 'recovery' && <p className="auth-intro">اختر كلمة مرور جديدة لحسابك.</p>}
        {error && <p role="alert" className="auth-error">{error}</p>}
        {notice && <p role="status" className="auth-notice">{notice}</p>}
        <form className="auth-form" onSubmit={submit}>
          {screen === 'signup' && <label>الاسم<input dir="auto" autoComplete="name" maxLength={120} required value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="اسمك" /></label>}
          {!['recovery','verify','verify-reset'].includes(screen) && <label>البريد الإلكتروني<input dir="ltr" type="email" autoComplete="email" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)} onFocus={()=>setFocusedField('email')} onBlur={()=>setFocusedField('')} /></label>}
          {['verify','verify-reset'].includes(screen) && <label>{screen === 'verify-reset' ? 'كود الاستعادة' : 'كود التأكيد'}<input className="auth-otp" dir="ltr" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={screen === 'verify-reset' ? 8 : 10} required value={otp} onChange={e=>setOtp(normalizeConfirmationCode(e.target.value).slice(0, screen === 'verify-reset' ? 8 : 10))}/></label>}
          {!['reset','verify','verify-reset'].includes(screen) && passwordField('password', 'كلمة المرور', password, setPassword)}
          {['signup','recovery'].includes(screen) && passwordField('confirm', 'تأكيد كلمة المرور', confirm, setConfirm)}
          {screen==='login' && <button type="button" className="auth-link auth-forgot" disabled={busy} onClick={()=>switchMode('reset')}>نسيت كلمة المرور؟</button>}
          {captchaEnabled && showsCaptcha(screen) && <Turnstile key={`${screen}-${captchaEpoch}`} siteKey={siteKey} onToken={token=>setCaptcha({screen,epoch:captchaEpoch,token})}/>}
          <button className="btn primary wide" disabled={busy || (needsCaptcha(screen) && !captchaReady)}>{busy?'جاري التنفيذ...':screen==='reset'?'إرسال كود الاستعادة':screen==='verify-reset'?'تأكيد الكود':screen==='recovery'?'حفظ كلمة المرور':screen==='verify'?'تأكيد البريد':title[screen]}</button>
        </form>
        {['verify','verify-reset'].includes(screen) && <div className="auth-verify-actions">
          <button type="button" className="auth-link" disabled={busy || resendSeconds > 0 || !captchaReady} onClick={resendConfirmation}>{resendSeconds > 0 ? `إعادة الإرسال بعد ${resendSeconds} ثانية` : screen === 'verify-reset' ? 'إعادة إرسال كود الاستعادة' : 'إعادة إرسال رسالة التأكيد'}</button>
          <button type="button" className="auth-link" disabled={busy} onClick={()=>switchMode(screen === 'verify-reset' ? 'reset' : 'signup')}>تعديل البريد الإلكتروني</button>
        </div>}
        {['login','signup'].includes(screen) && <><div className="auth-or">أو</div><button className="btn secondary wide" disabled={busy} onClick={google}><span className="google-letter" aria-hidden="true">G</span> المتابعة باستخدام Google</button></>}
        {screen==='login' ? <p className="auth-switch">معندكش حساب؟ <button className="auth-link" onClick={()=>switchMode('signup')} disabled={busy}>إنشاء حساب</button></p>
        : screen==='recovery' ? <p className="auth-switch"><button className="auth-link" onClick={logout} disabled={busy}>إلغاء وتسجيل الخروج</button></p>
        : <p className="auth-switch"><button className="auth-link" onClick={()=>switchMode('login')} disabled={busy}>الرجوع لتسجيل الدخول</button></p>}
      </>}
      <p className="auth-about">سجل مصاريفك وتحويشك، وتابع اشتراكات الطلبة والمجموعات.</p><div className="legal-links"><a href="/privacy.html">سياسة الخصوصية</a><a href="/terms.html">شروط الاستخدام</a></div>
      <footer className="developer-credit" dir="ltr">Developed by <strong>Mohamed Abdelwahab</strong></footer>
    </section>
  </main>;
}
