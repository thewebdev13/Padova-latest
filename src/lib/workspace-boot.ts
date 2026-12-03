/**
 * Multi-phase workspace boot labels (Prompt 5 coverage → critical).
 * Keep copy short and honest — never “Please wait…”.
 */

export type WorkspaceBootPhase =
  | 'signing_in'
  | 'coverage'
  | 'bookings'
  | 'ready'
  | 'error';

export const WORKSPACE_BOOT_STAGES = [
  { id: 'signing_in' as const, label: 'Signing in' },
  { id: 'coverage' as const, label: 'All-time totals' },
  { id: 'bookings' as const, label: 'Bookings' },
];

export function workspaceBootStatus(phase: WorkspaceBootPhase): string {
  switch (phase) {
    case 'signing_in':
      return 'Signing in…';
    case 'coverage':
      return 'Loading All-time totals…';
    case 'bookings':
      return 'Loading bookings…';
    case 'ready':
      return 'Ready';
    case 'error':
      return 'Could not open workspace';
    default:
      return 'Opening workspace…';
  }
}

/** Active stage index for the progress strip (0–2). Error keeps last known stage. */
export function workspaceBootStageIndex(
  phase: WorkspaceBootPhase,
  lastOk: WorkspaceBootPhase = 'signing_in',
): number {
  const order: WorkspaceBootPhase[] = ['signing_in', 'coverage', 'bookings', 'ready'];
  const key = phase === 'error' ? lastOk : phase;
  const i = order.indexOf(key);
  return i < 0 ? 0 : Math.min(i, WORKSPACE_BOOT_STAGES.length - 1);
}

export function workspaceBootDetail(phase: WorkspaceBootPhase): string {
  switch (phase) {
    case 'signing_in':
      return 'Confirming your staff session.';
    case 'coverage':
      return 'Painting Dashboard totals first — booking rows follow.';
    case 'bookings':
      return 'Loading the slim bookings and customer lists.';
    case 'error':
      return 'This is a workspace load problem, not a wrong password. Retry keeps a valid session cookie.';
    default:
      return '';
  }
}
