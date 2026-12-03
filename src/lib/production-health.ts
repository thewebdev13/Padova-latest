import { configuredDatabaseURL, PADOVA_PROJECT, PADOVA_QA_PROJECT } from './project';

// A fixed read of an installed, non-financial marker. No caller-supplied SQL or
// parameters, financial tables, staff sessions, migrations or writes are used.
export const productionHealthRead =
  "SELECT statement_timestamp() AS checked_at FROM padova.app_schema_versions WHERE version='20261028_existing_padova_adapter'";

function checkedAtIso(rows: { checked_at: unknown }[]) {
  const checkedAt = rows[0]?.checked_at;
  const timestamp = checkedAt instanceof Date ? checkedAt.toISOString() : checkedAt;
  if (typeof timestamp !== 'string' || !Number.isFinite(Date.parse(timestamp)))
    throw new Error('Installed marker missing');
  return timestamp;
}

/**
 * Hosted QA health: verifies the synthetic QA project identity, then performs the
 * same non-financial marker read. Never reports database reachable without a real check.
 * Never uses production project identity.
 */
export async function qaHealth(
  env: Record<string, string | undefined>,
  read: () => Promise<{ rows: { checked_at: unknown }[] }>,
) {
  if (
    env.PADOVA_QA !== '1' ||
    env.PADOVA_DATABASE_MODE !== 'supabase' ||
    env.PADOVA_QA_PROJECT_REF !== PADOVA_QA_PROJECT.ref ||
    env.SUPABASE_URL !== PADOVA_QA_PROJECT.url ||
    !configuredDatabaseURL(env)
  ) {
    return {
      status: 'unhealthy',
      environment: 'qa',
      application: 'reachable',
      database: 'not_checked',
    } as const;
  }
  try {
    const timestamp = checkedAtIso((await read()).rows);
    return {
      status: 'healthy',
      environment: 'qa',
      application: 'reachable',
      database: 'reachable',
      projectRef: PADOVA_QA_PROJECT.ref,
      checkedAt: timestamp,
    } as const;
  } catch {
    return {
      status: 'unhealthy',
      environment: 'qa',
      application: 'reachable',
      database: 'unavailable',
      projectRef: PADOVA_QA_PROJECT.ref,
    } as const;
  }
}

export async function productionHealth(
  env: Record<string, string | undefined>,
  read: () => Promise<{ rows: { checked_at: unknown }[] }>,
) {
  try {
    // Fail before constructing a connection when this is QA, local, or miswired.
    if (
      env.PADOVA_DATABASE_MODE !== 'supabase' ||
      env.PADOVA_QA !== '0' ||
      env.PADOVA_QA_PROJECT_REF ||
      env.SUPABASE_URL !== PADOVA_PROJECT.url ||
      !configuredDatabaseURL(env)
    )
      throw new Error('Production identity required');
  } catch {
    return {
      status: 'unhealthy',
      application: 'reachable',
      database: 'not_checked',
    } as const;
  }
  try {
    const timestamp = checkedAtIso((await read()).rows);
    return {
      status: 'healthy',
      application: 'reachable',
      database: 'reachable',
      projectRef: PADOVA_PROJECT.ref,
      checkedAt: timestamp,
    } as const;
  } catch {
    // Never return/log connection strings, database errors, credentials or rows.
    return {
      status: 'unhealthy',
      application: 'reachable',
      database: 'unavailable',
      projectRef: PADOVA_PROJECT.ref,
    } as const;
  }
}
