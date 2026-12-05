import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDisplayName, initialDisplayName, greetingName, ensureDisplayProfile } from './profile.js';

test('display names normalize spacing and control characters and are limited to 120 characters', () => {
  assert.equal(normalizeDisplayName('  محمد   عبد الوهاب  '), 'محمد عبد الوهاب');
  assert.equal(normalizeDisplayName('محمد\u202e أحمد\n'), 'محمد أحمد');
  assert.equal(normalizeDisplayName(null), '');
  assert.equal(Array.from(normalizeDisplayName('😀'.repeat(150))).length, 120);
});
test('signup name wins over Google metadata and no email or permissions become a display name', () => {
  assert.equal(initialDisplayName({user_metadata:{display_name:'محمد',full_name:'Different'}}), 'محمد');
  assert.equal(initialDisplayName({user_metadata:{full_name:'Google Name'}}), 'Google Name');
  assert.equal(initialDisplayName({email:'private@example.com',user_metadata:{role:'admin'}}), '');
});
test('greeting shows first name without altering stored full name', () => {
  assert.equal(greetingName('محمد عبد الوهاب'), 'محمد');
  assert.equal(greetingName(''), '');
});

test('Google identity data and given name fill missing top-level names without using email',()=>{
 assert.equal(initialDisplayName({identities:[{provider:'google',identity_data:{full_name:'محمد عبد الوهاب'}}]}),'محمد عبد الوهاب');
 assert.equal(initialDisplayName({user_metadata:{given_name:'محمد'}}),'محمد');
 assert.equal(initialDisplayName({identities:[{provider:'email',identity_data:{name:'Ignore'}}]}),'');
});
test('profile repair is scoped to the user and original empty name, and preserves saved names',async()=>{
 const calls=[]; let stored='';
 const client={rpc:async(name,args)=>{calls.push([name,args]);return {data:stored,error:null};},from(table){calls.push(table);return {update(values){calls.push(values);return {eq(key,value){calls.push([key,value]);return {async eq(key2,value2){calls.push([key2,value2]);return {error:null};}};}};}};}};
 const user={id:'account-a',user_metadata:{name:'محمد عبد الوهاب'}};
 assert.equal(await ensureDisplayProfile(client,user),true);
 assert.deepEqual(calls,[['ensure_my_profile',{p_expected_user_id:'account-a',p_display_name:'محمد عبد الوهاب'}],'profiles',{display_name:'محمد عبد الوهاب'},['user_id','account-a'],['display_name','']]);
 calls.length=0;stored='My chosen name';await ensureDisplayProfile(client,user);assert.equal(calls.length,1);
 calls.length=0;stored='';await ensureDisplayProfile(client,{id:'account-a'});assert.equal(calls.length,1);
});
