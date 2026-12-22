# TDS section, code & rate picker (Income-tax Act, 2025, and the 1961 Act for older dates)

A free, single-page tool that tells small-business accounts staff **which TDS section and payment code
apply, whether the threshold is crossed, what rate to use, and how much to deduct** — including the
higher rate when the payee has no valid PAN. From 1 April 2026 it names the Income-tax Act, 2025
section and code; for earlier dates it names the 1961-Act section, with §206AB for non-filers.
Part of the **[Open MSME](https://sreenivas-sadhu-prabhakara.github.io/openmsme/)** family of
free tools for micro and small businesses in India and the Philippines.

Live: <https://sreenivas-sadhu-prabhakara.github.io/tds-section-rate-picker-pan-206ab/>

## What it does

Pick the payment type (contractor, professional fees, technical services, royalty, director's
fees, rent, commission …), the payment or credit date, the invoice amount and the payee's PAN
status. The tool then:

1. picks the Act from the date (the earlier of credit or payment) and applies the payer exclusion for
   individuals/HUFs whose turnover last year was not above ₹1 crore (business) or ₹50 lakh (profession);
2. removes GST shown separately from the base;
3. tests the single-payment, whole-year or per-month threshold for that section and date —
   and, when a yearly limit is crossed, adds earlier credits on which nothing was deducted;
4. picks the rate (by payee type for contractors, by sub-category for fees and rent, by date for commission);
5. raises it under §206AA, or §397(2) from 1 April 2026 (no or inoperative PAN) and, for payments up to 31 March 2025, §206AB
   (specified non-filer), taking the higher of the two when both apply;
6. shows the TDS, net payable to the payee and the deposit due date (7th of next month; 30 April for March).

Every rate and threshold is pre-filled and editable under **Rates in use**, so the tool keeps working
when the rules change. Nothing leaves the browser: no network calls, no storage.

## Who it's for

Accounts staff at small businesses, and SMEs that hire freelancers, contractors and consultants
and want to stop short-deduction demands caused by the wrong section or a missed higher rate.

## Rules it implements

The earlier of credit or payment decides the Act. Sources were checked on 22 December 2026.

| To 31 March 2026 (Income-tax Act, 1961) | From 1 April 2026 (Income-tax Act, 2025) | What the tool applies | Source |
|---|---|---|---|
| §194C — contractors | §393(1) Table Sl. 6(i); code 1023 (individual/HUF payee), 1024 (others) | 1% individual/HUF payee, 2% others; single payment > ₹30,000 or total for the year > ₹1,00,000 | [codes](https://help.tallysolutions.com/tds-nature-of-payment-income-tax-act/), [Act text](https://www.aubsp.com/income-tax-act-2025-section-393) |
| §194C(6) — transporters | §393(4) Table Sl. 8 | no deduction for a payee with ≤ 10 goods carriages who gives a declaration with PAN | [Act text](https://www.aubsp.com/income-tax-act-2025-section-393) |
| §194J — technical services, call centre, film royalty | §393(1) Table Sl. 6(iii); code 1026 | 2%; ₹30,000 per category per year, ₹50,000 from 1 April 2025 | [codes](https://help.tallysolutions.com/tds-nature-of-payment-income-tax-act/), [Act text](https://www.aubsp.com/income-tax-act-2025-section-393) |
| §194J — professional fees, non-compete fees, other royalty | §393(1) Table Sl. 6(iii); code 1027 | 10%; same threshold | [codes](https://help.tallysolutions.com/tds-nature-of-payment-income-tax-act/), [non-compete](https://razorpay.com/payroll/new-tds-tcs-section-codes-india-2026/), [royalty, commentary only](https://taxslabs.com/tds-code-1026-or-1027/) |
| §194J — director's fees | §393(1) Table Sl. 6(iii); code 1028 | 10%, no threshold | [codes](https://help.tallysolutions.com/tds-nature-of-payment-income-tax-act/) |
| §194I — rent | §393(1) Table Sl. 2(ii); code 1008 (machinery), 1009 (other) | 2% plant, machinery, equipment; 10% land, building, furniture, fittings; > ₹2,40,000 a year, and from 1 April 2025 > ₹50,000 for a month or part of a month | [codes](https://help.tallysolutions.com/tds-nature-of-payment-income-tax-act/), [Act text](https://www.aubsp.com/income-tax-act-2025-section-393) |
| §194H — commission or brokerage | §393(1) Table Sl. 1(ii); code 1006 | 5% to 30 Sep 2024, 2% from 1 Oct 2024; > ₹15,000 a year, ₹20,000 from 1 April 2025 | [codes](https://help.tallysolutions.com/tds-nature-of-payment-income-tax-act/) |
| §206AA — PAN not furnished | §397(2) | higher of the section rate and 20%; an inoperative PAN is treated as not furnished | [no PAN](https://www.aubsp.com/income-tax-act-2025-section-397) |
| §206AB — specified non-filers | — | higher of twice the section rate and 5%, for payments up to 31 Mar 2025 (omitted by the Finance Act, 2025 from 1 Apr 2025) | not re-checked in this update |
| Payer turnover test in §194C/§194H/§194I/§194J | §402(11) and §402(37) | an individual or HUF (for contractor payments also an association of persons or body of individuals) deducts only if turnover last year was above ₹1 crore (business) or ₹50 lakh (profession); the tax-audit limit does not matter | [§402](https://www.taxsutra.com/lsi/act/section/print/147088) |
| §194-IB, §194M — small individual/HUF payers | §393(1) Table Sl. 2(i), 6(ii) | warned about, not worked out: land or building rent > ₹50,000 a month; contract, professional and commission payments > ₹50 lakh a year to one payee | [Act text](https://www.aubsp.com/income-tax-act-2025-section-393) |
| CBDT Circular No. 23/2017 | same | GST shown separately is excluded from the TDS base | not re-checked in this update |
| Form 15G / 15H | Form 121 | named only; the tool does not process declarations | [tax department FAQ, copied by TaxGuru, 26 March 2026](https://taxguru.in/income-tax/income-tax-form-121-replaces-15g-15h-faqs-guidance-note.html) |
| Form 26Q | Form 140 | named only: the payment code goes on the challan and in this return | [forms](https://taxgst.in/new-tds-return-forms-138-140/) |

The switch date itself: [Income Tax Department, TDS compliance](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/tds-compliance).
The section names, codes and turnover limits sit in one block at the top of `assets/tds.js`.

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

- **Dates covered:** from 1 April 2023. From **1 April 2026 the Income-tax Act, 2025** applies
  and the tool names its sections and payment codes; for earlier dates it keeps the 1961-Act sections.
  Rates and thresholds were carried over unchanged.
- **Flagged as uncertain:** the FY 2025-26 threshold for royalty, film royalty and non-compete fees under
  §194J is shown as ₹50,000 with a "check current rules" warning. The payment code for royalty other than
  film royalty (1027) comes from commentary, not an official list, and the result says so.
- **Whether a payee is a §206AB specified person** is your input — check it on the Income Tax
  Department's compliance check facility; the tool does not look it up.
- **Not covered:** lower/nil deduction certificates (§395(1), old §197), the no-deduction declaration
  (Form 121; Form 15G/15H before 1 April 2026), non-resident payees (§393(2), old §195), the rules for small
  individual payers (§393(1) Table Sl. 2(i) and 6(ii), old §194-IB / §194M), payments an individual or HUF
  makes only for personal purposes, other TDS provisions,
  surcharge and cess, interest and late fees, and preparing the TDS return.
- **Rounding:** tax is rounded half-up to the paisa; many deductors round to the nearest rupee.
- Purchase of goods is not a contract payment (§393(1) Table Sl. 6(i), old §194C) unless made to the buyer's specification using material
  supplied by the buyer — choosing the payment type is your call.

MIT licensed.
