import { defaultData, isMonth } from './ledger.js';
const tables = ['groups','group_fee_history','students','student_memberships','student_pricing','student_month_rates','payments','expenses','savings','settings','profiles'];
function money(cents) {
  if (typeof cents === 'string' && /^-?\d+$/.test(cents)) cents = Number(cents);
  if (!Number.isSafeInteger(cents)) throw new Error('Invalid amount');
  return cents / 100;
}
function month(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-01$/.test(date) || !isMonth(date.slice(0,7))) throw new Error('Invalid month');
  return date.slice(0,7);
}
const optionalMonth = v => v == null ? null : month(v);
function pricing(row) {
  if (!['standard','custom','exempt'].includes(row.rate_type)) throw new Error('Invalid rate');
  return row.rate_type === 'custom' ? {type:'custom',amount:money(row.amount_cents)} : {type:row.rate_type};
}
export function decodeLedger(payload, userId) {
  if (!userId || payload?.user_id !== userId) throw new Error('Account mismatch');
  for (const t of tables) {
    if (!Array.isArray(payload[t]) || payload[t].some(row => row?.user_id !== userId)) throw new Error('Invalid snapshot ownership');
  }
  if (payload.settings.length>1 || payload.profiles.length>1) throw new Error('Invalid account records');
  const db = defaultData();
  db.groups = payload.groups.map(g => ({id:g.id,name:g.name,fee:money(g.fee_cents),archivedAt:optionalMonth(g.archived_month),feeHistory:payload.group_fee_history.filter(x=>x.group_id===g.id).map(x=>({month:month(x.effective_month),fee:money(x.fee_cents)}))}));
  db.students = payload.students.map(s => ({id:s.id,name:s.name,groupId:s.group_id,joinedAt:month(s.joined_month),leftAt:optionalMonth(s.left_month),membership:payload.student_memberships.filter(x=>x.student_id===s.id).map(x=>({month:month(x.effective_month),groupId:x.group_id})),pricing:payload.student_pricing.filter(x=>x.student_id===s.id).map(x=>({month:month(x.effective_month),...pricing(x)})),monthRates:Object.fromEntries(payload.student_month_rates.filter(x=>x.student_id===s.id).map(x=>[month(x.effective_month),pricing(x)]))}));
  db.payments = payload.payments.map(p=>({id:p.id,studentId:p.student_id,month:month(p.subscription_month),date:p.paid_on,amount:money(p.amount_cents),memo:p.memo}));
  db.expenses = payload.expenses.map(e=>({id:e.id,date:e.spent_on,amount:money(e.amount_cents),description:e.description,category:e.category,activity:e.activity}));
  db.savings = payload.savings.map(s=>({id:s.id,date:s.moved_on,amount:money(s.amount_cents),note:s.note}));
  const settings=payload.settings[0];
  if(settings) db.settings={openingCash:settings.opening_cash_cents===null?null:money(settings.opening_cash_cents),openingSavings:money(settings.opening_savings_cents)};
  return {db,displayName:payload.profiles[0]?.display_name || ''};
}
