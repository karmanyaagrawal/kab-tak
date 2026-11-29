import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  evaluate, validate, parseDate, addMonths, toISO, buildLetter, letterHasBlanks, publicFields,
} from "../frontend/js/engine.js";

const rules = JSON.parse(readFileSync(new URL("../frontend/data/rules.json", import.meta.url)));
const letters = JSON.parse(readFileSync(new URL("../frontend/data/letters.json", import.meta.url)));

const rti = (o) => ({ authority: "Test Office", receivedDate: "2026-10-01", replyStatus: "none", ...o });

test("dates: invalid calendar dates are rejected", () => {
  assert.equal(parseDate("2026-02-30"), null);
  assert.equal(parseDate("2026-13-01"), null);
  assert.equal(parseDate("26-1-1"), null);
  assert.ok(parseDate("2024-02-29"));
});

test("dates: adding months clamps to month end", () => {
  assert.equal(toISO(addMonths(parseDate("2026-11-30"), 3)), "2027-02-28");
  assert.equal(toISO(addMonths(parseDate("2026-01-15"), 3)), "2026-04-15");
});

test("RTI reply: 30 days from receipt, on time before then", () => {
  const e = evaluate(rules, "rti_reply", rti(), "2026-10-20");
  assert.equal(e.state, "on_time");
  assert.equal(toISO(e.deadlineDate), "2026-10-31");
  assert.equal(e.headline, "On time: 11 days left");
});

test("RTI reply: deadline day itself is still on time", () => {
  const e = evaluate(rules, "rti_reply", rti(), "2026-10-31");
  assert.equal(e.state, "on_time");
  assert.equal(e.headline, "Due today");
});

test("RTI reply: overdue opens a 30-day appeal window", () => {
  const e = evaluate(rules, "rti_reply", rti(), "2026-11-10");
  assert.equal(e.state, "overdue");
  assert.equal(e.headline, "Overdue by 10 days");
  assert.equal(toISO(e.windowClose), "2026-11-30");
  assert.equal(e.sub, "Your appeal window closes in 20 days");
  assert.equal(e.actions[0].letter, "rti_first_appeal");
});

test("RTI reply: window closes, late appeal suggested", () => {
  const e = evaluate(rules, "rti_reply", rti(), "2026-12-05");
  assert.equal(e.state, "window_closed");
  assert.match(e.headline, /closed 5 days ago/);
});

test("RTI reply: life or liberty means 48 hours", () => {
  const e = evaluate(rules, "rti_reply", rti({ lifeLiberty: true }), "2026-10-02");
  assert.equal(toISO(e.deadlineDate), "2026-10-03");
});

test("RTI reply: APIO adds 5 days", () => {
  const e = evaluate(rules, "rti_reply", rti({ viaApio: true }), "2026-10-02");
  assert.equal(toISO(e.deadlineDate), "2026-11-05");
});

test("RTI reply: unsatisfactory reply starts the window from the reply date", () => {
  const e = evaluate(rules, "rti_reply", rti({ replyStatus: "unsatisfactory", replyDate: "2026-10-15" }), "2026-10-20");
  assert.equal(e.state, "unsatisfactory");
  assert.equal(toISO(e.windowClose), "2026-11-14");
});

test("RTI reply: satisfied means resolved, no actions to escalate", () => {
  const e = evaluate(rules, "rti_reply", rti({ replyStatus: "satisfied", replyDate: "2026-10-15" }), "2026-11-20");
  assert.equal(e.state, "resolved");
  assert.equal(e.actions[0].type, "done");
});

test("RTI first appeal: 30 days, then 90-day second-appeal window", () => {
  const e = evaluate(rules, "rti_first_appeal", { authority: "X", filedDate: "2026-09-01", decisionStatus: "none" }, "2026-10-15");
  assert.equal(e.state, "overdue");
  assert.equal(toISO(e.deadlineDate), "2026-10-01");
  assert.equal(toISO(e.windowClose), "2026-12-30");
});

