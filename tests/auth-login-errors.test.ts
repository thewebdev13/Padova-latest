import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classifyLoginError } from '../src/lib/auth-login-errors';

describe('classifyLoginError', () => {
  it('maps 401 invalid email/password onto the password field only', () => {
    const c = classifyLoginError({
      status: 401,
      message: 'Invalid email or password',
    });
    assert.equal(c.kind, 'credentials');
    assert.equal(c.passwordField, 'Invalid email or password');
    assert.equal(c.banner, '');
  });

  it('does not treat origin rejection as wrong password', () => {
    const c = classifyLoginError({
      status: 403,
      message:
        'Sign-in rejected. Reload https://qa.padovatravel.com and try again from that tab.',
    });
    assert.equal(c.kind, 'origin');
    assert.equal(c.passwordField, null);
    assert.match(c.banner, /Reload https:\/\/qa\.padovatravel\.com/);
  });

  it('does not treat throttle as wrong password', () => {
    const c = classifyLoginError({
      status: 429,
      message: 'Too many attempts; try again in 15 minutes',
    });
    assert.equal(c.kind, 'throttle');
    assert.equal(c.passwordField, null);
    assert.match(c.banner, /Too many attempts/);
  });

  it('does not treat DB/Auth unavailable as wrong password', () => {
    const c = classifyLoginError({
      status: 503,
      message: 'Padova is temporarily unavailable. Please retry shortly.',
    });
    assert.equal(c.kind, 'unavailable');
    assert.equal(c.passwordField, null);
    assert.match(c.banner, /temporarily unavailable/);
  });

  it('does not map generic unable-to-sign-in onto the password field', () => {
    const c = classifyLoginError({
      status: 400,
      message: 'Unable to sign in. Please try again.',
    });
    assert.equal(c.kind, 'other');
    assert.equal(c.passwordField, null);
    assert.match(c.banner, /Unable to sign in/);
  });

  it('classifies client timeout without implying wrong password', () => {
    const c = classifyLoginError({ timedOut: true });
    assert.equal(c.kind, 'timeout');
    assert.equal(c.passwordField, null);
    assert.match(c.banner, /taking too long/);
  });
});
