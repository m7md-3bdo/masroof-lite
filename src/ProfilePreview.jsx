import React, { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase.js';
import { initialDisplayName, normalizeDisplayName, greetingName } from './profile.js';

export default function ProfilePreview({ user, onLogout, logoutBusy, logoutError }) {
  const userId = user.id;
  const seed = initialDisplayName(user);
  const [name, setName] = useState(null);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState(0);
  const savingRef = useRef(false);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(''); setNotice(''); setName(null); setEditing(false);
    async function load() {
      try {
        // RPC checks the expected account on the database, and never overwrites an existing name.
        const { data, error } = await supabase.rpc('ensure_my_profile', { p_expected_user_id: userId, p_display_name: seed });
        if (error || typeof data !== 'string') throw new Error('Profile unavailable');
        if (cancelled) return;
        setName(data); setDraft(data); setEditing(!data);
      } catch { if (!cancelled) setError('تعذر تحميل بيانات حسابك. تحقق من الاتصال وحاول مرة تانية.'); }
      finally { if (!cancelled) setLoading(false); }
    }
    load();
    return () => { cancelled = true; };
  }, [userId, seed, retry]);

  async function save(event) {
    event.preventDefault();
    if (savingRef.current || name === null || logoutBusy) return;
    const next = normalizeDisplayName(draft);
    if (!next) { setError('اكتب الاسم اللي تحب نناديك بيه.'); return; }
    savingRef.current = true; setSaving(true); setError(''); setNotice('');
    try {
      // Explicit row filter plus RLS; a changed auth identity cannot edit the old account.
      const { data, error } = await supabase.from('profiles').update({ display_name: next }).eq('user_id', userId).select('display_name').single();
      if (error || typeof data?.display_name !== 'string') throw new Error('Profile not saved');
      setName(data.display_name); setDraft(data.display_name); setEditing(false); setNotice('تم حفظ الاسم.');
    } catch { setError('تعذر حفظ الاسم. حاول مرة تانية.'); }
    finally { savingRef.current = false; setSaving(false); }
  }
  const firstName = greetingName(name);
  return <>
    <div className="profile-greeting">
      <span className="profile-greeting-eyebrow">حسابك في مصروف</span>
      <h1 className="auth-centered-title">{firstName ? <>أهلًا بيك يا <bdi>{firstName}</bdi></> : 'أهلًا بيك'}</h1>
    </div>
    <p className="auth-account profile-email" dir="ltr">{user.email}</p>
    {loading && <p role="status" className="auth-note">جاري تحميل بيانات الحساب...</p>}
    {error && <p role="alert" className="auth-error">{error}</p>}
    {logoutError && <p role="alert" className="auth-error">{logoutError}</p>}
    {notice && <p role="status" className="auth-notice">{notice}</p>}
    {!loading && name === null && <button className="btn secondary wide" onClick={()=>setRetry(x=>x+1)} disabled={logoutBusy}>إعادة المحاولة</button>}
    {!loading && name !== null && (editing ? <form className="auth-form profile-form" onSubmit={save}>
      <label>الاسم اللي تحب نناديك بيه<input dir="auto" autoComplete="name" maxLength={120} required value={draft} onChange={e=>setDraft(e.target.value)} disabled={saving || logoutBusy}/></label>
      <button className="btn primary wide" disabled={saving || logoutBusy}>{saving?'جاري الحفظ...':'حفظ الاسم'}</button>
      {name && <button type="button" className="auth-link" disabled={saving || logoutBusy} onClick={()=>{setDraft(name);setEditing(false);setError('');}}>إلغاء</button>}
    </form> : <button className="auth-link profile-edit" onClick={()=>{setDraft(name);setEditing(true);setNotice('');setError('');}} disabled={logoutBusy}>تعديل الاسم</button>)}
    <p className="auth-note">تم تسجيل الدخول. ربط البيانات المالية في المرحلة التالية.</p>
    <button className="btn secondary wide" onClick={onLogout} disabled={logoutBusy || saving}>تسجيل الخروج</button>
  </>;
}
