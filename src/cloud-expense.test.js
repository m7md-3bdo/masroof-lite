import test from 'node:test';
import assert from 'node:assert/strict';
import {expenseCents,expenseRequest,expenseChangeRequest} from './cloud-expense.js';
const user='11111111-1111-4111-8111-111111111111',id='22222222-2222-4222-8222-222222222222';
test('exact cents and rejection of invalid financial amounts',()=>{assert.equal(expenseCents('12.34'),1234);assert.equal(expenseCents('0.01'),1);assert.equal(expenseCents('1.2'),120);for(const x of ['0','-1','1.234','Infinity','1e3','9007199254740992'])assert.throws(()=>expenseCents(x));});
test('expense request preserves operation id on retry and uses expected account',()=>{const e={id,date:'2026-11-25',amount:'12.34',description:'test',category:'متفرقات'};const p=expenseRequest(user,e);assert.deepEqual(p,expenseRequest(user,e));assert.equal(p.p_id,id);assert.equal(p.p_expected_user_id,user);assert.equal(p.p_amount_cents,1234);assert.throws(()=>expenseRequest(user,{...e,id:'bad'}));});

test('edit sends original values and preserves identity and activity',()=>{const e={id,date:'2026-11-25',amount:20,description:'test',category:'متفرقات',activity:'legacy'};const r=expenseChangeRequest(user,e,{...e,amount:'25.50'});assert.equal(r.p_old.amount_cents,2000);assert.equal(r.p_new.amount_cents,2550);assert.equal(r.p_new.activity,'legacy');assert.equal(r.p_expected_user_id,user);assert.throws(()=>expenseChangeRequest(user,e,{...e,id:user}));assert.deepEqual(r,expenseChangeRequest(user,e,{...e,amount:'25.50'}));});
test('delete sends expected snapshot, not a replacement row',()=>{const e={id,date:'2026-11-25',amount:20,description:'test',category:'متفرقات'};const r=expenseChangeRequest(user,e);assert.equal(r.p_new,null);assert.equal(r.p_id,id);assert.equal(r.p_old.amount_cents,2000);});
