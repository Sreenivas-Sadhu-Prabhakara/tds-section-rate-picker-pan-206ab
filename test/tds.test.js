"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../assets/tds.js");

const R = (n) => BigInt(n) * 100n; // rupees -> paise
const base = (o) => Object.assign({ date: "2025-06-15", payeeType: "other", pan: "valid", amount: R(0), gst: 0n,
  priorTotal: 0n, priorUntaxed: 0n, months: 1 }, o);

test("parseMoney: Indian grouping, paise, rejects junk", () => {
  assert.equal(T.parseMoney("1,23,456.78"), 12345678n);
  assert.equal(T.parseMoney("₹ 50000"), 5000000n);
  assert.equal(T.parseMoney("0.5"), 50n);
  assert.equal(T.parseMoney(""), null);
  assert.equal(T.parseMoney("-5"), null);
  assert.equal(T.parseMoney("1.234"), null);
  assert.equal(T.parseMoney("abc"), null);
});

test("parseRate and formatting", () => {
  assert.equal(T.parseRate("10"), 1000);
  assert.equal(T.parseRate("0.75"), 75);
  assert.equal(T.parseRate("101"), null);
  assert.equal(T.parseRate("x"), null);
  assert.equal(T.formatRate(200), "2%");
  assert.equal(T.formatRate(75), "0.75%");
  assert.equal(T.formatINR(12345678n), "₹1,23,456.78");
  assert.equal(T.formatINR(100n), "₹1.00");
  assert.equal(T.formatINR(100000000000n), "₹1,00,00,00,000.00");
});

test("applyRate rounds half-up to the paisa with no float drift", () => {
  assert.equal(T.applyRate(R(1000), 100), R(10));
  assert.equal(T.applyRate(50n, 100), 1n); // 0.5 paise -> 1
  assert.equal(T.applyRate(49n, 100), 0n);
  assert.equal(T.applyRate(999999999999999n, 2000), 200000000000000n); // big values stay exact
});

test("periods, FY and deposit due date", () => {
  assert.equal(T.periodOf("2023-03-31"), null);
  assert.equal(T.periodOf("2024-09-30"), "A");
  assert.equal(T.periodOf("2024-10-01"), "B");
  assert.equal(T.periodOf("2025-04-01"), "C");
  assert.equal(T.periodOf("2026-04-01"), "D");
  assert.equal(T.fyOf("2025-03-31"), "2024-25");
  assert.equal(T.fyOf("2025-04-01"), "2025-26");
  assert.equal(T.depositDue("2025-03-10"), "2025-04-30");
  assert.equal(T.depositDue("2025-12-31"), "2026-01-07");
  assert.equal(T.depositDue("2025-06-15"), "2025-07-07");
});

test("194C: rate by payee type and single-payment threshold", () => {
  let r = T.compute(base({ category: "contract", amount: R(30000) }));
  assert.equal(r.deduct, false, "exactly 30,000 is not above the limit");
  r = T.compute(base({ category: "contract", amount: R(30001), payeeType: "individual" }));
  assert.equal(r.deduct, true);
  assert.equal(r.appliedBp, 100);
  assert.equal(r.tds, 30001n);
  r = T.compute(base({ category: "contract", amount: R(50000) }));
  assert.equal(r.appliedBp, 200);
  assert.equal(r.tds, R(1000));
  assert.equal(r.net, R(49000));
});

test("194C: FY aggregate crossing pulls in earlier untaxed credits", () => {
  const r = T.compute(base({ category: "contract", amount: R(25000), priorTotal: R(80000), priorUntaxed: R(80000) }));
  assert.equal(r.deduct, true);
  assert.equal(r.base, R(105000));
  assert.equal(r.tds, R(2100));
  // earlier 40k was already taxed (single > 30k), 20k was not
  const r2 = T.compute(base({ category: "contract", amount: R(45000), priorTotal: R(60000), priorUntaxed: R(20000) }));
  assert.equal(r2.base, R(65000));
});

