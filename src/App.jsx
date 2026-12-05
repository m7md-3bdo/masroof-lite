import React, { useEffect, useMemo, useRef, useState, useLayoutEffect } from 'react';
import { monthComparison, duplicateExpense, getExpenseVisual, backupIsDue } from './finance.js';
import { greetingName } from './profile.js';
import { cents, monthDate } from './cloud-mutations.js';
import { expenseCents } from './cloud-expense.js';
import { FA_ICONS } from './fa-icons.js';
import { defaultData, validLegacy, isV4, migrate, isMonth,
  activeInMonth, groupAt, ruleAt, dueFor, groupFeeAt, collectionFor,
  monthlyCollectionSummary, rankStudents, searchRankedStudents, filterRankedStudents, atEffectiveMonth, setStudentPrice, setStudentGroup,
  setGroupPrice, canDeleteStudent, canDeleteGroup } from './ledger.js';

const CATEGORIES = ['متفرقات', 'كلية', 'مواصلات', 'أكل وشرب', 'خروجات', 'مشتريات', 'اشتراكات'];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const toMonth = d => String(d || '').slice(0,7);
const currentMonth = () => toMonth(today());
const uid = () => globalThis.crypto?.randomUUID?.() || `m${Date.now()}-${Math.random().toString(36).slice(2)}`;
const number = n => new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(Number(n) || 0);
const money = n => `${number(n)} ج`;
const fullMoney = n => `${number(n)} جنيه`;
const monthLabel = m => { if (!isMonth(m)) return m || ''; const [y,mm]=m.split('-').map(Number); return new Intl.DateTimeFormat('ar-EG-u-nu-latn',{month:'long',year:'numeric'}).format(new Date(y,mm-1,1)); };
const dateLabel = iso => { if (!/^\d{4}-\d{2}-\d{2}$/.test(iso||'')) return String(iso||''); const [y,m,d]=iso.split('-').map(Number); return new Intl.DateTimeFormat('ar-EG-u-nu-latn',{day:'numeric',month:'long',year:'numeric'}).format(new Date(y,m-1,d)); };
const sum = (arr, field='amount') => arr.reduce((n,x)=>n+(Number(x?.[field])||0),0);
function Icon({name, size=20}) {
  const [width,height,paths] = FA_ICONS[name] || FA_ICONS.info;
  return <svg width={size} height={size} viewBox={`0 0 ${width} ${height}`} fill="currentColor" aria-hidden="true" focusable="false" style={{flexShrink:0}}>{Array.isArray(paths)?paths.map((d,i)=><path d={d} key={i}/>):<path d={paths}/>}</svg>;
}
function Modal({title,children,onClose}){
  useEffect(()=>{const key=e=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[onClose]);
  return <div className="shade" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className="dialog" role="dialog" aria-modal="true" aria-label={title}><div className="dialog-head"><h2>{title}</h2><button type="button" className="icon-btn" onClick={onClose} aria-label="إغلاق"><Icon name="close"/></button></div>{children}</section></div>;
}
function ExpenseForm({save,close,original,mode="add"}){
 const [amount,setAmount]=useState(original ? String(original.amount) : '');
 const [description,setDescription]=useState(original?.description || '');
 const [category,setCategory]=useState(original?.category || 'متفرقات');
 const [date,setDate]=useState(mode==='edit' ? original.date : today());
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const pending=useRef(null), lock=useRef(false);
 function dismiss(){if(lock.current)return;if(pending.current&&!window.confirm('نتيجة الحفظ غير مؤكدة. لو أغلقت النافذة، حدّث البيانات قبل إضافة المصروف مرة أخرى.'))return;close();}
 async function submit(e){
  e.preventDefault(); if(lock.current)return;
  if(!pending.current){try{expenseCents(amount);if(!date)throw new Error('اختار التاريخ.');pending.current={id:mode==='edit'?original.id:crypto.randomUUID(),amount,date,description:description.trim(),category,activity:original?.activity || ''};}catch(err){setError(err.message);return;}}
  lock.current=true;setBusy(true);setError('');
  try{await save(pending.current);close();}catch{setError(mode==='edit'?'لم نتأكد من التعديل. أعد المحاولة، أو أغلق النافذة وحدّث البيانات لو المصروف اتغيّر من جهاز تاني.':'لم نتأكد من الحفظ. أعد المحاولة بنفس البيانات لتجنب التكرار.');}
  finally{lock.current=false;setBusy(false);}
 }
 const frozen=busy||!!pending.current;
 return <Modal title={mode==='edit'?'تعديل مصروف':mode==='repeat'?'تكرار مصروف':'إضافة مصروف'} onClose={dismiss}><form onSubmit={submit} className="form">
  <label>المبلغ بالجنيه<input autoFocus type="number" inputMode="decimal" min="0.01" step="0.01" required placeholder="مثلاً 30" value={amount} disabled={frozen} onChange={e=>setAmount(e.target.value)}/></label>
  <label>المصروف كان إيه؟ <small>اختياري</small><input value={description} maxLength={2000} disabled={frozen} onChange={e=>setDescription(e.target.value)} placeholder="حلويات، مواصلات..."/></label>
  <div className="form-line"><label>التصنيف<select value={category} disabled={frozen} onChange={e=>setCategory(e.target.value)}>{[...new Set([...CATEGORIES,category])].map(x=><option key={x} value={x}>{x}</option>)}</select></label><label>التاريخ<input type="date" value={date} disabled={frozen} onChange={e=>setDate(e.target.value)} required/></label></div>
  {error&&<p className="form-error" role="alert">{error}</p>}
  <div className="form-actions"><button className="btn secondary" type="button" disabled={busy} onClick={dismiss}>إلغاء</button><button className="btn primary" type="submit" disabled={busy}>{busy?'جاري الحفظ...':pending.current?'إعادة محاولة الحفظ':'حفظ المصروف'}</button></div>
 </form></Modal>;
}
function DeleteExpenseForm({expense,save,close}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const lock=useRef(false);
 function dismiss(){if(!lock.current)close();}
 async function submit(e){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await save(expense,null);close();}catch{setError('لم نتأكد من الحذف. اقفل النافذة وحدّث البيانات قبل المحاولة مرة أخرى.');}finally{lock.current=false;setBusy(false);}}
 return <Modal title="حذف المصروف" onClose={dismiss}><form className="form" onSubmit={submit}><p>هتحذف مصروف {expense.description||expense.category} بقيمة {money(expense.amount)}؟</p><p className="helper">العملية دي مش ممكن تتراجع عنها.</p>{error&&<p role="alert" className="form-error">{error}</p>}<div className="form-actions"><button type="button" className="btn secondary" disabled={busy} onClick={dismiss}>إلغاء</button><button className="btn primary" disabled={busy||!!error}>{busy?'جاري الحذف...':'تأكيد الحذف'}</button></div></form></Modal>;
}
function GroupForm({ group, month, save, close }) {
  const [name, setName] = useState(group?.name || '');
  const [fee, setFee] = useState(group ? groupFeeAt(group, month) : '');
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return setError('اكتب اسم المجموعة أو الباقة.');
    if (fee === '' || !Number.isFinite(Number(fee)) || Number(fee) < 0) return setError('اكتب سعرًا صحيحًا. ممكن يكون صفر.');
    const issue = await save(group, name.trim(), Number(fee));
    if (issue) return setError(issue);
    close();
  }
  return <Modal title={group ? 'تعديل المجموعة' : 'إضافة مجموعة جديدة'} onClose={close}>
    <form className="form" onSubmit={submit}>
      <label>اسم المجموعة / الباقة<input autoFocus required maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder="مثلاً ثالثة إعدادي أو Premium"/></label>
      <label>سعر الاشتراك الافتراضي بالجنيه<input type="number" min="0" step="0.01" required value={fee} onChange={e=>setFee(e.target.value)} placeholder="مثلاً 200"/></label>
      <p className="helper">{group ? `تغيير السعر هيبدأ من ${monthLabel(month)}، ومش هيغيّر مستحقات الشهور السابقة.` : 'تقدر تضيف أي عدد من المجموعات، وتحدد سعرًا مختلفًا لحالات خاصة.'}</p>
      {error&&<p className="form-error">{error}</p>}
      <div className="form-actions"><button type="button" className="btn secondary" onClick={close}>إلغاء</button><button className="btn primary">حفظ</button></div>
    </form>
  </Modal>;
}
function StudentForm({ student, groups, defaultGroup, month, save, close }) {
  const [name, setName] = useState(student?.name || '');
  const [groupId, setGroupId] = useState(student ? groupAt(student, month) : defaultGroup);
  const [joinedAt, setJoinedAt] = useState(student?.joinedAt || month);
  const initialRule = student ? ruleAt(student, month) : { type: 'standard' };
  const [type, setType] = useState(initialRule?.type || 'standard');
  const [custom, setCustom] = useState(initialRule?.type === 'custom' ? String(initialRule.amount) : '');
  const [duration, setDuration] = useState(student?.monthRates?.[month] ? 'one' : 'future');
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return setError('اكتب اسم الطالب أو العميل.');
    if (!groupId || !groups.some(g=>g.id===groupId)) return setError('اختار مجموعة.');
    if (!isMonth(joinedAt)) return setError('اختار شهر بداية صحيح.');
    if (type === 'custom' && (custom === '' || !Number.isFinite(Number(custom)) || Number(custom) < 0)) return setError('اكتب سعرًا خاصًا صحيحًا.');
    const issue = await save({ name: name.trim(), groupId, joinedAt, type, custom: Number(custom), duration }, student);
    if (issue) return setError(issue);
    close();
  }
  const selectedGroup = groups.find(g=>g.id===groupId);
  const effective = type === 'exempt' ? 0 : type === 'custom' ? Number(custom || 0) : groupFeeAt(selectedGroup, month);
  return <Modal title={student ? 'تعديل الطالب / العميل' : 'إضافة طالب / عميل'} onClose={close}>
    <form className="form" onSubmit={submit}>
      <label>الاسم<input autoFocus required maxLength={100} value={name} onChange={e=>setName(e.target.value)} placeholder="اسم الطالب أو العميل"/></label>
      <div className="form-line">
        <label>المجموعة / الباقة<select value={groupId || ''} onChange={e=>setGroupId(e.target.value)} required>{groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        <label>من شهر<input type="month" value={joinedAt} disabled={!!student} onChange={e=>setJoinedAt(e.target.value)} required/></label>
      </div>
      <label>حالة الاشتراك<select value={type} onChange={e=>setType(e.target.value)}>
        <option value="standard">عادي — سعر المجموعة ({money(groupFeeAt(selectedGroup, month))})</option>
        <option value="custom">سعر خاص</option>
        <option value="exempt">معفى — بدون اشتراك</option>
      </select></label>
      {type==='custom'&&<label>المبلغ المستحق الخاص<input type="number" min="0" step="0.01" required value={custom} onChange={e=>setCustom(e.target.value)} placeholder="مثلاً 100"/></label>}
      <label>مدة تطبيق السعر<select value={duration} onChange={e=>setDuration(e.target.value)}>
        <option value="future">من {monthLabel(month)} والشهور التالية</option>
        <option value="one">شهر {monthLabel(month)} فقط</option>
      </select></label>
      <div className="fee-preview">المستحق في {monthLabel(month)}: <strong>{money(effective)}</strong></div>
      <p className="helper">الحالات المعفاة مش هتتحسب متأخرات. التعديلات من الشهر المعروض، والشهور الأقدم تفضل بسعرها.</p>
      {error&&<p className="form-error">{error}</p>}
      <div className="form-actions"><button className="btn secondary" type="button" onClick={close}>إلغاء</button><button className="btn primary">حفظ</button></div>
    </form>
  </Modal>;
}
function BulkForm({ group, month, add, close }) {
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');
  const names = raw.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
  async function submit(e) { e.preventDefault(); if (!names.length) return setError('اكتب اسم واحد على الأقل.'); const issue = await add(names, group.id, month); if (issue) return setError(issue); close(); }
  return <Modal title={`إضافة أسماء في ${group.name}`} onClose={close}><form className="form" onSubmit={submit}>
    <p className="helper">كل اسم في سطر مستقل. السعر الافتراضي: {money(groupFeeAt(group, month))}.</p>
    <label>الأسماء<textarea rows="8" autoFocus value={raw} onChange={e=>setRaw(e.target.value)} placeholder={'أحمد محمد\nمريم علي\n...'} /></label>
    <p className="helper">عدد الأسماء: {names.length}</p>
    {error&&<p className="form-error">{error}</p>}
    <div className="form-actions"><button type="button" className="btn secondary" onClick={close}>إلغاء</button><button className="btn primary">إضافة الأسماء</button></div>
  </form></Modal>;
}
function PaymentForm({ student, month, db, add, remove, close }) {
  const entries = db.payments.filter(p=>p.studentId===student.id && p.month===month).sort((a,b)=>b.date.localeCompare(a.date));
  const { due, paid, remaining, exempt, overpaid } = collectionFor(student,month,db);
  const [amount,setAmount] = useState(String(remaining || ''));
  const [date,setDate] = useState(today());
  const [note,setNote] = useState('');
  const [error,setError] = useState('');
  async function submit(e) {
    e.preventDefault(); const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || value > remaining) return setError(`اكتب مبلغًا من 0.01 إلى ${money(remaining)}.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setError('اختار تاريخ الاستلام.');
    const issue=await add({ studentId:student.id, month, amount:value, date, memo:note.trim() }); if(issue)return setError(issue); close();
  }
  return <Modal title={`تحصيل ${student.name}`} onClose={close}>
    <div className="pay-summary"><span>المستحق<b>{money(due)}</b></span><span>استلمت<b>{money(paid)}</b></span><span>الباقي<b>{money(remaining)}</b></span></div>
    {exempt&&<p className="success-note"><Icon name="check" size={17}/> معفى من اشتراك الشهر ده</p>}
    {overpaid&&<p className="form-error modal-message">تنبيه: المقبوض أكبر من المستحق الحالي. الدفعات القديمة محفوظة، راجع السعر أو المدفوعات.</p>}
    {remaining>0&&<form className="form" onSubmit={submit}>
      <label>المبلغ اللي استلمته<input autoFocus type="number" inputMode="decimal" min="0.01" max={remaining} step="0.01" required value={amount} onChange={e=>setAmount(e.target.value)}/></label>
      <div className="form-line"><label>تاريخ القبض<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label><label>ملاحظة <small>اختياري</small><input value={note} onChange={e=>setNote(e.target.value)}/></label></div>
      <p className="helper">تاريخ القبض هو اليوم اللي استلمت فيه الفلوس، حتى لو الاشتراك يخص شهر تاني.</p>
      {error&&<p className="form-error">{error}</p>}
      <button className="btn primary wide">تسجيل التحصيل</button>
    </form>}
    {entries.length>0&&<div className="history"><h3>الدفعات المسجلة</h3>{entries.map(p=><div className="history-row" key={p.id}><div><b>{money(p.amount)}</b><small>{dateLabel(p.date)} {p.memo?`• ${p.memo}`:''}</small></div><button className="icon-btn danger" aria-label="حذف الدفعة" onClick={()=>{if(window.confirm('تحذف الدفعة دي؟'))remove(p.id);}}><Icon name="trash" size={17}/></button></div>)}</div>}
    {!exempt && remaining === 0 && !overpaid && <p className="success-note"><Icon name="check" size={17}/> الاشتراك مدفوع بالكامل</p>}
  </Modal>;
}
function SavingsForm({save,close}){
 const [kind,setKind]=useState('deposit');const [amount,setAmount]=useState('');const [date,setDate]=useState(today());const [note,setNote]=useState('');const [error,setError]=useState('');
 async function submit(e){e.preventDefault();if(!(Number(amount)>0))return setError('اكتب مبلغ أكبر من صفر.');const issue=await save({amount:Number(amount)*(kind==='deposit'?1:-1),date,note:note.trim()});if(issue)return setError(issue);close();}
 return <Modal title="حركة تحويش" onClose={close}><form className="form" onSubmit={submit}><div className="seg"><button type="button" className={kind==='deposit'?'selected':''} onClick={()=>setKind('deposit')}>حوش مبلغ</button><button type="button" className={kind==='withdraw'?'selected':''} onClick={()=>setKind('withdraw')}>رجّع مبلغ للصرف</button></div><label>المبلغ<input autoFocus type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="مثلاً 300"/></label><div className="form-line"><label>التاريخ<input type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label><label>ملاحظة <small>اختياري</small><input value={note} onChange={e=>setNote(e.target.value)} placeholder="تحويش نوفمبر"/></label></div>{error&&<p className="form-error">{error}</p>}<p className="helper">التحويش نقل فلوس من الصرف للادخار، ومش بيتحسب مصروف.</p><div className="form-actions"><button type="button" className="btn secondary" onClick={close}>إلغاء</button><button className="btn primary">حفظ الحركة</button></div></form></Modal>;
}
function BalanceForm({cash,saved,onSave,close}){
 const [c,setC]=useState(cash===null?'':String(cash));const [s,setS]=useState(String(saved));const [error,setError]=useState('');
 async function submit(e){e.preventDefault();if(c===''||s===''||!Number.isFinite(Number(c))||!Number.isFinite(Number(s))||Number(s)<0)return setError('اكتب رصيدًا متاحًا صحيحًا وتحويشًا غير سالب.');const issue=await onSave(c,s);if(issue)return setError(issue);close();}
 return <Modal title="تظبيط الرصيد الحالي" onClose={close}><form className="form" onSubmit={submit}><p className="helper">اكتب الفلوس المتاحة معاك <b>دلوقتي</b>، والفلوس اللي محوشها بالفعل. ده بيضبط نقطة البداية من غير ما يحسب التحويش كمصروف.</p><label>المتاح تصرفه حاليًا<input autoFocus type="number" step="0.01" value={c} onChange={e=>setC(e.target.value)} placeholder="مثلاً 900"/></label><label>المبلغ المحوش حاليًا<input type="number" min="0" step="0.01" value={s} onChange={e=>setS(e.target.value)} placeholder="مثلاً 1000"/></label>{error&&<p className="form-error">{error}</p>}<div className="form-actions"><button className="btn secondary" type="button" onClick={close}>إلغاء</button><button className="btn primary">حفظ الرصيد</button></div></form></Modal>;
}
function downloadFile(content,filename,type='application/json;charset=utf-8'){
 const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
async function copyText(value){
 if(navigator.clipboard?.writeText){try{await navigator.clipboard.writeText(value);return true;}catch { /* fallback below */ }}
 const ta=document.createElement('textarea');ta.value=value;ta.style.position='fixed';ta.style.left='-9999px';document.body.append(ta);ta.select();let ok=false;try{ok=document.execCommand('copy');}catch{}ta.remove();return ok;
}
export default function App({ db, displayName, accountPanel, backupPanel, logoutPanel, syncPanel, revision, onEditingChange, onRefresh, onAddExpense, onChangeExpense, onMutate, mutationBusy }) {
  // Cloud snapshot only. Mutations will be enabled individually after transactional tests.
  const [screen,setScreen] = useState('home');
  const [month,setMonth] = useState(currentMonth);
  const [groupId,setGroupId] = useState('');
  const [toast,setToast] = useState('');
  const [viewAll,setViewAll] = useState(false);
  const [expenseOpen,setExpenseOpen]=useState(null);
  const [modal,setModal]=useState(null);
  const actionLock=useRef(false);
  const openModal=value=>setModal({...value,revision});
  const openExpense=value=>setExpenseOpen({...value,revision});
  useLayoutEffect(()=>{onEditingChange?.(!!modal||!!expenseOpen);return ()=>onEditingChange?.(false);},[!!modal,!!expenseOpen,onEditingChange]);
  const closeModal=()=>{if(!actionLock.current)setModal(null);};
  const expenseActions={edit:e=>openExpense({mode:'edit',original:e}),remove:e=>openExpense({mode:'delete',original:e}),repeat:e=>openExpense({mode:'repeat',original:e})};
  const monthlyExpenses = useMemo(()=>db.expenses.filter(e=>toMonth(e.date)===month).sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id))),[db.expenses,month]);
  const monthlySpend = sum(monthlyExpenses);
  const compare = useMemo(()=>monthComparison(db.expenses,month),[db.expenses,month]);
  const monthlyIncome = sum(db.payments.filter(p=>toMonth(p.date)===month));
  const incomeAll = sum(db.payments), expenseAll = sum(db.expenses), saveMove = sum(db.savings);
  const saved = (Number(db.settings.openingSavings)||0)+saveMove;
  const cash = db.settings.openingCash===null ? null : Number(db.settings.openingCash)+incomeAll-expenseAll-saveMove;
  const monthCollections = useMemo(()=>monthlyCollectionSummary(db,month),[db,month]);
  const visibleGroups = db.groups.filter(g=>!g.archivedAt || g.archivedAt>month);
  const archivedGroups = db.groups.filter(g=>g.archivedAt && g.archivedAt<=month);
  const group = visibleGroups.find(g=>g.id===groupId) || visibleGroups[0] || null;
  const people = db.students.filter(s=>group && groupAt(s,month)===group.id && activeInMonth(s,month,db.groups));
  const rankedPeople = rankStudents(people);
  const [studentSearch,setStudentSearch] = useState({ groupId: null, month: null, text: '' });
  const query = studentSearch.groupId===group?.id && studentSearch.month===month ? studentSearch.text : '';
  const [studentFilter, setStudentFilter] = useState({groupId:null, month:null, status:'all'});
  const statusFilter = studentFilter.groupId===group?.id && studentFilter.month===month ? studentFilter.status : 'all';
  const filteredPeople = filterRankedStudents(searchRankedStudents(rankedPeople,query),statusFilter,month,db);
  const changeSearch = text=>setStudentSearch({ groupId: group?.id, month, text });
  const archivedPeople = db.students.filter(s=>group && groupAt(s,month)===group.id && s.leftAt && s.leftAt<=month);
  const groupCollections = useMemo(()=>new Map(db.groups.map(g=>[g.id,monthlyCollectionSummary(db,month,g.id)])),[db,month]);
  const { due: groupExpected, paid: groupReceived, remaining: groupDue } = groupCollections.get(group?.id) || { due: 0, paid: 0, remaining: 0 };
  const payerCount = people.filter(s=>dueFor(s,month,db.groups)>0).length;
  const paidCount = people.filter(s=>{const c=collectionFor(s,month,db);return c.due>0 && c.remaining===0;}).length;
  const exemptCount = people.filter(s=>ruleAt(s,month)?.type==='exempt').length;
  const allMonthExpenses = viewAll ? monthlyExpenses : monthlyExpenses.slice(0,6);
  const message=t=>setToast(t);
  async function run(action,makeData,label){
    if(actionLock.current)return 'جاري حفظ عملية بالفعل.';
    actionLock.current=true;
    try {const data=makeData();const outcome=await onMutate(action,data,modal?.revision??revision);message(outcome==='saved'?label:outcome==='conflict'?'العملية مرفوضة؛ راجع العملية المعلقة.':'العملية معلقة لحد المزامنة.');return null;}
    catch(e){const issue=e?.message||'تعذر الحفظ.';message(issue);return issue;}
    finally{actionLock.current=false;}
  }
  const saveGroup=(g,name,fee)=>run('group_save',()=>({id:g?.id??null,name,amount_cents:cents(fee),month:monthDate(month)}),'تم حفظ المجموعة.');
  const saveStudent=(f,s)=>run('student_save',()=>({id:s?.id??null,name:f.name,group_id:f.groupId,joined_month:monthDate(f.joinedAt),month:monthDate(month),rate_type:f.type,duration:f.duration,amount_cents:f.type==='custom'?cents(f.custom):null}),'تم حفظ الطالب.');
  const bulkAdd=(names,g,m)=>run('students_bulk',()=>({names,group_id:g,month:monthDate(m)}),'تم إضافة الأسماء.');
  const toggleGroup=g=>{if(window.confirm(g.archivedAt?'ترجع المجموعة نشطة؟':'توقف المجموعة من الشهر المعروض؟'))run('group_toggle',()=>({id:g.id,month:monthDate(month)}),'تم تحديث المجموعة.');};
  const deleteGroup=g=>{if(canDeleteGroup(g,db.students)&&window.confirm('تحذف المجموعة الفاضية نهائيًا؟'))run('group_delete',()=>({id:g.id}),'تم حذف المجموعة.');};
  const toggleStudent=s=>{if(window.confirm(s.leftAt?'ترجع الطالب نشط؟':'توقف الطالب من الشهر المعروض؟'))run('student_toggle',()=>({id:s.id,month:monthDate(month)}),'تم تحديث الطالب.');};
  const deleteStudent=s=>{if(!canDeleteStudent(s,db.payments))return message('عنده دفعات؛ استخدم الإيقاف بدل الحذف.');if(window.confirm('تحذف الاسم نهائيًا؟'))run('student_delete',()=>({id:s.id}),'تم حذف الطالب.');};
  const addPayment=p=>run('payment_add',()=>({id:p.studentId,month:monthDate(p.month),amount_cents:cents(p.amount,{zero:false}),date:p.date,memo:p.memo}),'تم تسجيل التحصيل.');
  const deletePayment=async id=>{const issue=await run('payment_delete',()=>({id}),'تم حذف الدفعة.');if(!issue)closeModal();};
  const savingsSave=p=>run('saving_add',()=>({amount_cents:cents(p.amount,{signed:true,zero:false}),date:p.date,note:p.note}),'تم حفظ حركة التحويش.');
  const removeSaving=id=>{if(window.confirm('تحذف حركة التحويش؟'))run('saving_delete',()=>({id}),'تم حذف الحركة.');};
  const balanceSave=(c,s)=>run('balance_set',()=>({cash_cents:cents(c,{signed:true}),saved_cents:cents(s)}),'تم ضبط الرصيد.');
  function expenseText(){return `📒 مصاريف ${monthLabel(month)}\n${[...monthlyExpenses].reverse().map(e=>`• ${e.description||e.category||'مصروف'}: ${fullMoney(e.amount)} — ${dateLabel(e.date)}`).join('\n')||'• مفيش مصاريف مسجلة'}\n————\nالإجمالي: ${fullMoney(monthlySpend)}`;}
  async function copyExpenses() { const ok=await copyText(expenseText());message(ok?'اتنسخت مصروفات الشهر بالتواريخ.':'النسخ اتمنع من المتصفح. جرّبه من رابط HTTPS.'); }
  const tabs=[['home','الرئيسية','home'],['expenses','المصاريف','receipt'],['students','المجموعات','groups'],['savings','التحويش','bank'],['settings','إعدادات','gear']];
  return <div className={`app ${mutationBusy?"mutation-busy":""}`} aria-busy={mutationBusy}>
    <header className="topbar"><div className="head-wrap">
      <div className="identity"><img src="/icons/masroof-192.png" alt="أيقونة مصروف"/><div><strong>مصروف<span>.</span></strong><small>فلوسك، ببساطة</small></div></div>
      <div className="head-month"><Icon name="calendar" size={17}/><input type="month" aria-label="اختيار الشهر" value={month} onChange={e=>{setMonth(e.target.value);setViewAll(false);setStudentSearch({groupId:null,month:null,text:''});setStudentFilter({groupId:null,month:null,status:'all'});}}/></div>
    </div></header>
    <div className="layout">
      <nav className="nav-desktop" aria-label="القائمة الرئيسية">{tabs.map(([key,title,icon])=><button key={key} className={screen===key?'active':''} onClick={()=>{setScreen(key);setViewAll(false);}}><Icon name={icon} size={19}/>{title}</button>)}</nav>
      <main className="content">
        {syncPanel}
        {screen==='home'&&<>
          <div className="page-heading"><div><p className="eyebrow">{monthLabel(month)}</p><h1>{greetingName(displayName) ? <>أهلًا بيك يا <bdi className="cloud-greeting">{greetingName(displayName)} ✦</bdi></> : 'أهلًا بيك في مصروف'}</h1>{!greetingName(displayName)&&<button className="link-btn add-profile-name" type="button" onClick={()=>{setScreen('settings');window.scrollTo({top:0,behavior:'instant'});}}>ضيف اسمك <Icon name="edit" size={13}/></button>}</div></div>
          <section className="hero"><div><span className="hero-label">المتاح للصرف</span><strong className="hero-value">{cash===null?'—':number(cash)} <small>جنيه</small></strong>{cash===null?<button className="hero-inline" disabled={mutationBusy} onClick={()=>openModal({type:"balance"})}>حدد رصيدك الحالي <Icon name="arrow" size={16}/></button>:null}</div><div className="hero-side"><span>التحويش</span><strong>{money(saved)}</strong><button disabled={mutationBusy} onClick={()=>openModal({type:"savings"})}>حوش مبلغ <Icon name="plus" size={15}/></button></div></section>
          <div className="stats"><div className="stat"><span>مصروفات الشهر</span><strong>{money(monthlySpend)}</strong><small>{monthlyExpenses.length} عملية</small></div><div className="stat"><span>الدخل المستلم</span><strong>{money(monthlyIncome)}</strong></div><div className="stat"><span>اشتراكات متبقية</span><strong>{money(monthCollections.remaining)}</strong></div><div className="stat"><span>إجمالي المستحق</span><strong>{money(monthCollections.due)}</strong><small>المقبوض: {money(monthCollections.paid)}</small></div></div>
          <div className="main-actions"><button className="btn primary large" disabled={mutationBusy} onClick={()=>openExpense({mode:'add'})}><Icon name="plus"/> إضافة مصروف</button><button className="btn secondary large" onClick={copyExpenses}><Icon name="copy"/> نسخ المصروفات</button></div>
          <section className="panel"><div className="panel-head"><h2>آخر المصروفات</h2><button className="link-btn" onClick={()=>setScreen('expenses')}>عرض الكل <Icon name="arrow" size={15}/></button></div><ExpenseRows expenses={monthlyExpenses.slice(0,5)} {...expenseActions} readOnly={mutationBusy}/>{monthlyExpenses.length===0&&<div className="empty"><Icon name="receipt" size={30}/><b>لسه مفيش مصاريف في الشهر ده</b></div>}</section>
        </>}
        {screen==='expenses'&&<>
          <div className="page-heading"><div><p className="eyebrow">{monthLabel(month)}</p><h1>المصاريف</h1></div></div>
          <section className="panel expense-overview" aria-label="ملخص المصروفات"><div><span>إجمالي المصروفات</span><strong>{money(monthlySpend)}</strong></div><div><span>عدد العمليات</span><strong>{monthlyExpenses.length}</strong></div></section>
          <div className="main-actions"><button className="btn primary" disabled={mutationBusy} onClick={()=>openExpense({mode:'add'})}><Icon name="plus"/> مصروف جديد</button><button className="btn secondary" onClick={copyExpenses}><Icon name="copy"/> نسخ المصروفات</button></div>
          <section className="panel expense-panel"><div className="panel-head"><h2>سجل {monthLabel(month)}</h2><small>{monthlyExpenses.length} مصروف</small></div>{monthlyExpenses.length?<ExpenseRows expenses={allMonthExpenses} {...expenseActions} readOnly={mutationBusy}/>:<div className="empty"><b>مفيش مصروفات مسجلة</b></div>}{monthlyExpenses.length>6&&!viewAll&&<button className="more-btn" onClick={()=>setViewAll(true)}>عرض باقي المصروفات ({monthlyExpenses.length-6})</button>}</section>
          <MonthCompare data={compare} month={month}/>
        </>}
        {screen==='students'&&<>
          <div className="page-heading"><div><p className="eyebrow">{monthLabel(month)}</p><h1>المجموعات والتحصيل</h1></div></div>
          <section className="grade-card collection-overview" aria-label="ملخص كل المجموعات"><h2>كل المجموعات</h2><div><span>المستحق</span><strong>{money(monthCollections.due)}</strong></div><div><span>المقبوض</span><strong>{money(monthCollections.paid)}</strong></div><div><span>المتبقي</span><strong>{money(monthCollections.remaining)}</strong></div></section>
          <div className="main-actions group-actions"><button className="btn primary" disabled={mutationBusy} onClick={()=>openModal({type:"group"})}><Icon name="plus"/> مجموعة جديدة</button>{group&&<button className="btn secondary" disabled={mutationBusy} onClick={()=>openModal({type:"group",group})}><Icon name="edit"/> تعديل المجموعة</button>}</div>
          {visibleGroups.length>0?<>
            <div className="group-tabs" role="tablist" aria-label="اختيار مجموعة">{visibleGroups.map(g=><button key={g.id} type="button" role="tab" aria-selected={group?.id===g.id} className={group?.id===g.id?'selected':''} onClick={()=>{setGroupId(g.id);setStudentSearch({groupId:null,month:null,text:''});setStudentFilter({groupId:null,month:null,status:'all'});}}><Icon name="groups" size={14}/><span>{g.name}</span><small>اشتراك {money(groupFeeAt(g,month))}</small><small>المستحق: {money(groupCollections.get(g.id)?.due)}</small></button>)}</div>
            {group&&<>
              <div className="grade-card summary-four"><div><span>المستحق</span><strong>{money(groupExpected)}</strong></div><div><span>المقبوض</span><strong>{money(groupReceived)}</strong><small className="tiny-note">{paidCount} سددوا من {payerCount}</small></div><div><span>المتبقي</span><strong>{money(groupDue)}</strong></div><div><span>المعفيين</span><strong>{exemptCount}</strong></div></div>
              <div className="main-actions"><button className="btn primary" disabled={mutationBusy} onClick={()=>openModal({type:"student"})}><Icon name="userPlus"/> إضافة طالب / عميل</button><button className="btn secondary" disabled={mutationBusy} onClick={()=>openModal({type:"bulk"})}>إضافة أسماء بالجملة</button></div>
              <section className="panel"><div className="panel-head"><h2>{group.name}</h2><small>{query || statusFilter!=='all' ? `${filteredPeople.length} من ${people.length}` : people.length} اسم</small></div>
                <div className="student-search"><input type="search" aria-label="بحث عن طالب نشط بالاسم" placeholder="ابحث عن طالب نشط بالاسم..." value={query} onChange={e=>changeSearch(e.target.value)}/>{query&&<button type="button" className="icon-btn" aria-label="مسح البحث" onClick={()=>changeSearch('')}><Icon name="close" size={18}/></button>}</div>
                <div className="student-filter"><label htmlFor="student-status">حالة الاشتراك</label><select id="student-status" value={statusFilter} onChange={e=>setStudentFilter({groupId:group?.id,month,status:e.target.value})}><option value="all">الكل</option><option value="paid">دفع بالكامل</option><option value="partial">دفع جزء</option><option value="unpaid">لم يدفع</option><option value="outstanding">عليه متبقي</option><option value="exempt">معفى</option><option value="special">حالات خاصة</option><option value="zero">بدون مستحق (غير معفى)</option></select></div>
                {filteredPeople.length?filteredPeople.map(({student:s,number:studentNumber})=>{
                  const c=collectionFor(s,month,db);
                  const label=c.exempt?'معفى من الاشتراك':c.overpaid?'مدفوع زيادة — راجع السعر':c.remaining===0?'مدفوع بالكامل':c.paid>0?`دفع ${money(c.paid)} من ${money(c.due)}`:`مستحق ${money(c.due)}`;
                  return <div className="student-row" key={s.id}><div className="student-avatar student-number" aria-label={`رقم ${studentNumber}`}>{studentNumber}</div><div className="student-name"><strong>{s.name}</strong><small>{label}</small></div>
                    <button className={(c.exempt||c.remaining===0)?'paid-btn':'collect-btn'} disabled={mutationBusy} onClick={()=>openModal({type:"payment",studentId:s.id})} title="عرض المدفوعات أو إضافة تحصيل">{c.exempt?<><Icon name="check" size={14}/> معفى</>:c.remaining===0?<><Icon name="check" size={14}/> تم</>:'تحصيل'}</button>
                    <button className="icon-btn" aria-label={`تعديل ${s.name}`} title="تعديل" disabled={mutationBusy} onClick={()=>openModal({type:"student",student:s})}><Icon name="edit" size={15}/></button>
                    <button className="icon-btn" aria-label={`إيقاف ${s.name}`} title="إيقاف (أرشفة)" disabled={mutationBusy} onClick={()=>toggleStudent(s)}><Icon name="archive" size={15}/></button>
                    <button className="icon-btn danger" aria-label={`حذف ${s.name}`} title={canDeleteStudent(s,db.payments)?'حذف اسم أُضيف بالخطأ':'عنده دفعات؛ استخدم إيقاف'} disabled={mutationBusy||!canDeleteStudent(s,db.payments)} onClick={()=>deleteStudent(s)}><Icon name="trash" size={15}/></button>
                  </div>;
                }):query.trim()||statusFilter!=='all'?<div className="empty" role="status"><b>مفيش أسماء مطابقة</b><p>غيّر البحث أو حالة الاشتراك.</p></div>:<div className="empty"><Icon name="people" size={30}/><b>المجموعة دي لسه فاضية</b><p>ضيف طالب أو قائمة أسماء.</p></div>}
              </section>
              {archivedPeople.length>0&&<details className="panel folded"><summary>الطلبة / العملاء المتوقفين ({archivedPeople.length})</summary>{archivedPeople.map(s=><div className="history-row" key={s.id}><div><b>{s.name}</b><small>متوقف بداية من {monthLabel(s.leftAt)}</small></div><div className="row-actions"><button className="btn secondary tiny" disabled={mutationBusy} onClick={()=>toggleStudent(s)}><Icon name="restore" size={13}/> رجّعه</button>{canDeleteStudent(s,db.payments)&&<button className="icon-btn danger" disabled={mutationBusy} onClick={()=>deleteStudent(s)} title="حذف نهائي"><Icon name="trash" size={14}/></button>}</div></div>)}</details>}
              <div className="group-options"><button className="link-btn" disabled={mutationBusy} onClick={()=>toggleGroup(group)}><Icon name="archive" size={14}/> إيقاف المجموعة</button>{canDeleteGroup(group,db.students)&&<button className="link-btn destructive" disabled={mutationBusy} onClick={()=>deleteGroup(group)}><Icon name="trash" size={14}/> حذف المجموعة الفاضية</button>}</div>
            </>}
          </>:<div className="panel empty group-empty"><Icon name="groups" size={32}/><b>لسه مفيش مجموعات نشطة</b><p>ابدأ بإضافة مجموعة أو باقة.</p><button className="btn primary" disabled={mutationBusy} onClick={()=>openModal({type:"group"})}>إضافة أول مجموعة</button></div>}
          {archivedGroups.length>0&&<details className="panel folded"><summary>المجموعات المتوقفة ({archivedGroups.length})</summary>{archivedGroups.map(g=><div className="history-row" key={g.id}><div><b>{g.name}</b><small>متوقفة من {monthLabel(g.archivedAt)} • المستحق: {money(groupCollections.get(g.id)?.due)}</small></div><button className="btn secondary tiny" disabled={mutationBusy} onClick={()=>toggleGroup(g)}><Icon name="restore" size={13}/> إعادة تفعيل</button></div>)}</details>}
        </>}
        {screen==='savings'&&<>
          <div className="page-heading"><div><p className="eyebrow">تحويشك</p><h1>فلوس على جنب</h1><p>أي مبلغ بتحوشه مش بيتحسب مصروف.</p></div></div>
          <section className="savings-card"><span>إجمالي التحويش الحالي</span><strong>{money(saved)}</strong><p>فلوس منفصلة عن المتاح للصرف.</p></section>
          <div className="main-actions"><button className="btn primary" disabled={mutationBusy} onClick={()=>openModal({type:"savings"})}><Icon name="plus"/> حوش أو رجّع مبلغ</button><button className="btn secondary" disabled={mutationBusy} onClick={()=>openModal({type:"balance"})}><Icon name="edit"/> ظبط الرصيد</button></div>
          <section className="panel"><div className="panel-head"><h2>حركات التحويش</h2><small>{db.savings.length} حركة</small></div>{db.savings.length?[...db.savings].sort((a,b)=>b.date.localeCompare(a.date)).map(x=><div className="history-row" key={x.id}><div><b>{x.amount>0?'حوشّت':'رجّعت'} {money(Math.abs(x.amount))}</b><small>{dateLabel(x.date)}{x.note?` • ${x.note}`:''}</small></div><button className="icon-btn danger" aria-label="حذف الحركة" disabled={mutationBusy} onClick={()=>removeSaving(x.id)}><Icon name="trash" size={17}/></button></div>):<div className="empty"><b>لسه مفيش حركات تحويش</b><p>سجل أول حركة تحويش.</p></div>}</section>
        </>}
        {screen==='settings'&&<>
          <div className="page-heading"><div><h1>الإعدادات</h1><p>بيانات الحساب محفوظة في قاعدة البيانات.</p></div></div>
          {accountPanel}
          {backupPanel}
          {logoutPanel}
          <div className="legal-links"><a href="/privacy.html">سياسة الخصوصية</a><a href="/terms.html">شروط الاستخدام</a></div>
          <footer className="developer-credit" dir="ltr" lang="en">Developed by <strong>Mohamed Abdelwahab</strong></footer>
        </>}
      </main>
    </div>
    <nav className="nav-mobile" aria-label="التنقل">{tabs.map(([key,title,icon])=><button key={key} onClick={()=>{setScreen(key);setViewAll(false);window.scrollTo({top:0,behavior:'instant'});}} className={screen===key?'active':''}><Icon name={icon} size={19}/><span>{title}</span></button>)}</nav>
    {expenseOpen?.mode==='delete' ? <DeleteExpenseForm expense={expenseOpen.original} save={(original,next)=>onChangeExpense(original,next,expenseOpen.revision)} close={()=>setExpenseOpen(null)}/> : expenseOpen&&<ExpenseForm mode={expenseOpen.mode} original={expenseOpen.original} save={expenseOpen.mode==='edit' ? next=>onChangeExpense(expenseOpen.original,next,expenseOpen.revision) : next=>onAddExpense(next,expenseOpen.revision)} close={()=>setExpenseOpen(null)}/>}
    {modal?.type==='group'&&<GroupForm group={modal.group} month={month} save={saveGroup} close={closeModal}/>}
    {modal?.type==='student'&&<StudentForm student={modal.student} groups={visibleGroups} defaultGroup={group?.id||''} month={month} save={saveStudent} close={closeModal}/>}
    {modal?.type==='bulk'&&group&&<BulkForm group={group} month={month} add={bulkAdd} close={closeModal}/>}
    {modal?.type==='payment'&&db.students.some(s=>s.id===modal.studentId)&&<PaymentForm student={db.students.find(s=>s.id===modal.studentId)} db={db} month={month} add={addPayment} remove={deletePayment} close={closeModal}/>}
    {modal?.type==='savings'&&<SavingsForm save={savingsSave} close={closeModal}/>}
    {modal?.type==='balance'&&<BalanceForm cash={cash} saved={saved} onSave={balanceSave} close={closeModal}/>}
    {toast&&<div className="toast" role="status"><span>{toast}</span><button onClick={()=>setToast('')} aria-label="إغلاق"><Icon name="close" size={15}/></button></div>}
  </div>;
}
const expenseVisuals={
  transport:['bus','مواصلات'], study:['book','كلية ودراسة'], food:['food','أكل وشرب'],
  shopping:['bag','مشتريات'], subscription:['wifi','اشتراكات'], outing:['cup','خروجات'],
  fitness:['dumbbell','رياضة'], wellness:['heart','صحة'], misc:['sparkle','متفرقات']
};
function ExpenseRows({expenses,edit,remove,repeat,readOnly=false}){
 return <div className="expense-list">{expenses.map(e=>{const type=getExpenseVisual(e);const [icon,label]=expenseVisuals[type];return <div className="expense-row" key={e.id}>
 <span className={`expense-marker expense-${type}`} title={label}><Icon name={icon} size={17}/></span>
 <div className="expense-detail"><strong>{e.description||e.category||'مصروف'}</strong><small>{dateLabel(e.date)}{e.description&&e.category&&e.category!=='متفرقات'?` • ${e.category}`:''}</small></div>
 <b className="expense-amount">{money(e.amount)}</b>
 <button className="icon-btn repeat-btn" aria-label={`تكرار مصروف ${e.description||e.category||money(e.amount)} بتاريخ اليوم`} title="تكرار المصروف اليوم" disabled={readOnly} onClick={()=>repeat(e)}><Icon name="repeat" size={17}/></button>
 <button className="icon-btn" aria-label="تعديل المصروف" title="تعديل" disabled={readOnly} onClick={()=>edit(e)}><Icon name="edit" size={17}/></button>
 <button className="icon-btn danger" aria-label="حذف المصروف" title="حذف" disabled={readOnly} onClick={()=>remove(e)}><Icon name="trash" size={16}/></button>
 </div>;})}</div>;
}
function MonthCompare({data,month}){
 if(data.isFuture)return null;
 const {current,earlier,previous,isOngoing,cutoff,previousCutoff,difference,percent,max}=data;
 return <section className="panel compare-panel" aria-label="مقارنة المصروفات بين الشهور">
   <div className="panel-head"><h2><Icon name="chart" size={19}/> مقارنة الشهور</h2><small>{isOngoing?'لنفس عدد الأيام':'شهر كامل'}</small></div>
   <div className="compare-content">
     <div className="compare-line"><div className="compare-label"><span>{monthLabel(month)}{isOngoing?` (1–${cutoff})`:''}</span><b>{money(current)}</b></div><div className="compare-track"><span className="compare-bar current" style={{width:`${current/max*100}%`}}/></div></div>
     <div className="compare-line"><div className="compare-label"><span>{monthLabel(previous)}{isOngoing?` (1–${previousCutoff})`:''}</span><b>{money(earlier)}</b></div><div className="compare-track"><span className="compare-bar previous" style={{width:`${earlier/max*100}%`}}/></div></div>
     <p className="compare-foot">{earlier===0?'مفيش مصاريف مسجلة للشهر السابق، فالمقارنة مش كافية للحكم على صرفك.':difference===0?'مصروفك مساوي للشهر السابق في الفترة المقارنة.':`${difference>0?'صرفت زيادة':'وفّرت'} ${money(Math.abs(difference))} (${number(Math.abs(percent))}%) عن الفترة السابقة.`}</p>
   </div>
 </section>;
}
