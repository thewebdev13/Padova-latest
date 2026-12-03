/**
 * Classify /api/auth failure responses for the login form.
 * Wrong-password UI must only appear for real credential failures — never for
 * origin rejection, throttle lockout, or temporary DB/Auth outages.
 */

export type LoginErrorKind =
  | 'credentials'
  | 'origin'
  | 'throttle'
  | 'unavailable'
  | 'timeout'
  | 'other';

export type ClassifiedLoginError = {
  kind: LoginErrorKind;
  message: string;
  /** Inline password field only for true credential failures. */
  passwordField: string | null;
  /** Banner / FormAlert text (always set for non-empty message). */
  banner: string;
};

const CREDENTIAL_MESSAGE = /invalid email or password/i;
const ORIGIN_MESSAGE = /sign-in rejected|origin rejected|reload https:\/\/qa\.padovatravel\.com/i;
const THROTTLE_MESSAGE = /too many attempts|try again in 15/i;
const UNAVAILABLE_MESSAGE =
  /temporarily unavailable|authentication provider unavailable|configure the private session-encryption|supabase auth is not configured/i;

export function classifyLoginError(input: {
  status?: number | null;
  message?: string | null;
  timedOut?: boolean;
}): ClassifiedLoginError {
  if (input.timedOut) {
    const message = 'Sign-in is taking too long. Check your connection and try again.';
    return { kind: 'timeout', message, passwordField: null, banner: message };
  }

  const status = input.status ?? 0;
  const message = String(input.message || '').trim() || 'Unable to continue';

  if (status === 429 || THROTTLE_MESSAGE.test(message)) {
    const text = THROTTLE_MESSAGE.test(message)
      ? message
      : 'Too many attempts; try again in 15 minutes';
    return { kind: 'throttle', message: text, passwordField: null, banner: text };
  }

  if (status === 403 || ORIGIN_MESSAGE.test(message)) {
    return { kind: 'origin', message, passwordField: null, banner: message };
  }

  if (status === 503 || UNAVAILABLE_MESSAGE.test(message)) {
    return { kind: 'unavailable', message, passwordField: null, banner: message };
  }

  // True bad password / inactive / unconfirmed — AccessError 401 from users.login.
  if (status === 401 || CREDENTIAL_MESSAGE.test(message)) {
    const text = CREDENTIAL_MESSAGE.test(message) ? message : 'Invalid email or password';
    return { kind: 'credentials', message: text, passwordField: text, banner: '' };
  }

  // Generic / unknown — never imply wrong password via "credentials" wording.
  return { kind: 'other', message, passwordField: null, banner: message };
}
