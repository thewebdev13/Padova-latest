# Prompt B — New booking opens a module

Status: **local module verified.** Not `acceptance_all_pass`. Not deployed. Production stays **LOCKED**. Sheet KPIs were not changed.

## What changed

`+ New booking` opens a fixed module over the workspace (`presentation="module"`). It is not the full-page form beside the sidebar.

- Simple is the daily card: Customer, Travelers (Pax), Route, Sale price, Cost, Paid now, How paid, Reference, Booked through, Date booked, Depart/Return, confirmations, Notes, quiet Online price.
- Expand stays in the same module (Payments, Costs, Travelers, Vouchers and credits, Extras, Referrer, Documents and history). Sermon lines (“Never invent…”, “Face ≠ cost basis”, “not an Excel clone”) are removed. The fields still behave the same way.
- Close / Cancel returns to Bookings. Save still opens the shareable `#booking=` URL. Edit stays on that URL (`presentation="page"`).
- Customer / traveler / route search still uses the debounced directory lookup. It does not call `/api/state` on each keystroke.
- New customer stays the compact inline add in the Customer column.
- On a 390px screen the module is the full viewport width. The sidebar is off-canvas (`translateX(-100%)`, not `.open`).

## Local screenshots

App: `http://127.0.0.1:3000`. Nothing was saved.

| Shot | File |
| --- | --- |
| Desktop Simple | `.tmp/pB-new-booking-shots/desktop-simple.png` |
| Desktop Expand | `.tmp/pB-new-booking-shots/desktop-expand.png` |
| Mobile 390 Simple | `.tmp/pB-new-booking-shots/mobile-simple.png` |

Probe: `.tmp/pB-new-booking-shots.json`. Module present, close present, sermon text absent. Desktop module width 1440. Mobile module width 390, sidebar closed.

READY FOR PROMPT C
