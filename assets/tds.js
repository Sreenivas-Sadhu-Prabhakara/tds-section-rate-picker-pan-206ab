/* TDS section & rate picker — pure logic (no DOM, no network).
   Money is BigInt paise; rates are integer basis points (1% = 100 bp). Never binary floats.
   Loaded by the page as a plain script (window.TDS) and by node --test via require(). */
(function (root) {
  "use strict";

  // Rule periods, keyed by payment/credit date (ISO yyyy-mm-dd compares correctly as strings).
  var EARLIEST = "2023-04-01";
  function periodOf(date) {
    if (date < EARLIEST) return null;
    if (date < "2024-10-01") return "A"; // FY 2023-24 and FY 2024-25 up to 30 Sep 2024
    if (date < "2025-04-01") return "B"; // 1 Oct 2024 - 31 Mar 2025: §194H cut to 2%
    if (date < "2026-04-01") return "C"; // FY 2025-26: Finance Act 2025 thresholds, §206AB omitted
    return "D"; // from 1 Apr 2026: Income-tax Act, 2025; new sections and codes, same rates and thresholds as C
  }

  // Income-tax Act, 2025 names for each payment type, where the earlier of credit or payment is on or after 1 Apr 2026.
  // Table serials and payment codes: help.tallysolutions.com/tds-nature-of-payment-income-tax-act/ (read 22 Dec 2026);
  // non-compete under 1027: razorpay.com/payroll/new-tds-tcs-section-codes-india-2026/. Older dates keep the 1961-Act section.
  var CODES_2025 = {
    contract: { sl: "6(i)", code: "1024", codeIndividual: "1023" },
    prof: { sl: "6(iii)", code: "1027" }, fts: { sl: "6(iii)", code: "1026" }, callcentre: { sl: "6(iii)", code: "1026" },
    filmroyalty: { sl: "6(iii)", code: "1026" }, noncompete: { sl: "6(iii)", code: "1027" }, director: { sl: "6(iii)", code: "1028" },
    royalty: { sl: "6(iii)", code: "1027", codeUnsure: true }, // no official code list we could open names non-film royalty
    commission: { sl: "1(ii)", code: "1006" },
    rentplant: { sl: "2(ii)", code: "1008" }, rentland: { sl: "2(ii)", code: "1009" }
  };
  // The other provisions the tool names, under each Act.
  var NAMES = {
    old: { noPan: "206AA", transporter: "§194C(6)", smallRent: "§194-IB", smallOther: "§194M" },
    new: { noPan: "397(2)", transporter: "§393(4) Table Sl. 8", smallRent: "§393(1) Table Sl. 2(i)", smallOther: "§393(1) Table Sl. 6(ii)" }
  };
  // An individual or HUF payer deducts only if last year's turnover was ABOVE these. Not the tax-audit limit, which can be
  // Rs 10 crore. Same test under both Acts: s.194C/H/I/J, and s.402(11) and (37) of the 2025 Act. For contract payments
  // (s.402(11)(l)) an association of persons or body of individuals has the same test.
  var PAYER_TURNOVER = { business: rupees(10000000), profession: rupees(5000000) };
  // Above these a small individual/HUF payer owes TDS under NAMES.smallRent / smallOther: land or building rent per month,
  // and contract + professional + commission payments to one payee in the year. s.393(1) Table Sl. 2(i), 6(ii).
  var SMALL_PAYER = { rentMonthly: rupees(50000), otherYearly: rupees(5000000) };

  function rupees(n) { return BigInt(n) * 100n; }

  // Payment types. rate(period, payeeType) -> bp; thr(period) -> threshold spec.
  //   kind "single+aggregate": single payment > single OR aggregate for the year > aggregate
  //   kind "aggregate": aggregate for the year > aggregate;  "monthly": amount per month > monthly;  "none": always
  //   unsure: true -> the threshold for periods C/D is shown with a "check current rules" flag.
  var J_THR = function (p) { return { kind: "aggregate", aggregate: rupees(p === "A" || p === "B" ? 30000 : 50000) }; };
  var CATEGORIES = [
    { id: "contract", section: "194C", label: "Contractor / sub-contractor (work contract, job work, labour, catering, advertising, transport)",
      rate: function (p, payee) { return payee === "individual" ? 100 : 200; },
      thr: function () { return { kind: "single+aggregate", single: rupees(30000), aggregate: rupees(100000) }; } },
    { id: "prof", section: "194J", label: "Fees for professional services (CA, lawyer, doctor, architect, consultant, freelancer)",
      rate: function () { return 1000; }, thr: J_THR },
    { id: "fts", section: "194J", label: "Fees for technical services (not professional services)",
      rate: function () { return 200; }, thr: J_THR },
    { id: "callcentre", section: "194J", label: "Payee engaged only in the business of operating a call centre",
      rate: function () { return 200; }, thr: J_THR },
    { id: "filmroyalty", section: "194J", label: "Royalty for sale, distribution or exhibition of cinematographic films",
      rate: function () { return 200; }, thr: J_THR, unsure: true },
    { id: "royalty", section: "194J", label: "Royalty (other than for cinematographic films)",
      rate: function () { return 1000; }, thr: J_THR, unsure: true },
    { id: "noncompete", section: "194J", label: "Non-compete fee (sum referred to in §26(2)(h), old §28(va))",
      rate: function () { return 1000; }, thr: J_THR, unsure: true },
    { id: "director", section: "194J", label: "Director's fees, commission or remuneration (not salary)",
      rate: function () { return 1000; }, thr: function () { return { kind: "none" }; } },
    { id: "commission", section: "194H", label: "Commission or brokerage (not insurance commission)",
      rate: function (p) { return p === "A" ? 500 : 200; },
      thr: function (p) { return { kind: "aggregate", aggregate: rupees(p === "C" || p === "D" ? 20000 : 15000) }; } },
    { id: "rentplant", section: "194I", label: "Rent for plant, machinery or equipment",
      rate: function () { return 200; }, thr: rentThr },
    { id: "rentland", section: "194I", label: "Rent for land, building (incl. factory), furniture or fittings",
      rate: function () { return 1000; }, thr: rentThr }
  ];
  function rentThr(p) {
    return p === "A" || p === "B" ? { kind: "aggregate", aggregate: rupees(240000) } : { kind: "monthly", monthly: rupees(50000) };
  }
  function category(id) {
    for (var i = 0; i < CATEGORIES.length; i++) if (CATEGORIES[i].id === id) return CATEGORIES[i];
    return null;
  }

  // Default section, rate and threshold for a payment type on a date — what the UI pre-fills.
  function rulesFor(catId, date, payeeType) {
    var c = category(catId), p = periodOf(date);
    if (!c || !p) return null;
    var n = p === "D" ? CODES_2025[c.id] : null;
    return { section: c.section, cite: n ? "§393(1) Table Sl. " + n.sl : "§" + c.section,
      code: n ? (payeeType === "individual" && n.codeIndividual) || n.code : null, codeUnsure: !!(n && n.codeUnsure), rateBp: c.rate(p, payeeType), threshold: c.thr(p), period: p,
      unsure: !!c.unsure && (p === "C" || p === "D") };
  }

  // "1,23,456.78" -> 12345678n paise. Returns null for blank/invalid/negative or > 2 decimals.
  function parseMoney(s) {
    if (s === null || s === undefined) return null;
    var t = String(s).replace(/[,\s₹]/g, "");
    if (t === "") return null;
    var m = /^(\d+)(?:\.(\d{0,2}))?$/.exec(t);
    if (!m) return null;
    return BigInt(m[1]) * 100n + BigInt(((m[2] || "") + "00").slice(0, 2));
  }

  // "10" / "0.75" / "2.5" percent -> basis points (integer). null if invalid or > 100%.
  function parseRate(s) {
    var t = String(s === undefined || s === null ? "" : s).trim();
    var m = /^(\d{1,3})(?:\.(\d{0,2}))?$/.exec(t);
    if (!m) return null;
    var bp = Number(m[1]) * 100 + Number(((m[2] || "") + "00").slice(0, 2));
    return bp > 10000 ? null : bp;
  }

  // Indian grouping: 12345678n -> "₹1,23,456.78".
  function formatINR(paise) {
    var neg = paise < 0n, v = neg ? -paise : paise;
    var r = (v / 100n).toString(), ps = (v % 100n).toString().padStart(2, "0");
    var head = r.length > 3 ? r.slice(0, -3) : "", tail = r.slice(-3);
    head = head.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    return (neg ? "-" : "") + "₹" + (head ? head + "," : "") + tail + "." + ps;
  }

  function wholeINR(paise) { return formatINR(paise).slice(0, -3); }

  function formatRate(bp) {
    var s = (bp / 100).toFixed(2).replace(/\.?0+$/, "");
    return s + "%";
  }

  // base × bp / 10000, rounded half-up to the paisa.
  function applyRate(base, bp) { return (base * BigInt(bp) + 5000n) / 10000n; }

  // Financial year (April-March) label for a date, e.g. "2025-26".
  function fyOf(date) {
    var y = Number(date.slice(0, 4)), mo = Number(date.slice(5, 7));
    var start = mo >= 4 ? y : y - 1;
    return start + "-" + String((start + 1) % 100).padStart(2, "0");
  }

  // Deposit due date for tax deducted in the month of `date` by a non-government deductor:
  // 7th of the following month; tax deducted in March is due by 30 April.
  function depositDue(date) {
    var y = Number(date.slice(0, 4)), mo = Number(date.slice(5, 7));
    if (mo === 3) return y + "-04-30";
    var ny = mo === 12 ? y + 1 : y, nm = mo === 12 ? 1 : mo + 1;
    return ny + "-" + String(nm).padStart(2, "0") + "-07";
  }

  function validDate(d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d || "")) return false;
    var t = new Date(d + "T00:00:00Z");
    return !isNaN(t) && t.toISOString().slice(0, 10) === d;
  }

  function maxBp() { var m = 0; for (var i = 0; i < arguments.length; i++) if (arguments[i] > m) m = arguments[i]; return m; }

  /* compute(input) -> result
     input: { category, date, payeeType: "individual"|"other", pan: "valid"|"none"|"inoperative",
              specifiedPerson: bool (§206AB non-filer), smallPayer: bool (individual/HUF payer, last year's turnover not above PAYER_TURNOVER),
              transporter: bool (§194C(6) / §393(4) declaration: <=10 goods carriages, with PAN),
              amount, gst, priorTotal, priorUntaxed: BigInt paise, months: integer >= 1 (rent),
              override: { rateBp?, single?, aggregate?, monthly? } }
     result: { ok, errors[], section (1961 Act), cite (section to quote on this date), code (from 1 Apr 2026), deduct, reason, base, normalBp, appliedBp, basis, tds, net,
               notes[], warnings[], depositDue, fy, threshold, unworked (true: TDS is due under a rule this tool does not compute, so tds and net are not an answer) } */
  function compute(input) {
    var errors = [];
    var c = category(input.category);
    if (!c) errors.push("Pick a payment type.");
    if (!validDate(input.date)) errors.push("Enter a valid payment or credit date.");
    else if (!periodOf(input.date)) errors.push("Dates before " + EARLIEST + " are not covered by this tool.");
    var amount = input.amount, gst = input.gst || 0n;
    var priorTotal = input.priorTotal || 0n, priorUntaxed = input.priorUntaxed || 0n;
    if (amount === null || amount === undefined) errors.push("Enter the invoice amount.");
    if (gst === null) errors.push("GST amount is not a valid amount.");
    if (priorTotal === null || priorUntaxed === null) errors.push("Earlier payments must be valid amounts.");
    if (errors.length) return { ok: false, errors: errors };
    if (gst > amount) errors.push("GST cannot exceed the invoice amount.");
    if (priorUntaxed > priorTotal) errors.push("Earlier payments without TDS cannot exceed total earlier payments.");
    var months = input.months === undefined ? 1 : input.months;
    if (!Number.isInteger(months) || months < 1 || months > 120) errors.push("Months covered must be a whole number from 1 to 120.");
    if (errors.length) return { ok: false, errors: errors };

    var r = rulesFor(c.id, input.date, input.payeeType);
    var ov = input.override || {}, thr = {};
    for (var k in r.threshold) thr[k] = r.threshold[k];
    ["single", "aggregate", "monthly"].forEach(function (key) { if (ov[key] !== undefined && ov[key] !== null && key in thr) thr[key] = ov[key]; });
    var normalBp = ov.rateBp !== undefined && ov.rateBp !== null ? ov.rateBp : r.rateBp;
    var p = r.period, names = p === "D" ? NAMES.new : NAMES.old, notes = [], warnings = [];
    var res = { ok: true, errors: [], section: c.section, cite: r.cite, code: r.code, fy: fyOf(input.date), yearWord: p === "D" ? "tax year" : "FY", threshold: thr, normalBp: normalBp,
      appliedBp: 0, basis: "none", deduct: false, base: 0n, tds: 0n, notes: notes, warnings: warnings, depositDue: null };

    var taxable = amount - gst;
    if (gst > 0n) notes.push("GST shown separately (" + formatINR(gst) + ") is excluded from the TDS base (CBDT Circular No. 23/2017).");
    // 1. Payer exclusion: individuals/HUFs whose turnover last year was not above PAYER_TURNOVER need not deduct.
    if (input.smallPayer) {
      res.code = null; // the code belongs to the section that does not apply to this payer
      res.reason = "No deduction under " + r.cite + ": an individual or HUF payer" + (c.id === "contract" ? " (here also an association of persons or body of individuals)" : "") + " whose turnover last year was not above " + wholeINR(PAYER_TURNOVER.business) + " from business and not above " + wholeINR(PAYER_TURNOVER.profession) + " from profession is not covered by it.";
      notes.push("The test is last year's turnover, not whether the accounts are audited. A payer above either figure must deduct even without a tax audit.");
      var rentRule = "land or building rent above " + wholeINR(SMALL_PAYER.rentMonthly) + " a month (" + names.smallRent + ")";
      var otherRule = "contract, professional and commission payments above " + wholeINR(SMALL_PAYER.otherYearly) + " in total to one payee in the year (" + names.smallOther + ")";
      var due = c.id === "rentland" ? taxable > SMALL_PAYER.rentMonthly * BigInt(months) && rentRule
        : /^(contract|prof|commission)$/.test(c.id) && priorTotal + taxable > SMALL_PAYER.otherYearly && otherRule;
      if (due) { res.unworked = true; res.reason = "TDS is still due: an individual or HUF must deduct on " + due + ". This tool does not work out that amount. " + res.reason; }
      else notes.push("An individual or HUF still has to deduct on " + rentRule + ", and on " + otherRule + ". This tool does not work those out.");
      res.net = amount;
      return res;
    }
    if (p === "D") notes.push("From 1 April 2026 the Income-tax Act, 2025 applies: quote " + r.cite + " and payment code " + r.code + ", not the old §" + c.section + ". Rates and thresholds were carried over unchanged. If the amount was credited or paid earlier, on or before 31 March 2026, enter that date and the old section is shown.");
    if (r.codeUnsure) warnings.push("The code lists we could open do not name royalty other than film royalty. Commentary uses " + r.code + " — check the notes to Form 140 before you file.");
    if (r.unsure) warnings.push("Threshold for this payment type from FY 2025-26 is shown as ₹50,000 — check current rules.");
    if (ov.rateBp !== undefined && ov.rateBp !== null && ov.rateBp !== r.rateBp) warnings.push("Rate overridden by you: " + formatRate(ov.rateBp) + " instead of " + formatRate(r.rateBp) + ".");

    // 2. Threshold test and the base it produces.
    var base = taxable, crossed = false;
    if (thr.kind === "none") crossed = true;
    else if (thr.kind === "monthly") {
      // Rent "for a month or part of a month" above the limit: average over the months this credit covers.
      crossed = taxable > thr.monthly * BigInt(months);
    } else {
      var agg = priorTotal + taxable;
      var bySingle = thr.kind === "single+aggregate" && taxable > thr.single;
      var byAgg = agg > thr.aggregate;
      crossed = bySingle || byAgg;
      // Crossing the yearly aggregate pulls in earlier credits on which no tax was deducted.
      if (byAgg) base = taxable + priorUntaxed;
      if (byAgg && priorUntaxed > 0n) notes.push("Limit for the year crossed: earlier credits of " + formatINR(priorUntaxed) + " on which no TDS was deducted are added to this deduction.");
    }
    if (!crossed) {
      res.reason = "No deduction: not above the " + describeThreshold(thr) + " threshold under " + r.cite + ".";
      if (input.pan !== "valid" && input.pan !== undefined) notes.push("§" + names.noPan + " only applies where tax is deductible, so a missing PAN does not create a deduction below the threshold.");
      res.net = amount;
      return res;
    }

    // 3. §194C(6) transporter exemption — needs the declaration AND the PAN.
    if (c.id === "contract" && input.transporter) {
      if (input.pan === "valid") {
        res.reason = "No deduction: " + names.transporter + " — the payee is in the business of plying, hiring or leasing goods carriages, owns ten or fewer goods carriages and has furnished the declaration with PAN.";
        notes.push("Payments still have to be reported in the TDS statement — check current rules.");
        res.net = amount;
        return res;
      }
      warnings.push("The " + names.transporter + " transporter exemption is lost without a valid PAN, so tax is deducted under §" + names.noPan + ".");
    }

    // 4. Rate: section rate, then §206AA or, from 1 Apr 2026, §397(2) (no/inoperative PAN) and §206AB (specified non-filer, until 31 Mar 2025).
    var noPan = input.pan === "none" || input.pan === "inoperative";
    var ab206 = !!input.specifiedPerson && (p === "A" || p === "B");
    if (input.specifiedPerson && !ab206) notes.push("§206AB was omitted by the Finance Act, 2025 with effect from 1 April 2025, so the non-filer higher rate does not apply on this date.");
    var aaBp = noPan ? maxBp(normalBp, 2000) : 0;
    var abBp = ab206 ? maxBp(2 * normalBp, 500) : 0;
    var applied = normalBp, basis = "section";
    if (noPan && ab206) { applied = maxBp(aaBp, abBp); basis = "206AA+206AB"; }
    else if (noPan) { applied = aaBp; basis = names.noPan; }
    else if (ab206) { applied = abBp; basis = "206AB"; }
    if (input.pan === "inoperative") notes.push("An inoperative PAN (for example, not linked with Aadhaar) is treated as not furnished for §" + names.noPan + " — check current rules.");

    res.deduct = true;
    res.base = base;
    res.appliedBp = applied;
    res.basis = basis;
    res.tds = applyRate(base, applied);
    res.net = amount - res.tds;
    res.depositDue = depositDue(input.date);
    res.reason = "Deduct under " + r.cite + (basis === "section" ? "" : " read with §" + basis.replace("+", " and §")) + " at " + formatRate(applied) + ".";
    if (res.tds > amount) warnings.push("TDS exceeds this payment because earlier untaxed credits were pulled in; recover the balance from later payments.");
    if (c.id === "director") notes.push("No threshold applies to director's fees, commission or remuneration under " + r.cite + ".");
    return res;
  }

  function describeThreshold(t) {
    if (t.kind === "single+aggregate") return formatINR(t.single) + " single payment / " + formatINR(t.aggregate) + " total for the year";
    if (t.kind === "aggregate") return formatINR(t.aggregate) + " total for the year";
    if (t.kind === "monthly") return formatINR(t.monthly) + " per month";
    return "no";
  }

  var api = { CATEGORIES: CATEGORIES, EARLIEST: EARLIEST, CODES_2025: CODES_2025, PAYER_TURNOVER: PAYER_TURNOVER, wholeINR: wholeINR, periodOf: periodOf, rulesFor: rulesFor, parseMoney: parseMoney,
    parseRate: parseRate, formatINR: formatINR, formatRate: formatRate, applyRate: applyRate, fyOf: fyOf,
    depositDue: depositDue, compute: compute, describeThreshold: describeThreshold };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TDS = api;
})(typeof self !== "undefined" ? self : this);
