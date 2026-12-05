import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPublicConfig, authRedirect, canUseSession } from './auth-config.js';
test('only hosted HTTPS URLs and publishable keys are accepted', () => {
  assert.equal(isPublicConfig('https://example.supabase.co', 'sb_publishable_example'), true);
  for (const url of ['http://example.supabase.co', 'https://example.supabase.co.evil.test', 'https://example.supabase.co/path']) assert.equal(isPublicConfig(url, 'sb_publishable_example'), false);
  for (const key of ['sb_secret_example', 'service_role', '']) assert.equal(isPublicConfig('https://example.supabase.co', key), false);
});
test('redirects stay on the app origin', () => {
  assert.equal(authRedirect('http://localhost:5173'), 'http://localhost:5173/');
  assert.equal(authRedirect('http://localhost:5173', true), 'http://localhost:5173/?auth=recovery');
});
test('absent, expired and unconfirmed sessions cannot open the authenticated screen', () => {
  const session = { user:{id:'test',email_confirmed_at:'2026-01-01'}, access_token:'test',expires_at:Date.now()/1000+60 };
  assert.equal(canUseSession(session), true);
  assert.equal(canUseSession(null), false);
  assert.equal(canUseSession({...session,expires_at:1}), false);
  assert.equal(canUseSession({...session,user:{id:'test'}}), false);
});

test('confirmation codes accept Arabic digits and reject incomplete or nonnumeric codes', async () => {
  const { normalizeConfirmationCode, isConfirmationCode } = await import('./auth-config.js');
  assert.equal(normalizeConfirmationCode('١٢٣ ۴۵۶'), '123456');
  assert.equal(isConfirmationCode('123456'), true);
  assert.equal(isConfirmationCode('12345678'), true);
  assert.equal(isConfirmationCode('12345'), false);
  assert.equal(isConfirmationCode('12345x'), false);
  assert.equal(isConfirmationCode('12345678901'), false);
});

test('recovery OTP must contain exactly eight digits, including leading zeros', async () => {
  const { isRecoveryCode, normalizeConfirmationCode } = await import('./auth-config.js');
  assert.equal(isRecoveryCode('01234567'), true);
  assert.equal(isRecoveryCode(normalizeConfirmationCode('٠١٢٣٤٥٦٧')), true);
  for (const code of ['123456', '1234567', '123456789', '1234567a', 12345678, null]) assert.equal(isRecoveryCode(code), false);
});