test("GST shown separately is excluded from the base", () => {
  const r = T.compute(base({ category: "prof", amount: R(118000), gst: R(18000) }));
  assert.equal(r.base, R(100000));
  assert.equal(r.tds, R(10000));
  assert.equal(r.net, R(108000));
});

test("194J: threshold 30k before FY 2025-26, 50k from it; FTS 2%", () => {
  assert.equal(T.compute(base({ category: "prof", amount: R(40000), date: "2025-03-15" })).deduct, true);
  assert.equal(T.compute(base({ category: "prof", amount: R(40000), date: "2025-04-15" })).deduct, false);
  const f = T.compute(base({ category: "fts", amount: R(60000) }));
  assert.equal(f.appliedBp, 200);
  assert.equal(f.tds, R(1200));
  const d = T.compute(base({ category: "director", amount: R(5000) }));
  assert.equal(d.deduct, true, "director fees have no threshold");
  assert.equal(d.tds, R(500));
  assert.ok(T.compute(base({ category: "royalty", amount: R(60000) })).warnings.some((w) => /check current rules/.test(w)));
});

test("194H: 5% before 1 Oct 2024, 2% after; 15k then 20k threshold", () => {
  assert.equal(T.compute(base({ category: "commission", amount: R(16000), date: "2024-09-30" })).tds, R(800));
  assert.equal(T.compute(base({ category: "commission", amount: R(16000), date: "2024-10-01" })).tds, R(320));
  assert.equal(T.compute(base({ category: "commission", amount: R(16000), date: "2025-04-01" })).deduct, false);
});

test("194I: FY 2.4 lakh aggregate before FY 2025-26, ₹50,000/month from it", () => {
  let r = T.compute(base({ category: "rentland", amount: R(45000), date: "2025-01-10", priorTotal: R(200000), priorUntaxed: R(200000) }));
  assert.equal(r.deduct, true);
  assert.equal(r.base, R(245000));
  assert.equal(r.tds, R(24500));
  r = T.compute(base({ category: "rentland", amount: R(45000) }));
  assert.equal(r.deduct, false);
  r = T.compute(base({ category: "rentplant", amount: R(60000) }));
  assert.equal(r.tds, R(1200));
  r = T.compute(base({ category: "rentland", amount: R(150000), months: 3 }));
  assert.equal(r.deduct, false, "3 months at exactly 50k each");
  r = T.compute(base({ category: "rentland", amount: R(150003), months: 3 }));
  assert.equal(r.deduct, true);
});

test("206AA: no PAN -> higher of section rate and 20%", () => {
  const r = T.compute(base({ category: "contract", amount: R(50000), pan: "none" }));
  assert.equal(r.appliedBp, 2000);
  assert.equal(r.basis, "206AA");
  assert.equal(r.tds, R(10000));
  const i = T.compute(base({ category: "prof", amount: R(60000), pan: "inoperative" }));
  assert.equal(i.appliedBp, 2000);
  assert.equal(T.compute(base({ category: "contract", amount: R(1000), pan: "none" })).deduct, false, "below threshold stays nil");
});

test("206AB: specified non-filer before 1 Apr 2025 -> higher of 2x rate and 5%", () => {
  const a = T.compute(base({ category: "contract", amount: R(50000), date: "2025-02-01", specifiedPerson: true }));
  assert.equal(a.appliedBp, 500, "2x2% = 4% < 5%");
  assert.equal(a.basis, "206AB");
  const b = T.compute(base({ category: "prof", amount: R(50000), date: "2025-02-01", specifiedPerson: true }));
  assert.equal(b.appliedBp, 2000, "2x10%");
  const both = T.compute(base({ category: "contract", amount: R(50000), date: "2025-02-01", specifiedPerson: true, pan: "none" }));
  assert.equal(both.appliedBp, 2000);
  assert.equal(both.basis, "206AA+206AB");
  const after = T.compute(base({ category: "contract", amount: R(50000), date: "2025-04-01", specifiedPerson: true }));
  assert.equal(after.appliedBp, 200, "omitted from 1 Apr 2025");
  assert.ok(after.notes.some((n) => /omitted/.test(n)));
});

