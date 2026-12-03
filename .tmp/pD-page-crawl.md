# Prompt D — Sidebar crawl

Status: **local crawl after fixes.** Not `acceptance_all_pass`. Not deployed. Production stays **LOCKED**. Sheet KPI queries were not changed. Dashboard still shows the entry counts on the cards (783 / 772 / 11 / $1,053,111.00 on this local ledger).

Shots: `.tmp/pD-shots/<page>-desktop.png` and `.tmp/pD-shots/<page>-390.png`.  
Probe: `.tmp/pD-crawl.json` (every page `load: ok`). Mobile sidebar stayed closed; the form was not under the sidebar.

Bookings search check: 12 rows, then `zzzz-no-such-booking` shows no matching rows.

## What was removed

Lecture lines under page titles, the Dashboard sheet-coverage paragraphs, “Do not invent a payer”, “no Excel required”, the Partnerships intro, the Users permission essay, and the Trade desk “about 10 seconds” empty line. To-do and attention titles are escaped the same way as the Bookings list.

## Pages

### Dashboard
- Load OK.
- Desktop: KPI cards, then Performance. No coverage paragraph.
- 390: date chips wrap (All time through Custom). Sidebar is the hamburger.
- Search: global field present.
- Shots: `.tmp/pD-shots/dashboard-desktop.png`, `.tmp/pD-shots/dashboard-390.png`

### Bookings
- Load OK. Table and filters. Search filters the list (nonsense query clears rows).
- 390: filters stack; table starts under the title. Sidebar closed.
- Shots: `.tmp/pD-shots/bookings-desktop.png`, `.tmp/pD-shots/bookings-390.png`

### Customers
- Load OK. Search by name, phone, or email. Title lecture removed.
- Shots: `.tmp/pD-shots/customers-desktop.png`, `.tmp/pD-shots/customers-390.png`

### Payments
- Load OK. Receipt search present. Title lecture removed.
- Shots: `.tmp/pD-shots/payments-desktop.png`, `.tmp/pD-shots/payments-390.png`

### Money came in
- Load OK. Amount, From, Method, Reference, open-balance table. “Do not invent a payer” removed. Allocate hint kept.
- Shots: `.tmp/pD-shots/money-came-in-desktop.png`, `.tmp/pD-shots/money-came-in-390.png`

### Credits
- Load OK. Name/issuer search. Title lecture removed.
- Shots: `.tmp/pD-shots/credits-desktop.png`, `.tmp/pD-shots/credits-390.png`

### Refunds
- Load OK. Empty list with Record cancellation. Search present. Title lecture removed.
- Shots: `.tmp/pD-shots/refunds-desktop.png`, `.tmp/pD-shots/refunds-390.png`

### Calendar
- Load OK. Month grid. Trip chips ellipsize inside the day cell. Search present. Title lecture removed.
- Shots: `.tmp/pD-shots/calendar-desktop.png`, `.tmp/pD-shots/calendar-390.png`

### To-do
- Load OK. Search present. Title lecture removed. Draft lines no longer say “Never invent a day.”
- Shots: `.tmp/pD-shots/to-do-desktop.png`, `.tmp/pD-shots/to-do-390.png`

### Companies
- Load OK. Empty state: “No companies yet.” Search present.
- Shots: `.tmp/pD-shots/companies-desktop.png`, `.tmp/pD-shots/companies-390.png`

### Suppliers
- Load OK. Search present. Title lecture removed.
- Shots: `.tmp/pD-shots/suppliers-desktop.png`, `.tmp/pD-shots/suppliers-390.png`

### Sources
- Load OK. Search present. Title lecture removed.
- Shots: `.tmp/pD-shots/sources-desktop.png`, `.tmp/pD-shots/sources-390.png`

### Partnerships
- Load OK. Work queue, search, filters. Intro paragraph removed.
- Shots: `.tmp/pD-shots/partnerships-desktop.png`, `.tmp/pD-shots/partnerships-390.png`

### Trade desk
- Load OK. Empty queue, New trade, search. “About 10 seconds” line removed.
- Shots: `.tmp/pD-shots/trade-desk-desktop.png`, `.tmp/pD-shots/trade-desk-390.png`

### Expected commissions
- Load OK. Receivable / Expected / Payable, search, empty filter result. Intro paragraph removed.
- Shots: `.tmp/pD-shots/expected-commissions-desktop.png`, `.tmp/pD-shots/expected-commissions-390.png`

### Accounting
- Load OK. Month snapshot and profit table. CSV card line is “CSV for the selected year.”
- Shots: `.tmp/pD-shots/accounting-desktop.png`, `.tmp/pD-shots/accounting-390.png`

### Users
- Load OK. One account row, recovery and history tables. Permission essay removed.
- Shots: `.tmp/pD-shots/users-desktop.png`, `.tmp/pD-shots/users-390.png`

### Activity
- Load OK. Search present. Title lecture removed.
- Shots: `.tmp/pD-shots/activity-desktop.png`, `.tmp/pD-shots/activity-390.png`

### Settings
- Load OK. Signed-in account, password, recovery codes.
- Shots: `.tmp/pD-shots/settings-desktop.png`, `.tmp/pD-shots/settings-390.png`

READY FOR PROMPT E
