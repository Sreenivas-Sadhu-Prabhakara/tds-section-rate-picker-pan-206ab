/* TDS section & rate picker — page wiring. All logic lives in tds.js. No network, no storage. */
(function () {
  "use strict";
  var T = window.TDS;
  function $(id) { return document.getElementById(id); }

  var el = {};
  ["cat", "date", "pan", "spec", "transporter", "small", "amount", "gst", "prior", "priorUntaxed", "months",
   "ovRate", "ovSingle", "ovAggregate", "ovMonthly"].forEach(function (id) { el[id] = $(id); });
  var payeeBtns = document.querySelectorAll("[data-payee]");
  var payeeType = "other";

  // Payment-type list, grouped by section.
  var groups = {};
  T.CATEGORIES.forEach(function (c) {
    if (!groups[c.section]) {
      groups[c.section] = document.createElement("optgroup");
      groups[c.section].label = "§" + c.section;
      el.cat.appendChild(groups[c.section]);
    }
    var o = document.createElement("option");
    o.value = c.id;
    o.textContent = c.label;
    groups[c.section].appendChild(o);
  });

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function rupeeStr(paise) { return (paise / 100n).toString(); }

  // Refill the editable rate/threshold boxes with the defaults for the current type, date and payee.
  function loadDefaults() {
    var r = T.rulesFor(el.cat.value, el.date.value, payeeType);
    var t = r ? r.threshold : { kind: "none" };
    el.ovRate.value = r ? String(r.rateBp / 100) : "";
    el.ovSingle.value = t.single !== undefined ? rupeeStr(t.single) : "";
    el.ovAggregate.value = t.aggregate !== undefined ? rupeeStr(t.aggregate) : "";
    el.ovMonthly.value = t.monthly !== undefined ? rupeeStr(t.monthly) : "";
    $("f-ovSingle").hidden = t.single === undefined;
    $("f-ovAggregate").hidden = t.aggregate === undefined;
    $("f-ovMonthly").hidden = t.monthly === undefined;
    $("ov-none").hidden = t.kind !== "none";
    $("ov-section").textContent = r ? r.cite : "—";
    // The section names follow the date: 1961 Act to 31 March 2026, 2025 Act after it.
    if (r) T.CATEGORIES.forEach(function (c) {
      var x = T.rulesFor(c.id, el.date.value, payeeType);
      groups[c.section].label = x.code ? x.cite + " (old §" + c.section + ")" : x.cite;
    });
  }

  function money(node) { return node.value.trim() === "" ? 0n : T.parseMoney(node.value); }

  function list(node, items) {
    node.textContent = "";
    items.forEach(function (s) { var li = document.createElement("li"); li.textContent = s; node.appendChild(li); });
    node.hidden = items.length === 0;
  }

  function set(id, text) { $(id).textContent = text; }

  function compute() {
    var cat = el.cat.value, isRent = cat === "rentland" || cat === "rentplant";
    $("f-transporter").hidden = cat !== "contract";
    $("f-months").hidden = !isRent;
    $("f-payee").hidden = cat !== "contract";
    var errors = [];
    var ov = { rateBp: T.parseRate(el.ovRate.value) };
    if (ov.rateBp === null) errors.push("Rate in “Rates in use” must be a percentage from 0 to 100.");
    [["single", el.ovSingle], ["aggregate", el.ovAggregate], ["monthly", el.ovMonthly]].forEach(function (p) {
      if (p[1].closest(".field").hidden) return;
      ov[p[0]] = T.parseMoney(p[1].value);
      if (ov[p[0]] === null) errors.push("Thresholds in “Rates in use” must be rupee amounts.");
    });
    var months = Number(el.months.value || "1");
    var amount = el.amount.value.trim() === "" ? null : T.parseMoney(el.amount.value);
    if (el.amount.value.trim() !== "" && amount === null) errors.push("Invoice amount is not a valid rupee amount (up to 2 decimals).");
    var res = errors.length ? { ok: false, errors: errors } : T.compute({
      category: cat, date: el.date.value, payeeType: payeeType, pan: el.pan.value,
      specifiedPerson: el.spec.value === "yes", transporter: el.transporter.value === "yes", smallPayer: el.small.value === "yes",
      amount: amount, gst: money(el.gst), priorTotal: money(el.prior), priorUntaxed: money(el.priorUntaxed),
      months: isRent ? months : 1, override: ov
    });
    render(res);
  }

  function render(res) {
    list($("errors"), res.ok ? [] : res.errors);
    $("result-body").hidden = !res.ok;
    if (!res.ok) { set("tds-main", "—"); set("tds-sub", "Fix the inputs to see the deduction."); return; }
    set("tds-main", res.unworked ? "Not worked out" : T.formatINR(res.tds));
    set("tds-sub", res.reason);
    set("r-section", res.cite + " · " + res.yearWord + " " + res.fy);
    set("r-code", res.code || (res.yearWord === "FY" ? "— (codes start on 1 April 2026)" : "—"));
    set("r-threshold", T.describeThreshold(res.threshold));
    set("r-base", res.deduct ? T.formatINR(res.base) : "—");
    set("r-normal", T.formatRate(res.normalBp));
    var basis = { section: "section rate", "206AA": "§206AA — no / inoperative PAN", "397(2)": "§397(2) — no / inoperative PAN", "206AB": "§206AB — specified non-filer",
      "206AA+206AB": "higher of §206AA and §206AB", none: "not deductible" }[res.basis];
    set("r-applied", res.deduct ? T.formatRate(res.appliedBp) + " (" + basis + ")" : "—");
    set("r-tds", res.unworked ? "not worked out" : T.formatINR(res.tds));
    set("r-net", res.unworked ? "—" : T.formatINR(res.net));
    set("r-due", res.depositDue ? res.depositDue : "—");
    list($("warnings"), res.warnings);
    list($("notes"), res.notes);
  }

  function onRuleInput() { loadDefaults(); compute(); }

  for (var i = 0; i < payeeBtns.length; i++) {
    payeeBtns[i].addEventListener("click", function (e) {
      payeeType = e.currentTarget.getAttribute("data-payee");
      for (var j = 0; j < payeeBtns.length; j++) payeeBtns[j].setAttribute("aria-pressed", String(payeeBtns[j] === e.currentTarget));
      onRuleInput();
    });
  }
  el.cat.addEventListener("change", onRuleInput);
  el.date.addEventListener("change", onRuleInput);
  ["pan", "spec", "transporter", "small"].forEach(function (k) { el[k].addEventListener("change", compute); });
  ["amount", "gst", "prior", "priorUntaxed", "months", "ovRate", "ovSingle", "ovAggregate", "ovMonthly"].forEach(function (k) {
    el[k].addEventListener("input", compute);
  });
  $("ov-reset").addEventListener("click", onRuleInput);
  $("print").addEventListener("click", function () { window.print(); });
  $("reset").addEventListener("click", function () {
    ["amount", "gst", "prior", "priorUntaxed"].forEach(function (k) { el[k].value = ""; });
    el.months.value = "1";
    el.pan.value = "valid"; el.spec.value = "no"; el.transporter.value = "no"; el.small.value = "no";
    el.date.value = today();
    onRuleInput();
  });

  el.date.value = today();
  el.amount.value = "118000";
  el.gst.value = "18000";
  el.cat.value = "prof";
  onRuleInput();
})();