test("194C(6) transporter exemption needs PAN", () => {
  assert.equal(T.compute(base({ category: "contract", amount: R(90000), transporter: true })).deduct, false);
  const r = T.compute(base({ category: "contract", amount: R(90000), transporter: true, pan: "none" }));
  assert.equal(r.deduct, true);
  assert.equal(r.appliedBp, 2000);
});

test("small individual/HUF payer is excluded", () => {
  const r = T.compute(base({ category: "prof", amount: R(500000), smallPayer: true }));
  assert.equal(r.deduct, false);
  assert.match(r.reason, /₹1,00,00,000 from business and not above ₹50,00,000 from profession/);
  assert.doesNotMatch(r.reason, /44AB|audit/);
});

test("the payer question on the page states the turnover test, not the audit limit", () => {
  const fs = require("node:fs"), path = require("node:path");
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  assert.equal(T.PAYER_TURNOVER.business, R(10000000));
  assert.equal(T.PAYER_TURNOVER.profession, R(5000000));
  assert.match(html, /<label for="small">[^<]*not above ₹1 crore from business, and not above ₹50 lakh from profession/);
  assert.doesNotMatch(html, /44AB|audited individual/);
});

test("user overrides for rate and threshold", () => {
  const r = T.compute(base({ category: "prof", amount: R(40000), override: { rateBp: 750, aggregate: R(30000) } }));
  assert.equal(r.deduct, true);
  assert.equal(r.tds, R(3000));
  assert.ok(r.warnings.some((w) => /overridden/.test(w)));
});

test("31 March 2026 keeps the 1961-Act section; 1 April 2026 gives the 2025-Act section and code", () => {
  const cases = { // [old section, new cite, code]
    contract: ["§194C", "§393(1) Table Sl. 6(i)", "1024"], prof: ["§194J", "§393(1) Table Sl. 6(iii)", "1027"],
    fts: ["§194J", "§393(1) Table Sl. 6(iii)", "1026"], callcentre: ["§194J", "§393(1) Table Sl. 6(iii)", "1026"],
    filmroyalty: ["§194J", "§393(1) Table Sl. 6(iii)", "1026"], royalty: ["§194J", "§393(1) Table Sl. 6(iii)", "1027"],
    noncompete: ["§194J", "§393(1) Table Sl. 6(iii)", "1027"], director: ["§194J", "§393(1) Table Sl. 6(iii)", "1028"],
    commission: ["§194H", "§393(1) Table Sl. 1(ii)", "1006"], rentplant: ["§194I", "§393(1) Table Sl. 2(ii)", "1008"],
    rentland: ["§194I", "§393(1) Table Sl. 2(ii)", "1009"]
  };
  assert.deepEqual(Object.keys(cases).sort(), T.CATEGORIES.map((c) => c.id).sort(), "every payment type is covered");
  for (const id of Object.keys(cases)) {
    const old = T.compute(base({ category: id, amount: R(300000), date: "2026-03-31" }));
    const now = T.compute(base({ category: id, amount: R(300000), date: "2026-04-01" }));
    assert.deepEqual([old.cite, old.code, now.cite, now.code], [cases[id][0], null, cases[id][1], cases[id][2]], id);
    assert.equal(now.tds, old.tds, id + ": the amount does not change with the Act");
    assert.ok(old.reason.includes(old.cite) && now.reason.includes(now.cite));
    assert.doesNotMatch(now.reason, /194|206/);
    assert.equal(now.yearWord + " " + now.fy, "tax year 2026-27");
    assert.equal(old.yearWord + " " + old.fy, "FY 2025-26");
  }
  assert.equal(T.compute(base({ category: "contract", amount: R(50000), payeeType: "individual", date: "2026-04-01" })).code, "1023");
  assert.ok(T.compute(base({ category: "royalty", amount: R(60000), date: "2026-04-01" })).warnings.some((w) => /Form 140/.test(w)));
});

