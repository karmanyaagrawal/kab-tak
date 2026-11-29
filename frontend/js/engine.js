// Kab Tak? rules engine.
// Pure functions only: no DOM, no network. Runs in the browser and in Node tests.
// Everything process-specific lives in data/rules.json and data/letters.json.

const DAY_MS = 86400000;
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ---------- Dates (all calendar dates, counted in UTC so time zones never shift a day) ----------

export function parseDate(iso) {
  if (typeof iso !== "string" || !ISO_RE.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return null;
  return t;
}

export function toISO(t) {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function formatDate(iso) {
  const t = typeof iso === "number" ? iso : parseDate(iso);
  if (t === null || t === undefined) return "";
  const d = new Date(t);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function addDays(t, n) {
  return t + n * DAY_MS;
}

// Calendar months; a date that doesn't exist (31 Feb) falls back to the month's last day.
export function addMonths(t, n) {
  const d = new Date(t);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + n;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), lastDay));
}

export function diffDays(a, b) {
  return Math.round((a - b) / DAY_MS);
}

export function todayISO(now = new Date()) {
  // The user's own calendar day, not UTC's.
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

// ---------- Fields ----------

export function isVisible(field, values) {
  if (!field.showIf) return true;
  const v = values[field.showIf.field];
  if (field.showIf.in) return field.showIf.in.includes(v);
  return v === field.showIf.equals;
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

// Returns { fieldId: "message" } for every problem; empty object means valid.
export function validate(process, values, today) {
  const errors = {};
  const tToday = parseDate(today);
  for (const f of process.fields) {
    if (!isVisible(f, values)) continue;
    const v = values[f.id];
    const empty = v === undefined || v === null || v === "" || v === false;
    if (f.required && empty && f.type !== "checkbox") {
      errors[f.id] = f.type === "select" ? "Choose an option." : "Fill this in.";
      continue;
    }
    if (empty) continue;
    if (f.type === "date") {
      const t = parseDate(v);
      if (t === null) { errors[f.id] = "Enter a real date."; continue; }
      if (t > tToday) { errors[f.id] = "This date is in the future. Use the date it actually happened."; continue; }
      if (t < parseDate("2005-10-12")) { errors[f.id] = "That's earlier than these rules apply. Check the year."; continue; }
    }
    if (f.type === "text" && typeof v === "string" && f.max && v.length > f.max) {
      errors[f.id] = `Keep this under ${f.max} characters.`;
    }
    if (f.type === "select" && !f.options.some((o) => o.value === v)) {
      errors[f.id] = "Choose an option.";
    }
  }
  // A reply can't arrive before the application.
  const startField = process.start.field;
  const dateField = process.response && process.response.dateField;
  if (dateField && !errors[dateField] && !errors[startField] && values[dateField] && isVisible(process.fields.find((f) => f.id === dateField), values)) {
    if (parseDate(values[dateField]) < parseDate(values[startField])) {
      errors[dateField] = "This is before the date you applied.";
    }
  }
  return errors;
}

// ---------- Evaluation ----------

function computeDeadline(rule, start, values) {
  let days = rule.days;
  let add = 0;
  const applied = [];
  for (const m of rule.modifiers || []) {
    if (values[m.if.field] !== m.if.equals) continue;
    if (m.set && typeof m.set.days === "number") days = m.set.days;
    if (m.add && typeof m.add.days === "number") add += m.add.days;
    applied.push(m.cite);
  }
  const date = rule.months ? addDays(addMonths(start, rule.months), add) : addDays(start, days + add);
  return { date, applied };
}

export function evaluate(rules, type, values, today) {
  const p = rules.processes[type];
  if (!p) throw new Error(`Unknown process: ${type}`);
  const tToday = parseDate(today);
  const start = parseDate(values[p.start.field]);
  if (start === null || tToday === null) throw new Error("Missing start date");

  const { date: deadline, applied } = computeDeadline(p.deadline, start, values);
  const guideline = p.deadline.kind === "guideline";
  const resp = p.response || {};
  const status = values[resp.field];
  const respDate = resp.dateField ? parseDate(values[resp.dateField]) : null;

  let state;
  let windowClose = null;
  let followUpDate = null;
  const daysToDeadline = diffDays(deadline, tToday);
  const daysOverdue = -daysToDeadline;

  if (status === resp.resolved) {
    state = "resolved";
  } else if (resp.unsatisfactory && status === resp.unsatisfactory && respDate !== null) {
    windowClose = addDays(respDate, p.window.days);
    state = tToday <= windowClose ? "unsatisfactory" : "window_closed";
  } else if (tToday <= deadline) {
    state = "on_time";
  } else if (p.window) {
    windowClose = addDays(deadline, p.window.days);
    state = tToday <= windowClose ? "overdue" : "window_closed";
  } else if (p.followUp) {
    followUpDate = addDays(deadline, p.followUp.days);
    state = tToday > followUpDate ? "escalate" : "overdue";
  } else {
    state = "overdue";
  }
  if (p.window && windowClose === null && state === "on_time") windowClose = addDays(deadline, p.window.days);
  if (p.followUp && followUpDate === null && state !== "resolved") followUpDate = addDays(deadline, p.followUp.days);

  // Headline: what the stamp says.
  let headline;
  let sub = "";
  let tone;
  const winLeft = windowClose !== null ? diffDays(windowClose, tToday) : null;
  switch (state) {
    case "resolved":
      headline = "Resolved";
      tone = "done";
      break;
    case "on_time":
      headline = daysToDeadline === 0 ? "Due today" : `On time: ${plural(daysToDeadline, "day")} left`;
      sub = `${p.deadline.label}: ${formatDate(deadline)}`;
      tone = "ok";
      break;
    case "overdue":
      headline = guideline ? `${plural(daysOverdue, "day")} past check-in` : `Overdue by ${plural(daysOverdue, "day")}`;
      if (winLeft !== null) sub = winLeft === 0 ? "Your appeal window closes today" : `Your appeal window closes in ${plural(winLeft, "day")}`;
      else if (followUpDate !== null) sub = `Escalate on ${formatDate(followUpDate)} if nothing changes`;
      tone = guideline ? "soft" : "late";
      break;
    case "escalate":
      headline = guideline ? `${plural(daysOverdue, "day")} past check-in` : `Overdue by ${plural(daysOverdue, "day")}`;
      sub = "Time to escalate";
      tone = "late";
      break;
    case "unsatisfactory":
      headline = winLeft === 0 ? "Appeal window closes today" : `Appeal window closes in ${plural(winLeft, "day")}`;
      sub = `File by ${formatDate(windowClose)}`;
      tone = "urgent";
      break;
    case "window_closed":
      headline = `Appeal window closed ${plural(-winLeft, "day")} ago`;
      sub = "You can still file a late appeal with a reason";
      tone = "late";
      break;
  }

  // Ledger rows.
  const rows = [{ date: start, key: "start", label: p.start.label }];
  rows.push({
    date: deadline,
    key: "deadline",
    label: p.deadline.label,
    cite: [p.deadline.cite, ...applied].join(" · "),
    kind: p.deadline.kind,
  });
  if (respDate !== null && (status === resp.unsatisfactory || status === resp.resolved)) {
    rows.push({ date: respDate, key: "response", label: status === resp.resolved ? "You got a reply" : "You got an incomplete reply" });
  }
  if (windowClose !== null && state !== "resolved") {
    rows.push({ date: windowClose, key: "window", label: p.window.label, cite: p.window.cite });
  }
  if (followUpDate !== null && state !== "resolved") {
    rows.push({ date: followUpDate, key: "followup", label: p.followUp.label, cite: p.followUp.cite, kind: p.followUp.kind });
  }
  rows.push({ date: tToday, key: "today", label: "Today" });
  rows.sort((a, b) => a.date - b.date || (a.key === "today" ? 1 : b.key === "today" ? -1 : 0));
  for (const r of rows) {
    r.when = r.key === "today" ? "today" : r.date < tToday ? "past" : r.date === tToday ? "today" : "future";
    r.iso = toISO(r.date);
    r.display = formatDate(r.date);
  }

  // Notes shown under the ledger.
  const notes = [];
  if (p.deadline.caveat) notes.push(p.deadline.caveat);
  if (p.deadline.note) notes.push(p.deadline.note);
  if ((state === "overdue" || state === "window_closed" || state === "escalate") && p.deadline.missedNote) notes.push(p.deadline.missedNote);
  if (state === "window_closed" && p.window && p.window.lateNote) notes.push(p.window.lateNote);
  if (p.window && p.window.note && state !== "resolved") notes.push(p.window.note);
  if (guideline) notes.push("There's no legal deadline for this. The 60-day check-in is our own rule of thumb, so the letters ask politely rather than cite a breach.");

  // Next date worth a calendar reminder.
  const future = rows.filter((r) => r.when === "future" && r.key !== "start" && r.key !== "response");
  const next = future.length ? future[0] : null;

  return {
    type,
    state,
    tone,
    headline,
    sub,
    guideline,
    startDate: start,
    deadlineDate: deadline,
    windowClose,
    followUpDate,
    daysOverdue: Math.max(0, daysOverdue),
    daysSinceStart: diffDays(tToday, start),
    rows,
    notes,
    actions: (p.actions[state] || []).map((a) => ({ ...a })),
    nextReminder: next ? { iso: next.iso, title: next.label, cite: next.cite || "" } : null,
  };
}

// ---------- Letters ----------

const BLANK = "[__________]";

function fill(text, vars) {
  return text.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    const v = vars[k];
    if (k.endsWith("Phrase")) return v || "";
    return v === undefined || v === null || v === "" ? BLANK : String(v);
  });
}

