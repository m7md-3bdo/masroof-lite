const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function cents(value,{signed=false,zero=true}={}) {
 const s=String(value).trim();
 if(!/^-?\d+(?:\.\d{1,2})?$/.test(s))throw new Error('المبلغ لازم يكون صحيح وبحد أقصى رقمين عشريين.');
 const negative=s.startsWith('-'); const [w,f='']=s.replace(/^-/,'').split('.');
 const n=Number(BigInt(w)*100n+BigInt(f.padEnd(2,'0')))*(negative?-1:1);
 if(!Number.isSafeInteger(n)||(!signed&&n<0)||(!zero&&n===0))throw new Error('المبلغ خارج الحدود المسموحة.');
 return n===0?0:n;
}
export function monthDate(m){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)||m<'1900-01')throw Error('اختار شهر صحيح.');return m+'-01';}
export function mutationRequest(userId,revision,operationId,action,data){
 if(!uuid.test(userId)||!uuid.test(operationId)||!/^[a-f0-9]{64}$/.test(revision))throw Error('بيانات الحساب غير صالحة.');
 return {p_expected_user_id:userId,p_operation_id:operationId,p_revision:revision,p_action:action,p_data:data};
}
export function sameCommand(request,action,data){return request?.p_action===action&&JSON.stringify(request.p_data)===JSON.stringify(data);}
