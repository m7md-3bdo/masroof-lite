export function isPublicConfig(url, key) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && /^[a-z0-9-]+\.supabase\.co$/.test(parsed.hostname)
      && !parsed.username && !parsed.password && !parsed.port && parsed.pathname === '/'
      && !parsed.search && !parsed.hash && /^sb_publishable_[A-Za-z0-9_-]+$/.test(key);
  } catch { return false; }
}

export function authRedirect(origin, recovery = false) {
  const url = new URL('/', origin);
  if (recovery) url.searchParams.set('auth', 'recovery');
  return url.href;
}

export function canUseSession(session) {
  return Boolean(session?.user?.id && session.user.email_confirmed_at && session.access_token
    && Number.isFinite(session.expires_at) && session.expires_at > Date.now() / 1000);
}

// Accept Latin and Arabic decimal digits from mobile keyboards.
export function normalizeConfirmationCode(value) {
  return String(value).replace(/[٠-٩۰-۹]/g, c => String(c.charCodeAt(0) - (c >= '۰' ? 0x06f0 : 0x0660))).replace(/[^0-9]/g, '').slice(0, 10);
}
export function isConfirmationCode(value) {
  return /^[0-9]{6,10}$/.test(value);
}

// Recovery OTP length matches the project's Supabase Auth configuration.
export function isRecoveryCode(value) {
  return typeof value === 'string' && /^[0-9]{8}$/.test(value);
}
