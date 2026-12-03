# QA login — webutopianexperts@gmail.com

## Why reset failed
“Invalid or expired recovery credentials” = that `#reset=` token was already used or replaced (every new Send reset link / admin recovery invalidates older tokens). Saving on a stale form always fails.

## Working sign-in (verified 200 + session)
- URL: https://qa.padovatravel.com
- Email: `webutopianexperts@gmail.com`
- Password: see `.tmp/qa-webutopian-password-set.json` → `password`

Hard refresh, **Back to sign in**, use the password above. Do not keep retrying an old reset form.
