// Display names are presentation data, never authorization claims.
export function normalizeDisplayName(value) {
  if (typeof value !== 'string') return '';
  const clean = value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/gu, ' ').trim();
  return Array.from(clean).slice(0, 120).join('');
}
export function initialDisplayName(user) {
  const metadata = user?.user_metadata || {};
  const google = Array.isArray(user?.identities) ? user.identities.find(identity => identity?.provider === 'google')?.identity_data || {} : {};
  return [metadata.display_name, metadata.full_name, metadata.name, google.full_name, google.name, metadata.given_name, google.given_name].map(normalizeDisplayName).find(Boolean) || '';
}
export function greetingName(value) {
  return normalizeDisplayName(value).split(' ')[0] || '';
}

// Repair only an empty profile. Never replace a name saved by the user.
export async function ensureDisplayProfile(client, user) {
  const suggested = initialDisplayName(user);
  const {data, error} = await client.rpc('ensure_my_profile', {p_expected_user_id:user.id,p_display_name:suggested});
  if (error) throw error;
  if (typeof data !== 'string') throw Error('Invalid profile response');
  if (!normalizeDisplayName(data) && suggested) {
    // Compare the original value so a concurrent name edit is not overwritten.
    const result = await client.from('profiles').update({display_name:suggested}).eq('user_id',user.id).eq('display_name',data);
    if (result.error) return false;
  }
  return true;
}
