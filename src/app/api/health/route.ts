import { productionHealth, productionHealthRead, qaHealth } from '@/lib/production-health';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Public availability booleans only; grants no access to application data. */
export async function GET() {
  const read = async () => {
    const { database } = await import('@/lib/db');
    return (await database()).query<{ checked_at: unknown }>(productionHealthRead);
  };
  // QA uses its own identity + real marker read — do not report 503 merely because
  // production identity checks are skipped.
  const result =
    process.env.PADOVA_QA === '1'
      ? await qaHealth(process.env, read)
      : await productionHealth(process.env, read);
  return Response.json(result, {
    status: result.status === 'healthy' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store, max-age=0' },
  });
}
