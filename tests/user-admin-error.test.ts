import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { AccessError, userAdminError } from '../src/lib/users';

test('a missing access-change reason is not reported as a duplicate email', () => {
  const parsed = z.object({ reason: z.string().trim().min(3) }).safeParse({ reason: '' });
  assert.equal(parsed.success, false);
  if (parsed.success) return;
  const result = userAdminError(parsed.error);
  assert.equal(result.status, 400);
  assert.match(result.error, /reason/i);
  assert.doesNotMatch(result.error, /unique|email is already/i);
});

test('a duplicate email stays a field clash, and access errors keep their message', () => {
  assert.deepEqual(userAdminError({ code: '23505' }), {
    error: 'That email is already used by another account.',
    status: 400,
  });
  assert.deepEqual(userAdminError(new AccessError('Only an Owner may administer Owner accounts')), {
    error: 'Only an Owner may administer Owner accounts',
    status: 403,
  });
});
