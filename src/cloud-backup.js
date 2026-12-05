import { cents, monthDate } from './cloud-mutations.js';
import { migrate } from './ledger.js';
const fail = msg => {throw Error(msg || 'ملف النسخة غير صالح. لم يتم تغيير أي بيانات.');};
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const arr=x=>Array.isArray(x)?x:fail();
const text=(x,max=2000,required=false)=>typeof x==='string'&&x.length<=max&&(!required||x.trim())?x:fail();
const id=x=>text(x,200,true);
const date=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||x<'1900-01-01'||!Number.isFinite(Date.parse(x+'T00:00:00Z'))||new Date(x+'T00:00:00Z').toISOString().slice(0,10)!==x)fail('تاريخ غير صالح في النسخة.');return x;};
const month=x=>monthDate(x);
const optionalMonth=x=>x==null?null:month(x);
const money=(x,options)=>{if(typeof x!=='number'&&typeof x!=='string')fail('مبلغ غير صالح.');return cents(x,options);};
const rate=r=>{if(!object(r)||!['standard','custom','exempt'].includes(r.type))fail();return {rate_type:r.type,amount_cents:r.type==='custom'?money(r.amount):null};};
const distinct=(rows,key)=>{const seen=new Set();for(const r of rows){const k=key(r);if(seen.has(k))fail('معرّفات أو تواريخ مكررة في النسخة.');seen.add(k);}return rows;};
const byId=rows=>distinct(rows,r=>r.legacy_id);
export function hasLedgerData(db){return ['groups','students','payments','expenses','savings'].some(k=>db[k].length>0)||db.settings.openingCash!==null||db.settings.openingSavings!==0;}
export function prepareBackup(raw){
 if(!object(raw)||![undefined,3,4,5].includes(raw.version))fail('إصدار النسخة غير مدعوم.');
 for(const k of ['students','payments','expenses'])arr(raw[k]);
 if(raw.savings!==undefined)arr(raw.savings);
 if(raw.settings!==undefined&&!object(raw.settings))fail();
 const legacy=!Array.isArray(raw.groups);
 if(legacy){if(raw.version===4||raw.version===5||raw.groups!==undefined)fail();for(const s of raw.students){id(s.id);id(s.groupId||s.grade);if(s.fee!==undefined)money(s.fee);if(s.joinedAt!=null)month(s.joinedAt);}}
 else {for(const g of raw.groups){money(g.fee);if(g.feeHistory!==undefined){for(const h of arr(g.feeHistory)) {month(h.month);money(h.fee);}}}for(const s of raw.students){if(s.joinedAt!=null)month(s.joinedAt);if(s.membership!==undefined)arr(s.membership);if(s.pricing!==undefined)arr(s.pricing);if(s.monthRates!==undefined&&!object(s.monthRates))fail();}}
 const db=migrate(raw);
 const groups=byId(db.groups.map(g=>({legacy_id:id(g.id),name:text(g.name,200,true),fee_cents:money(g.fee),archived_month:optionalMonth(g.archivedAt),history:distinct(g.feeHistory.map(h=>({effective_month:month(h.month),fee_cents:money(h.fee)})),h=>h.effective_month)})));
 const groupIds=new Set(groups.map(g=>g.legacy_id));const group=x=>{if(!groupIds.has(x))fail('مجموعة غير موجودة في النسخة.');return x;};
 const students=byId(db.students.map(s=>({legacy_id:id(s.id),name:text(s.name,200,true),group_id:group(s.groupId),joined_month:month(s.joinedAt),left_month:optionalMonth(s.leftAt),memberships:distinct(s.membership.map(m=>({effective_month:month(m.month),group_id:group(m.groupId)})),m=>m.effective_month),pricing:distinct(s.pricing.map(p=>({effective_month:month(p.month),...rate(p)})),p=>p.effective_month),month_rates:Object.entries(s.monthRates).map(([m,p])=>({effective_month:month(m),...rate(p)}))})));
 const studentIds=new Set(students.map(s=>s.legacy_id));
 const payments=byId(db.payments.map(p=>{if(!studentIds.has(p.studentId))fail('دفعة مرتبطة بطالب غير موجود.');return {legacy_id:id(p.id),student_id:p.studentId,subscription_month:month(p.month),paid_on:date(p.date),amount_cents:money(p.amount,{zero:false}),memo:text(p.memo??'')};}));
 const expenses=byId(db.expenses.map(e=>({legacy_id:id(e.id),spent_on:date(e.date),amount_cents:money(e.amount,{zero:false}),description:text(e.description??''),category:text(e.category||'متفرقات',200,true),activity:text(e.activity??'')})));
 const savings=byId(db.savings.map(s=>({legacy_id:id(s.id),moved_on:date(s.date),amount_cents:money(s.amount,{signed:true,zero:false}),note:text(s.note??'')})));
 return {source_version:legacy?3:4,groups,students,payments,expenses,savings,settings:{opening_cash_cents:db.settings.openingCash===null?null:money(db.settings.openingCash,{signed:true}),opening_savings_cents:money(db.settings.openingSavings,{signed:true})}};
}
export function exportBackup(db,now=new Date()){return JSON.stringify({version:4,exportedAt:now.toISOString(),...db},null,2);}
export function backupSummary(p){return {groups:p.groups.length,students:p.students.length,payments:p.payments.length,expenses:p.expenses.length,savings:p.savings.length,paid:p.payments.reduce((n,x)=>n+BigInt(x.amount_cents),0n).toString(),spent:p.expenses.reduce((n,x)=>n+BigInt(x.amount_cents),0n).toString()};}
