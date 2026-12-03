import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { database } from '@/lib/db';
import { validateOrigin } from '@/lib/auth';
import { readJSON } from '@/lib/http';
import { login, logout, AccessError } from '@/lib/users';
import { databaseUnavailable, temporarilyUnavailable } from '@/lib/service-errors';
const sessionCookie = {
  httpOnly: true,
  sameSite: 'strict' as const,
  path: '/',
  maxAge: 28800,
};

function sessionSecure(request: Request) {
  return process.env.PADOVA_QA === '1' || new URL(request.url).protocol === 'https:';
}

export async function POST(request: Request) {
  try {
    validateOrigin(request);
    const result = await login(await database(), await readJSON(request, 4096));
    // Next.js route handlers must set cookies on the response object so Set-Cookie
    // reaches the browser on Vercel (cookies().set alone can silently no-op).
    const response = NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'no-store' } },
    );
    response.cookies.set('padova_session', result.token, {
      ...sessionCookie,
      secure: sessionSecure(request),
    });
    return response;
  } catch (e) {
    const originRejected =
      e instanceof Error && /origin rejected/i.test(e.message);
    const qaHosted =
      process.env.PADOVA_QA === '1' ||
      /qa\.padovatravel\.com/i.test(String(process.env.PADOVA_PUBLIC_APP_URL || ''));
    return NextResponse.json(
      {
        error:
          e instanceof AccessError
            ? e.message
            : databaseUnavailable(e)
              ? temporarilyUnavailable
              : originRejected
                ? qaHosted
                  ? 'Sign-in rejected. Reload https://qa.padovatravel.com and try again from that tab.'
                  : 'Sign-in rejected. Open http://127.0.0.1:3000 and try again.'
                // Do not say “credentials” here — that made the login UI treat
                // unknown/server failures as a wrong-password field error.
                : 'Unable to sign in. Please try again.',
      },
      {
        status:
          e instanceof AccessError
            ? e.status
            : databaseUnavailable(e)
              ? 503
              : originRejected
                ? 403
                : 400,
      },
    );
  }
}
export async function DELETE(request: Request) {
  try {
    validateOrigin(request);
    const c = await cookies(),
      token = c.get('padova_session')?.value;
    if (token) await logout(await database(), token);
    const response = NextResponse.json({ ok: true });
    response.cookies.set('padova_session', '', {
      ...sessionCookie,
      secure: sessionSecure(request),
      maxAge: 0,
    });
    return response;
  } catch {
    return NextResponse.json({ error: 'Request rejected' }, { status: 400 });
  }
}
