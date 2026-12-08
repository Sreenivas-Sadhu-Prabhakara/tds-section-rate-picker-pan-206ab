# TDS section & rate picker (PAN / §206AA / §206AB)

A free, single-page tool that tells small-business accounts staff **which TDS section applies,
whether the threshold is crossed, what rate to use, and how much to deduct** — including the
higher rate when the payee has no valid PAN (§206AA) or was a specified non-filer (§206AB).
Part of the **[Open MSME](https://sreenivas-sadhu-prabhakara.github.io/openmsme/)** family of
free tools for micro and small businesses in India and the Philippines.

Live: <https://sreenivas-sadhu-prabhakara.github.io/tds-section-rate-picker-pan-206ab/>

## What it does

Pick the payment type (contractor, professional fees, technical services, royalty, director's
fees, rent, commission …), the payment or credit date, the invoice amount and the payee's PAN
status. The tool then:

1. applies the payer exclusion for individuals/HUFs below the §44AB audit limits;
2. removes GST shown separately from the base;
3. tests the single-payment, FY-aggregate or per-month threshold for that section and date —
   and, when an FY aggregate is crossed, adds earlier credits on which nothing was deducted;
4. picks the section rate (by payee type for §194C, by sub-category for §194J/§194I, by date for §194H);
5. raises it under §206AA (no or inoperative PAN) and, for payments up to 31 March 2025, §206AB
   (specified non-filer), taking the higher of the two when both apply;
6. shows the TDS, net payable to the payee and the deposit due date (7th of next month; 30 April for March).

Every rate and threshold is pre-filled and editable under **Rates in use**, so the tool keeps working
when the rules change. Nothing leaves the browser: no network calls, no storage.

## Who it's for

Accounts staff at small businesses, and SMEs that hire freelancers, contractors and consultants
and want to stop short-deduction demands caused by the wrong section or a missed higher rate.

## Rules it implements

| Rule (Income-tax Act, 1961) | What the tool applies |
|---|---|
| §194C — payments to contractors | 1% individual/HUF payee, 2% others; single payment > ₹30,000 or FY aggregate > ₹1,00,000; §194C(6) transporter exemption (≤ 10 goods carriages, declaration with PAN) |
| §194J — professional / technical fees, royalty, non-compete, director's fees | 10% professional fees, royalty, non-compete, director's fees; 2% technical services, call-centre operators, film royalty; ₹30,000 per category per FY, ₹50,000 from FY 2025-26; no threshold for director's fees |
| §194I — rent | 2% plant, machinery, equipment; 10% land, building, furniture, fittings; FY aggregate > ₹2,40,000, and from FY 2025-26 > ₹50,000 for a month or part of a month |
| §194H — commission or brokerage | 5% to 30 Sep 2024, 2% from 1 Oct 2024; FY aggregate > ₹15,000, ₹20,000 from FY 2025-26 |
| §206AA — PAN not furnished | higher of the section rate and 20%; an inoperative PAN is treated as not furnished |
| §206AB — specified non-filers | higher of twice the section rate and 5%, for payments up to 31 Mar 2025 (omitted by the Finance Act, 2025 from 1 Apr 2025) |
| CBDT Circular No. 23/2017 | GST shown separately is excluded from the TDS base |
| Payer exclusion in §194C/§194H/§194I/§194J | individual/HUF payers below the §44AB audit limits in the preceding FY need not deduct |

## Install and run

Static page, no build step, no dependencies.

```sh
git clone https://github.com/Sreenivas-Sadhu-Prabhakara/tds-section-rate-picker-pan-206ab
cd tds-section-rate-picker-pan-206ab
python3 -m http.server 8137      # then open http://localhost:8137/
node --test                      # unit tests for the core logic in assets/tds.js
```

`assets/tds.js` holds all the rules as pure functions (money in BigInt paise, rates in basis
points); `assets/app.js` only wires the page.

## Scope and accuracy

A decision aid, not tax advice. Confirm the section and rate against the current Act and CBDT
notifications before you deduct.

- **Dates covered:** from 1 April 2023. From **1 April 2026 the Income-tax Act, 2025** replaces the
  1961 Act and renumbers TDS provisions; for those dates the tool shows 1961-Act section numbers and
  FY 2025-26 values as a starting point, with a "check current rules" warning.
- **Flagged as uncertain:** the FY 2025-26 threshold for royalty, film royalty and non-compete fees under
  §194J is shown as ₹50,000 with a "check current rules" warning.
- **Whether a payee is a §206AB specified person** is your input — check it on the Income Tax
  Department's compliance check facility; the tool does not look it up.
- **Not covered:** lower/nil deduction certificates (§197), Form 15G/15H, non-resident payees (§195),
  §194-IB / §194M for small individual payers, the personal-use proviso of §194J, other TDS sections,
  surcharge and cess, interest and late fees, and preparing the TDS return.
- **Rounding:** tax is rounded half-up to the paisa; many deductors round to the nearest rupee.
- Purchase of goods is not a §194C contract unless made to the buyer's specification using material
  supplied by the buyer — choosing the payment type is your call.

MIT licensed.
