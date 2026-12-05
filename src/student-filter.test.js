import test from 'node:test';
import assert from 'node:assert/strict';
import { rankStudents, searchRankedStudents, filterRankedStudents, monthlyCollectionSummary, activeInMonth } from './ledger.js';
const month = '2026-11';
const groups = [{id:'g', fee:100}];
const student = (id,name,rule,extra={}) => ({id,name,groupId:'g',joinedAt:'2026-01',pricing:rule?[{month:'2026-01',...rule}]:[],...extra});
const db = {groups, students:[student('a','أحمد'),student('b','باسم'),student('c','حسن'),student('d','داليا',{type:'exempt'}),student('e','سارة',{type:'custom',amount:50}),student('f','علي',{type:'custom',amount:0}),student('z','موقوف',null,{leftAt:month})],payments:[{studentId:'a',month,amount:100},{studentId:'b',month,amount:30},{studentId:'e',month,amount:50},{studentId:'c',month:'2026-10',amount:100},{studentId:'d',month,amount:10}]};
const ranked = rankStudents(db.students.filter(s=>activeInMonth(s,month,groups)));
const ids = status => filterRankedStudents(ranked,status,month,db).map(x=>x.student.id).sort();
test('payment filters distinguish paid, partial, unpaid, exempt and zero due',()=>{
 assert.deepEqual(ids('paid'),['a','e']); assert.deepEqual(ids('partial'),['b']); assert.deepEqual(ids('unpaid'),['c']); assert.deepEqual(ids('outstanding'),['b','c']); assert.deepEqual(ids('exempt'),['d']); assert.deepEqual(ids('special'),['d','e','f']); assert.deepEqual(ids('zero'),['f']);
});
test('status filters combine with Arabic search and retain original ranks and totals',()=>{
 const before=JSON.stringify(db); const totals=monthlyCollectionSummary(db,month,'g');
 const result=filterRankedStudents(searchRankedStudents(ranked,'ساره'),'special',month,db);
 assert.deepEqual(result,[ranked.find(r=>r.student.id==='e')]); assert.equal(JSON.stringify(db),before); assert.deepEqual(monthlyCollectionSummary(db,month,'g'),totals);
});