export function buildLetter(rules, letters, type, values, evaluation, profile, today) {
  const p = rules.processes[type];
  const action = evaluation.actions.find((a) => a.letter) || null;
  return (letterId) => {
    const L = letters[letterId];
    if (!L) throw new Error(`Unknown letter: ${letterId}`);
    const vars = {};
    for (const f of p.fields) {
      const v = values[f.id];
      if (f.type === "date") vars[f.id] = v ? formatDate(v) : "";
      else if (f.type === "select") {
        const o = f.options.find((x) => x.value === v);
        vars[f.id] = o ? o.label : "";
      } else vars[f.id] = typeof v === "string" ? v.trim() : v;
    }
    const scheme = p.fields.find((f) => f.id === "scheme");
    if (scheme) {
      const o = scheme.options.find((x) => x.value === values.scheme);
      vars.schemeName = o ? o.label : "";
    }
    vars.today = formatDate(today);
    vars.startDate = formatDate(evaluation.startDate);
    vars.deadlineDate = formatDate(evaluation.deadlineDate);
    vars.windowClose = evaluation.windowClose ? formatDate(evaluation.windowClose) : "";
    vars.daysOverdue = evaluation.daysOverdue;
    vars.daysSinceStart = evaluation.daysSinceStart;
    const phrase = (id, label) => (values[id] && String(values[id]).trim() ? ` (${label} ${String(values[id]).trim()})` : "");
    vars.applicationNoPhrase = phrase("applicationNo", "registration number");
    vars.enrolmentNoPhrase = phrase("enrolmentNo", "enrolment number");
    vars.applicationIdPhrase = phrase("applicationId", "application ID");
    if (L.grounds) {
      const g = L.grounds[evaluation.state] || L.grounds.overdue;
      vars.groundsParagraph = fill(g, vars);
    }

    const prof = profile || {};
    const from = [prof.name, ...(prof.address || "").split("\n"), prof.phone, prof.email]
      .map((s) => (s || "").trim())
      .filter(Boolean);
    return {
      id: letterId,
      title: L.title,
      from: from.length ? from : ["[Your name]", "[Your address]"],
      date: formatDate(today),
      to: L.to.map((l) => fill(l, vars)),
      subject: fill(L.subject, vars),
      body: L.body.map((b) => fill(b, vars)).filter((b) => b.trim() !== ""),
      enclosures: L.enclosures || [],
      signoff: ["Yours faithfully,", prof.name ? prof.name.trim() : "[Your name and signature]"],
      hasBlanks: false,
      _action: action,
    };
  };
}

export function letterHasBlanks(letter) {
  const all = [...letter.from, ...letter.to, letter.subject, ...letter.body, ...letter.signoff].join("\n");
  return all.includes("[");
}

// The subset of case data that may leave the device. Private fields never do.
export function publicFields(process, values) {
  const out = {};
  for (const f of process.fields) {
    if (f.private) continue;
    if (!isVisible(f, values)) continue;
    const v = values[f.id];
    if (v === undefined || v === "" || v === null) continue;
    out[f.id] = v;
  }
  return out;
}
