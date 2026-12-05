export function expenseCents(value) {
  const s=String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) throw new Error('اكتب مبلغ صحيح بحد أقصى رقمين بعد العلامة العشرية.');
  const [whole, fraction='']=s.split('.');
  const cents=Number(BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0')));
  if (!Number.isSafeInteger(cents)||cents<=0) throw new Error('اكتب مبلغ أكبر من صفر وفي الحدود المسموحة.');
  return cents;
}
export function expenseRequest(userId, expense) {
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if(!uuid.test(userId)||!uuid.test(expense.id)) throw new Error('Invalid identifier');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(expense.date)) throw new Error('Invalid date');
  if(typeof expense.description!=='string'||expense.description.length>2000||typeof expense.category!=='string'||!expense.category.trim()||expense.category.length>200) throw new Error('Invalid description or category');
  return {p_expected_user_id:userId,p_id:expense.id,p_spent_on:expense.date,p_amount_cents:expenseCents(expense.amount),p_description:expense.description,p_category:expense.category,p_activity:expense.activity ?? ''};
}

// Compare the values originally loaded, not the latest values on a different device.
export function expenseChangeRequest(userId, original, next = null) {
  const old = expenseRequest(userId, original);
  if (next && next.id !== original.id) throw new Error('Expense identity mismatch');
  const fields = p => ({spent_on:p.p_spent_on, amount_cents:p.p_amount_cents, description:p.p_description, category:p.p_category, activity:p.p_activity});
  return {p_expected_user_id:userId,p_id:old.p_id,p_old:fields(old),p_new:next ? fields(expenseRequest(userId,next)) : null};
}
