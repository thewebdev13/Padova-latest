import type { SQL, Row } from './db';

// Descriptive corrections project over immutable acquisition facts. Ownership,
// quantities, basis, parties and financial movements are never replaced here.
export async function effectiveAsset(tx: SQL, asset: Row): Promise<Row> {
  const revisions = (
    await tx.query(
      "SELECT result FROM commands WHERE kind='revise_asset' AND payload->>'asset_id'=$1 AND result IS NOT NULL ORDER BY created_at,id",
      [asset.id],
    )
  ).rows;
  return { ...asset, ...(revisions.at(-1)?.result ?? {}), edit_version: revisions.length };
}

/** Batch revise_asset projection — avoids N+1 on list snapshot. */
export async function effectiveAssets(tx: SQL, assets: Row[]): Promise<Row[]> {
  if (!assets.length) return [];
  const ids = assets.map((a) => String(a.id));
  const revisions = (
    await tx.query(
      `SELECT payload->>'asset_id' AS asset_id, result
       FROM commands
       WHERE kind='revise_asset' AND result IS NOT NULL
         AND payload->>'asset_id' = ANY($1::text[])
       ORDER BY created_at, id`,
      [ids],
    )
  ).rows as { asset_id: string; result: Row }[];
  const latest = new Map<string, { result: Row; count: number }>();
  for (const row of revisions) {
    const key = String(row.asset_id);
    const prev = latest.get(key);
    latest.set(key, { result: row.result, count: (prev?.count ?? 0) + 1 });
  }
  return assets.map((asset) => {
    const rev = latest.get(String(asset.id));
    return { ...asset, ...(rev?.result ?? {}), edit_version: rev?.count ?? 0 };
  });
}
