// Pure rules for account data.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return EMAIL_RE.test(email) ? email : null;
}

export function isValidNewPassword(value) {
  return typeof value === 'string' && value.length >= 6;
}

/** Query for the login field, which takes either the username or the e-mail. */
export function loginFilter(identifier) {
  const value = String(identifier).trim().toLowerCase();
  return value.includes('@') ? { email: value } : { username: value };
}
