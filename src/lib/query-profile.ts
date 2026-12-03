import { AsyncLocalStorage } from 'node:async_hooks';

/** Request-scoped SQL timing. Never stores params, rows, or financial values. */
export type QueryProfileEntry = {
  id: string;
  ms: number;
  rows: number;
  err?: boolean;
};

type Store = {
  entries: QueryProfileEntry[];
  connectMs: number[];
};

const als = new AsyncLocalStorage<Store>();

/** Collapse SQL to a stable identifier (no literals beyond structure). */
export function summarizeSql(sql: string): string {
  const compact = sql.replace(/\s+/g, ' ').trim();
  const head = compact.slice(0, 160);
  const kind = /^\s*(WITH|SELECT|INSERT|UPDATE|DELETE|SET|BEGIN|COMMIT|ROLLBACK)\b/i.exec(
    compact,
  )?.[1]?.toUpperCase();
  const from =
    /\bFROM\s+([a-zA-Z0-9_."]+)/i.exec(compact)?.[1] ??
    /\bUPDATE\s+([a-zA-Z0-9_."]+)/i.exec(compact)?.[1] ??
    /\bINTO\s+([a-zA-Z0-9_."]+)/i.exec(compact)?.[1] ??
    '';
  return `${kind || 'SQL'}:${from || head.slice(0, 40)}`;
}

export function queryProfileEnabled(): boolean {
  return process.env.PADOVA_QUERY_PROFILE === '1';
}

export function isQueryProfileActive(): boolean {
  return !!als.getStore();
}

export function runWithQueryProfile<T>(fn: () => Promise<T>): Promise<T> {
  return als.run({ entries: [], connectMs: [] }, fn);
}

export function recordQueryTiming(sql: string, ms: number, rows: number, err?: boolean) {
  const store = als.getStore();
  if (!store) return;
  store.entries.push({ id: summarizeSql(sql), ms, rows, err: err || undefined });
}

export function recordConnectTiming(ms: number) {
  const store = als.getStore();
  if (!store) return;
  store.connectMs.push(ms);
}

export function queryProfileReport(): {
  query_count: number;
  query_ms_sum: number;
  connect_count: number;
  connect_ms_sum: number;
  top: Array<{ id: string; calls: number; ms_sum: number; ms_max: number; rows_sum: number }>;
} | null {
  const store = als.getStore();
  if (!store) return null;
  const byId = new Map<
    string,
    { id: string; calls: number; ms_sum: number; ms_max: number; rows_sum: number }
  >();
  for (const e of store.entries) {
    const cur = byId.get(e.id) ?? {
      id: e.id,
      calls: 0,
      ms_sum: 0,
      ms_max: 0,
      rows_sum: 0,
    };
    cur.calls += 1;
    cur.ms_sum += e.ms;
    cur.ms_max = Math.max(cur.ms_max, e.ms);
    cur.rows_sum += e.rows;
    byId.set(e.id, cur);
  }
  const top = [...byId.values()].sort((a, b) => b.ms_sum - a.ms_sum).slice(0, 15);
  return {
    query_count: store.entries.length,
    query_ms_sum: store.entries.reduce((s, e) => s + e.ms, 0),
    connect_count: store.connectMs.length,
    connect_ms_sum: store.connectMs.reduce((s, n) => s + n, 0),
    top,
  };
}
