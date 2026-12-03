# Prompt 2/10 — Shared premium loading + list chrome

**Date:** 30 November 2026  
**Scope:** Foundation primitives only. No theme recolor. No KPI math (783 / 105311100¢ untouched). Production LOCKED.

## What shipped

| Piece | Path | Role |
|-------|------|------|
| Standard pager | `src/components/list-pager.tsx` | `DEFAULT_LIST_PAGE_SIZE = 12`; `pageSlice` / `offsetMeta` default to 12; keep Bookings/OperationalViews at 20 where already standardized |
| List chrome | `src/components/list-chrome.tsx` | `ListShell`, `ListSkeleton`, `SoftSpinner`, `ListBootLoading`, `ListEmpty`, `ListErrorRetry`, `FilterPills`, `ListSearch`, `ListEnter` |
| Tokens / motion | `src/app/globals.css` | Soft spinner (green ring), skeleton shimmer (`--line` / `--softgreen`), list-enter, boot card, empty/error — Padova tokens only |

## Usage (for Prompts 3+)

```tsx
import ListPager, { DEFAULT_LIST_PAGE_SIZE, pageSlice } from '@/components/list-pager';
import ListShell, { ListSkeleton, FilterPills, ListSearch } from '@/components/list-chrome';

const pager = pageSlice(rows, page, DEFAULT_LIST_PAGE_SIZE);

<ListShell
  title="To-do"
  subtitle="…"
  filters={<FilterPills pills={…} onSelect={…} />}
  search={<ListSearch id="todo-search" value={q} onChange={setQ} />}
  loading={busy}
  error={err}
  onRetry={reload}
  empty={!pager.total}
  emptyMessage="Nothing in this view."
  pager={
    <ListPager
      page={pager.page}
      totalPages={pager.totalPages}
      total={pager.total}
      from={pager.from}
      to={pager.to}
      onPage={setPage}
      label="items"
    />
  }
>
  {/* rows */}
</ListShell>
```

**Ban:** bare “Loading…” / “Loading accounts…” on an empty white card. Use `ListSkeleton` or `ListBootLoading`.

## Demo wiring (this prompt)

1. **Users & Permissions** — skeleton while `/api/users` loads; error+retry if fail; `ListPager` (12) + soft enter on the accounts table (replaces white “Loading accounts…”).
2. **Workspace first paint** — `ListBootLoading` (spinner + skeleton card) instead of centered text void.
3. **Partnerships** — `ListSkeleton` instead of “Loading partnerships…”.
4. Commissions / payables / partnerships page size → `DEFAULT_LIST_PAGE_SIZE`.

## Visual description (skeleton + pager)

**Users page while loading:** Card still shows header “Individual users & permissions”. Body is a bordered panel with a small green-top spinner + five shimmer rows (5 columns, soft green/gray gradient — not purple). No blank white void.

**Users page loaded:** Table fades in (`list-enter`, 4px rise). If more than 12 accounts, standard `ListPager` (“Showing 1–12 of N” + Previous / numbers / Next) under the table.

**Boot:** Full-viewport `--bg` with centered white card: green ring spinner, title “Opening your Padova workspace…”, muted detail line, then embedded skeleton rows.

Static HTML preview (same classes): `.tmp/list-chrome-demo.html`

## Files changed

- `src/components/list-chrome.tsx` *(new)*
- `src/components/list-pager.tsx`
- `src/app/globals.css`
- `src/app/workspace.tsx` (boot loader only)
- `src/components/user-administration.tsx` (demo)
- `src/components/partnerships/workspace.tsx` (loading + PAGE constant)
- `src/components/commissions-page.tsx`
- `src/components/commission-payables.tsx`
- `docs/BUILD_STATE.md`
- `.tmp/prompt2-ui-kit.md`
- `.tmp/list-chrome-demo.html`

## Explicitly not in this prompt

Activity noise filter, To-do pagination migration of full chrome, Calendar, sheet evidence UI, KPI/dashboard math.

READY FOR PROMPT 3
