# Ledgerly — accounting software for small businesses in Bangladesh

Ledgerly is a complete, realistic accounting web app for Bangladeshi SMEs: invoicing with VAT and discounts, expense tracking with bills-to-pay, customer balances and history, a KPI dashboard with overdue alerts, and profit & loss / cash-flow reports with CSV export. All amounts are in Bangladeshi taka (৳).

Design: a crisp "ledger paper" aesthetic — warm paper-white background, deep ink-navy and emerald accents, ruled-line motifs, serif display headings (Fraunces) with a clean sans body (Inter), tabular numerals, and a sidebar app shell for the workspace. Dark theme included and persisted.

## Pages

- `index.html` — landing page with hero, features, how-it-works, testimonials, pricing teaser and FAQ teaser
- `features.html` — feature tour with photography and a khata/spreadsheet comparison table
- `pricing.html` — Starter ৳499 / Growth ৳999 / Pro ৳1,999 per month, monthly–yearly toggle (yearly = two months free), plan selection flows into signup or updates a signed-in workspace
- `signup.html`, `login.html`, `forgot.html` — account creation, sign-in and 6-digit-code password reset
- `dashboard.html` — cash balance, money owed, bills to pay, monthly profit, 6-month income-vs-expense SVG chart, overdue alerts, recent activity
- `invoices.html` — search/status filter/sort, invoice builder with dynamic line items, VAT %, discount, live totals, printable preview, send / mark paid / void / edit / delete, INV-#### numbering
- `customers.html` — search/sort, add/edit/delete, per-customer balance, billed total and invoice history
- `expenses.html` — search/category/status filter/sort, add/edit/delete, mark bills paid, category totals
- `reports.html` — profit & loss, cash flow by month, expense-by-category breakdown, top customers, period selector that recomputes everything, CSV exports
- `settings.html` — business profile, opening balance, plan switching, password change, workspace backup download and data reset
- `about.html`, `contact.html` (validated form), `faq.html` (accordion)

## How it works

Static HTML/CSS/JS, no build step, GitHub Pages compatible. Accounts and workspace data live in the browser's `localStorage`, per account:

- Passwords are stored only as salted SHA-256 hashes (`crypto.subtle`, with a fallback) — never plain text, never sent anywhere.
- On signup the workspace is seeded with a realistic set of books (14 Bangladeshi business customers, 25 invoices across paid/sent/overdue/draft/void over six months, 32 expenses across categories) so the dashboard and reports are meaningful immediately.
- All create/edit/delete operations persist across reloads. Settings offers a full backup download and a workspace reset.
- Workspace pages redirect to login when signed out.

## Images

Photography is from Pexels under the Pexels License, downloaded into `images/` (no hotlinking). Sources are recorded in `images/SOURCES.md`.