test("UDID: 3 calendar months, then escalate after 15 days", () => {
  const v = { authority: "District Hospital", applicationDate: "2026-06-10", udidStatus: "none" };
  assert.equal(evaluate(rules, "udid", v, "2026-09-01").state, "on_time");
  const late = evaluate(rules, "udid", v, "2026-09-20");
  assert.equal(toISO(late.deadlineDate), "2026-09-10");
  assert.equal(late.state, "overdue");
  assert.equal(late.actions[0].letter, "udid_reminder");
  const esc = evaluate(rules, "udid", v, "2026-10-01");
  assert.equal(esc.state, "escalate");
  assert.equal(esc.actions[0].letter, "udid_grievance");
});

test("Scholarship: guideline wording, chain to RTI after follow-up", () => {
  const v = { scheme: "postmatric", authority: "Social Welfare Dept", verifiedDate: "2026-04-01", payStatus: "none" };
  const e = evaluate(rules, "scholarship", v, "2026-11-29");
  assert.equal(e.guideline, true);
  assert.equal(e.state, "escalate");
  assert.match(e.headline, /past check-in/);
  assert.equal(e.actions[0].track, "rti_reply");
});

test("validate: future dates and missing required fields are caught", () => {
  const p = rules.processes.rti_reply;
  const errs = validate(p, { receivedDate: "2027-01-01" }, "2026-11-29");
  assert.ok(errs.authority);
  assert.ok(errs.receivedDate);
  assert.ok(errs.replyStatus);
});

test("validate: reply before application is caught", () => {
  const p = rules.processes.rti_reply;
  const errs = validate(p, rti({ replyStatus: "unsatisfactory", replyDate: "2026-09-01" }), "2026-11-29");
  assert.ok(errs.replyDate);
});

test("validate: hidden fields are not required", () => {
  const p = rules.processes.rti_reply;
  assert.deepEqual(validate(p, rti(), "2026-11-29"), {});
});

test("privacy: private fields never go into the shareable record", () => {
  const p = rules.processes.rti_reply;
  const out = publicFields(p, rti({ subject: "my medical records", applicationNo: "ABC123" }));
  assert.equal(out.subject, undefined);
  assert.equal(out.applicationNo, undefined);
  assert.equal(out.authority, "Test Office");
});

test("every action's letter exists, and letters fill without stray placeholders", () => {
  const today = "2026-11-29";
  const samples = {
    rti_reply: rti({ subject: "s" }),
    rti_first_appeal: { authority: "X", filedDate: "2026-09-01", decisionStatus: "none", rtiDate: "2026-07-01", subject: "s" },
    udid: { authority: "H", applicationDate: "2026-03-01", udidStatus: "none" },
    scholarship: { scheme: "state", authority: "D", institute: "I", verifiedDate: "2026-04-01", payStatus: "none" },
  };
  for (const [type, p] of Object.entries(rules.processes)) {
    for (const list of Object.values(p.actions)) {
      for (const a of list) if (a.letter) assert.ok(letters[a.letter], `${type} → ${a.letter}`);
    }
    const ev = evaluate(rules, type, samples[type], today);
    const make = buildLetter(rules, letters, type, samples[type], ev, { name: "A Student", address: "Bengaluru" }, today);
    for (const a of ev.actions.filter((x) => x.letter)) {
      const L = make(a.letter);
      const text = [...L.to, L.subject, ...L.body].join(" ");
      assert.ok(!text.includes("{{"), `${a.letter} has unfilled placeholder`);
      assert.ok(L.body.length >= 2);
      assert.equal(typeof letterHasBlanks(L), "boolean");
    }
  }
});

test("optional numbers leave no blank when missing", () => {
  const v = { scheme: "state", authority: "D", institute: "I", verifiedDate: "2026-04-01", payStatus: "none" };
  const ev = evaluate(rules, "scholarship", v, "2026-11-29");
  const L = buildLetter(rules, letters, "scholarship", v, ev, { name: "A" }, "2026-11-29")("rti_application");
  assert.ok(!L.body[0].includes("["), L.body[0]);
  const L2 = buildLetter(rules, letters, "scholarship", { ...v, applicationId: "KA123" }, ev, { name: "A" }, "2026-11-29")("rti_application");
  assert.match(L2.body[0], /application ID KA123/);
});