test("no PAN and transporter: old names to 31 March 2026, new names from 1 April 2026", () => {
  const at = (date, o) => T.compute(base(Object.assign({ category: "contract", amount: R(50000), date }, o)));
  assert.equal(at("2026-03-31", { pan: "none" }).basis, "206AA");
  const n = at("2026-04-01", { pan: "none" });
  assert.deepEqual([n.basis, n.appliedBp, n.tds], ["397(2)", 2000, R(10000)]);
  assert.match(at("2026-03-31", { transporter: true }).reason, /§194C\(6\)/);
  assert.match(at("2026-04-01", { transporter: true }).reason, /§393\(4\)/);
  assert.match(at("2026-03-31", { smallPayer: true }).notes.join(" "), /§194-IB.*§194M/);
  assert.match(at("2026-04-01", { smallPayer: true }).notes.join(" "), /Sl\. 2\(i\).*Sl\. 6\(ii\)/);
});

test("small payer above its own limits is told TDS is still due; no code is given for a section that does not apply", () => {
  const at = (category, amount, o) => T.compute(base(Object.assign({ category, amount: R(amount), date: "2026-04-01", smallPayer: true }, o)));
  const due = /TDS is still due/;
  assert.doesNotMatch(at("rentland", 50000).reason, due, "exactly 50,000 a month is not above the limit");
  assert.match(at("rentland", 50001).reason, due);
  assert.doesNotMatch(at("rentland", 100000, { months: 2 }).reason, due);
  assert.doesNotMatch(at("rentplant", 90000).reason, due, "Sl. 2(i) covers land and building only");
  assert.doesNotMatch(at("prof", 5000000).reason, due);
  assert.match(at("prof", 1, { priorTotal: R(5000000) }).reason, /TDS is still due.*Sl\. 6\(ii\)/);
  assert.match(at("contract", 5000001, { date: "2026-03-31" }).reason, /TDS is still due.*§194M/);
  assert.doesNotMatch(at("fts", 9000000).reason, due, "Sl. 6(ii) does not name technical fees");
  const r = at("rentland", 60000);
  assert.equal(r.code, null);
  assert.equal(r.unworked, true, "the page must not show a zero as the tax to deduct");
  assert.equal(at("rentland", 50000).unworked, undefined);
  assert.doesNotMatch(r.notes.join(" "), /payment code/);
  assert.match(at("contract", 60000).reason, /association of persons/);
  assert.doesNotMatch(at("prof", 60000).reason, /association of persons/);
});

test("exactly at a limit reads as not above it, never as below it", () => {
  assert.match(T.compute(base({ category: "prof", amount: R(50000) })).reason, /not above the ₹50,000\.00/);
});

test("validation errors", () => {
  assert.equal(T.compute(base({ category: "nope", amount: R(1) })).ok, false);
  assert.equal(T.compute(base({ category: "prof", amount: null })).ok, false);
  assert.equal(T.compute(base({ category: "prof", amount: R(10), gst: R(20) })).ok, false);
  assert.equal(T.compute(base({ category: "prof", amount: R(10), priorTotal: R(1), priorUntaxed: R(2) })).ok, false);
  assert.equal(T.compute(base({ category: "prof", amount: R(10), date: "2025-02-30" })).ok, false);
  assert.equal(T.compute(base({ category: "prof", amount: R(10), date: "2022-05-01" })).ok, false);
  assert.equal(T.compute(base({ category: "rentland", amount: R(10), months: 0 })).ok, false);
});
