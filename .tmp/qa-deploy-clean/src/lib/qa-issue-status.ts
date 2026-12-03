/**
 * Plan Later: Report a problem window and issue status.
 * Soft triage only — never invents money or booking facts.
 */

export const QA_ISSUE_STATUSES = ['Open', 'Looking', 'Fixed', "Won't fix"] as const;

export type QaIssueStatus = (typeof QA_ISSUE_STATUSES)[number];

export function normalizeQaIssueStatus(raw: unknown): QaIssueStatus {
  const s = String(raw ?? '').trim();
  return (QA_ISSUE_STATUSES as readonly string[]).includes(s)
    ? (s as QaIssueStatus)
    : 'Open';
}

export function qaIssueStatusLabel(status: QaIssueStatus): string {
  return status;
}
