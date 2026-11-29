import { LANGS, getLang, setLang, t, loadUITranslations, startAutoTranslate, translatePage } from "./i18n.js";
import { h, toast, download } from "./dom.js";
import {
  evaluate, validate, isVisible, formatDate, todayISO, parseDate, addDays, toISO,
  buildLetter, letterHasBlanks, publicFields,
} from "./engine.js";
import * as store from "./store.js";
import { buildICS } from "./ics.js";
import { letterToPDF, letterToText } from "./pdf.js";

let RULES;
let LETTERS;
const main = document.getElementById("main");

// A ?today=YYYY-MM-DD query lets testers and the demo video jump forward in time.
function today() {
  const q = new URLSearchParams(location.search).get("today");
  return q && parseDate(q) !== null ? q : todayISO();
}
const daysAgo = (n) => toISO(addDays(parseDate(today()), -n));

const SAMPLES = {
  scholarship: { scheme: "postmatric", authority: "Social Welfare Department, Karnataka", institute: "Ramaiah Institute of Technology", verifiedDate: () => daysAgo(243), payStatus: "none" },
  rti_reply: { authority: "Office of the Registrar, Bangalore University", receivedDate: () => daysAgo(48), subject: "Copies of my answer scripts for semester 3", replyStatus: "none" },
  udid: { authority: "District Hospital, Tumakuru", applicationDate: () => daysAgo(110), udidStatus: "none" },
  rti_first_appeal: { authority: "Bangalore University", filedDate: () => daysAgo(40), rtiDate: () => daysAgo(105), subject: "Copies of my answer scripts for semester 3", decisionStatus: "none" },
};
const sample = (type) => Object.fromEntries(Object.entries(SAMPLES[type]).map(([k, v]) => [k, typeof v === "function" ? v() : v]));

// When one case leads to another (a missed RTI reply leads to a first appeal), prefill the next one.
function chainValues(fromType, values, toType) {
  const t = today();
  if (toType === "rti_first_appeal") {
    return { authority: values.authority, filedDate: t, rtiDate: values.receivedDate, subject: values.subject, decisionStatus: "none" };
  }
  if (toType === "rti_reply") {
    const p = RULES.processes[fromType];
    const scheme = p.fields.find((f) => f.id === "scheme");
    const label = scheme ? (scheme.options.find((o) => o.value === values.scheme) || {}).label : "";
    return { authority: values.authority, receivedDate: t, subject: `Status of my ${label || "scholarship"} application`, replyStatus: "none" };
  }
  return {};
}

// ---------- Router ----------
async function route() {
  const hash = location.hash.replace(/^#/, "") || "/";
  const [, view, arg] = hash.split("/");
  document.querySelectorAll(".masthead nav a").forEach((a) => a.removeAttribute("aria-current"));
  main.replaceChildren();
  window.scrollTo(0, 0);
  try {
    if (!view) renderHome();
    else if (view === "new" && RULES.processes[arg]) renderForm(arg);
    else if (view === "sample" && SAMPLES[arg]) { store.setDraft({ type: arg, values: sample(arg), sample: true }); location.replace(`#/draft${location.search}`); return; }
    else if (view === "draft") renderDraft();
    else if (view === "case") await renderSaved(arg);
    else if (view === "edit") await renderEdit(arg);
    else if (view === "cases") renderCases();
    else if (view === "privacy") renderPrivacy();
    else if (view === "impact") await renderImpact();
    else if (view === "guide") await renderGuide();
    else renderNotFound();
  } catch (e) {
    main.replaceChildren(h("div", { class: "page" }, h("h1", { text: "Something went wrong" }), h("p", { text: e.message || String(e) }), h("a", { href: "#/", text: "Go to the start" })));
  }
  main.focus({ preventScroll: true });
}

function setTitle(t) { document.title = t ? `${t} – Kab Tak?` : "Kab Tak? – is your application overdue?"; }
function mark(nav) { const a = document.querySelector(`.masthead nav a[href="#/${nav}"]`); if (a) a.setAttribute("aria-current", "page"); }

// ---------- Home ----------
function renderHome() {
  setTitle("");
  const order = ["scholarship", "rti_reply", "udid", "rti_first_appeal"];
  const pick = t("pick"), how = t("how"), samples = t("samples"), note = t("englishNote");
  main.append(h("div", { class: "page", lang: getLang() },
    h("section", { class: "hero" },
      h("h1", { text: t("heroTitle") }),
      h("p", { class: "lede", text: t("heroLede") }),
    ),
    h("aside", { class: "problem-card", "aria-labelledby": "problem-title" },
      h("h2", { id: "problem-title", text: t("problemTitle") }),
      h("p", { text: t("problemText") }),
      h("p", { class: "problem-actions" },
        h("a", { class: "btn", href: "#/guide", text: t("problemBtn") }),
        h("a", { class: "btn secondary", href: "tel:15100", text: "15100" }))),
    h("h2", { class: "section-title", id: "pick-title", text: t("pickTitle") }),
    note ? h("p", { class: "where", text: note }) : null,
    h("ul", { class: "pick", "aria-labelledby": "pick-title" },
      order.map((k) => h("li", null, h("a", { href: `#/new/${k}` },
        h("span", { class: "pick-title", text: pick[k][0] }),
        h("span", { class: "pick-rule", text: pick[k][1] }),
        h("span", { class: "pick-go", text: t("check") }),
      ))),
    ),
    h("h2", { class: "section-title", text: t("howTitle") }),
    h("ol", { class: "steps" }, how.map(([b, rest]) => h("li", null, h("span", null, h("strong", { text: b }), rest)))),
    h("h2", { class: "section-title", text: t("lookTitle") }),
    h("p", { class: "samples" },
      h("a", { href: "#/sample/scholarship", text: samples[0] }),
      h("a", { href: "#/sample/rti_reply", text: samples[1] }),
      h("a", { href: "#/sample/udid", text: samples[2] }),
    ),
    installBlock(),
  ));
}

// ---------- Language bar (every page) ----------
function applyChrome() {
  const lang = getLang();
  document.documentElement.lang = lang === "en" ? "en-IN" : `${lang}-IN`;
  const labels = { cases: "navCases", impact: "navImpact", guide: "navGuide", privacy: "navPrivacy" };
  document.querySelectorAll(".masthead nav a").forEach((a) => {
    const k = labels[a.getAttribute("href").replace("#/", "")];
    if (k) a.textContent = t(k);
  });
  const foot = document.querySelector(".colophon .disclaimer");
  if (foot) foot.textContent = t("footer");
  const off = document.querySelector(".offline-bar");
  if (off) off.textContent = t("offline");
  const bar = document.querySelector(".lang-bar");
  if (bar) {
    bar.setAttribute("aria-label", t("langLabel"));
    bar.replaceChildren(...LANGS.map((l) => h("button", {
      type: "button", class: `lang-btn${l.code === lang ? " on" : ""}`, lang: l.code,
      "aria-pressed": l.code === lang ? "true" : "false", text: l.name,
      onclick: () => { setLang(l.code); applyChrome(); route(); translatePage(); },
    })));
  }
}

// ---------- Form ----------
function renderForm(type, { values: initial, editing, linkedFrom, note } = {}) {
  const p = RULES.processes[type];
  setTitle(p.name);
  const draft = store.getDraft();
  const values = { ...(initial || (draft && draft.type === type && !draft.editing ? draft.values : {})) };
  linkedFrom = linkedFrom || (draft && draft.type === type ? draft.linkedFrom : null);
  note = note || (draft && draft.type === type ? draft.note : null);
  for (const f of p.fields) if (f.type === "select" && values[f.id] === undefined && f.options.length && f.id.match(/Status$/)) values[f.id] = "none";

  const form = h("form", { class: "case-form", novalidate: true });
  const fieldsBox = h("div", { class: "contents" });
  const errors = {};

  function drawFields() {
    fieldsBox.replaceChildren(...p.fields.filter((f) => isVisible(f, values)).map((f) => fieldEl(f)));
  }

  function fieldEl(f) {
    const id = `f-${f.id}`;
    const err = errors[f.id];
    const helpId = f.help ? `${id}-help` : null;
    const errId = err ? `${id}-err` : null;
    const described = [helpId, errId].filter(Boolean).join(" ") || null;
    const onChange = (v) => {
      values[f.id] = v;
      delete errors[f.id];
      if (p.fields.some((x) => x.showIf && x.showIf.field === f.id)) {
        drawFields();
        const again = document.getElementById(id);
        if (again) again.focus();
      }
    };
    if (f.type === "checkbox") {
      return h("div", { class: "field check" },
        h("input", { type: "checkbox", id, checked: Boolean(values[f.id]), "aria-describedby": helpId, onchange: (e) => onChange(e.target.checked) }),
        h("div", null,
          h("label", { for: id, text: f.label }),
          f.help ? h("p", { class: "help check-help", id: helpId, text: f.help }) : null));
    }
    let control;
    if (f.type === "select") {
      control = h("select", { id, name: f.id, required: f.required, "aria-describedby": described, "aria-invalid": err ? "true" : null, onchange: (e) => onChange(e.target.value) },
        values[f.id] ? null : h("option", { value: "", text: "Choose one" }),
        f.options.map((o) => h("option", { value: o.value, text: o.label, selected: values[f.id] === o.value })));
    } else {
      control = h("input", {
        id, name: f.id, type: f.type === "date" ? "date" : "text",
        value: values[f.id] || "", required: f.required, maxlength: f.max || null,
        max: f.type === "date" ? today() : null, placeholder: f.placeholder || null,
        autocomplete: "off", "aria-describedby": described, "aria-invalid": err ? "true" : null,
        oninput: (e) => { values[f.id] = e.target.value; },
        onchange: (e) => onChange(e.target.value),
      });
    }
    return h("div", { class: `field${err ? " has-error" : ""}` },
      h("label", { for: id }, f.label, f.private ? h("span", { class: "private-tag", text: "Stays on this device" }) : null),
      f.help ? h("p", { class: "help", id: helpId, text: f.help }) : null,
      control,
      err ? h("p", { class: "error", id: errId, text: err }) : null);
  }

  drawFields();
  const submit = h("button", { class: "btn", type: "submit", text: editing ? "Save changes" : "Check my deadline" });
  form.append(fieldsBox, h("div", { class: "btn-row" }, submit));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    for (const k of Object.keys(errors)) delete errors[k];
    Object.assign(errors, validate(p, values, today()));
    if (Object.keys(errors).length) {
      drawFields();
      const first = p.fields.find((f) => errors[f.id]);
      const el = first && document.getElementById(`f-${first.id}`);
      if (el) el.focus();
      return;
    }
    const clean = {};
    for (const f of p.fields) if (isVisible(f, values) && values[f.id] !== undefined && values[f.id] !== "") clean[f.id] = typeof values[f.id] === "string" ? values[f.id].trim() : values[f.id];
    if (editing) {
      submit.disabled = true;
      try {
        await store.update(editing, type, publicFields(p, clean), privateOnly(p, clean));
        toast("Changes saved");
        location.hash = `#/case/${editing}`;
      } catch (err) {
        toast(err.message);
        submit.disabled = false;
      }
      return;
    }
    store.setDraft({ type, values: clean, linkedFrom: linkedFrom || null });
    location.hash = "#/draft";
  });

  main.append(h("div", { class: "page" },
    h("a", { class: "back", href: editing ? `#/case/${editing}` : "#/", text: editing ? "Back to this case" : "Back" }),
    h("div", { class: "form-head" },
      h("h1", { text: p.pick }),
      h("p", { text: p.summary }),
      note ? h("p", { class: "blank-warning", text: note }) : null),
    form));
}

function privateOnly(p, values) {
  const out = {};
  for (const f of p.fields) if (f.private && values[f.id]) out[f.id] = values[f.id];
  return out;
}

// ---------- Status ----------
function renderDraft() {
  const d = store.getDraft();
  if (!d || !RULES.processes[d.type]) { location.replace("#/"); return; }
  renderStatus({ type: d.type, values: d.values, saved: null, linkedFrom: d.linkedFrom });
}

async function renderSaved(id) {
  main.append(h("p", { class: "page loading", text: "Opening your case…" }));
  const got = await store.load(id);
  main.replaceChildren();
  if (!got || !RULES.processes[got.record.type]) { renderNotFound("We couldn't find that case. It may have been deleted, or the link was copied incorrectly."); return; }
  const values = { ...got.record.fields, ...got.priv };
  renderStatus({ type: got.record.type, values, saved: { id, remote: Boolean(got.record.remote), canEdit: got.canEdit }, linkedFrom: got.record.linkedFrom, offline: got.offline });
}

async function renderEdit(id) {
  const got = await store.load(id);
  if (!got || !got.canEdit) { renderNotFound("You can only change a case on the device that saved it."); return; }
  renderForm(got.record.type, { values: { ...got.record.fields, ...got.priv }, editing: id });
}

function renderStatus({ type, values, saved, linkedFrom, offline }) {
  const p = RULES.processes[type];
  const t = today();
  const ev = evaluate(RULES, type, values, t);
  setTitle(ev.headline);

  const page = h("div", { class: `page tone-${ev.tone}` });
  page.append(h("a", { class: "back", href: saved ? "#/cases" : `#/new/${type}`, text: saved ? "All my cases" : "Change the details" }));

  // The verdict.
  page.append(h("section", { class: "verdict", "aria-labelledby": "verdict-h" },
    h("p", { class: "process-name" }, `${p.name}${values.authority ? `, ${values.authority}` : ""}`),
    h("h1", { id: "verdict-h", class: "stamp" }, ev.headline, h("span", { class: "stamp-date", text: `as of ${formatDate(t)}` })),
    ev.sub ? h("p", { class: "sub", text: ev.sub }) : null));

  page.append(timelineBar(ev));

  if (offline) page.append(h("p", { class: "blank-warning", text: "Showing the copy saved on this device. We couldn't reach the server." }));

  // What to do next.
  const next = h("section", { class: "next", "aria-labelledby": "next-h" }, h("h2", { id: "next-h", text: "What to do next" }));
  ev.actions.forEach((a, i) => {
    const block = h("div", { class: `action${a.primary || i === 0 ? "" : " minor"}` });
    block.append(h("p", { text: a.text }));
    const row = h("div", { class: "btn-row" });
    if (a.type === "letter") {
      row.append(h("button", { class: a.primary || i === 0 ? "btn" : "btn secondary", type: "button", text: a.label, onclick: () => openLetter(type, values, ev, a.letter) }));
      if (a.track) {
        const target = RULES.processes[a.track];
        row.append(h("button", {
          class: "btn quiet", type: "button", text: `Track the ${target.name.replace(/^RTI /, "RTI ")} deadline too`,
          onclick: () => {
            store.setDraft({ type: a.track, values: chainValues(type, values, a.track), linkedFrom: saved ? saved.id : null, note: "We've filled this in from your last case. Change the date to the day the office actually receives your letter." });
            location.hash = `#/new/${a.track}`;
          },
        }));
      }
    } else {
      row.append(h("strong", { text: a.label }));
    }
    block.append(row);
    next.append(block);
  });
  if (ev.nextReminder) {
    next.append(h("div", { class: "action minor" },
      h("p", { text: `Next date to watch: ${ev.nextReminder.title.toLowerCase()}, ${formatDate(ev.nextReminder.iso)}.` }),
      h("div", { class: "btn-row" }, h("button", {
        class: "btn secondary", type: "button", text: "Add it to my calendar",
        onclick: () => {
          const blob = buildICS({ iso: ev.nextReminder.iso, title: `Kab Tak?: ${ev.nextReminder.title}`, description: `${p.name}${values.authority ? `, ${values.authority}` : ""}. ${ev.nextReminder.cite}`, url: saved ? location.href.split("?")[0] : "" });
          download(`kab-tak-${ev.nextReminder.iso}.ics`, blob);
          toast("Calendar file downloaded. Open it to add the reminder.");
        },
      }))));
  }
  next.append(h("p", { class: "guide-link" }, h("a", { href: "#/guide", text: "What to do with your letter: sending it, free legal aid, court and police (English, हिन्दी, ಕನ್ನಡ)" })));
  page.append(next);
  if (p.offices) page.append(officeFinder(p, values));

  // The ledger.
  page.append(h("h2", { class: "ledger-title", id: "ledger-h", text: "Your dates" }));
  page.append(h("ol", { class: "ledger", "aria-labelledby": "ledger-h" },
    ev.rows.map((r) => h("li", { class: `${r.when} ${r.key}`, "aria-current": r.key === "today" ? "date" : null },
      h("span", { class: "l-date" }, h("time", { datetime: r.iso, text: r.display })),
      h("span", { class: "l-body" },
        h("span", { class: "l-label", text: r.label }),
        r.kind === "guideline" ? h("span", { class: "l-kind", text: "our guideline" }) : null,
        r.cite ? h("span", { class: "l-cite", text: r.cite }) : null)))));
  if (ev.notes.length) page.append(h("div", { class: "notes" }, ev.notes.map((n) => h("p", { text: n }))));

  // Keep it.
  page.append(keepBox(type, values, saved, linkedFrom, ev.headline));

  // Manage.
  const manage = h("div", { class: "manage" });
  if (saved && saved.canEdit) {
    manage.append(h("a", { href: `#/edit/${saved.id}`, text: "Change details" }));
    let armed = false;
    const del = h("button", { class: "btn quiet", type: "button", text: "Delete this case" });
    del.addEventListener("click", async () => {
      if (!armed) { armed = true; del.textContent = "Tap again to delete for good"; return; }
      del.disabled = true;
      try { await store.remove(saved.id); toast("Case deleted"); location.hash = "#/cases"; } catch (e) { toast(e.message); del.disabled = false; }
    });
    manage.append(del);
  } else if (!saved) {
    manage.append(h("a", { href: "#/", text: "Start over" }));
  }
  page.append(manage);
  main.append(page);
}

// A horizontal bar from the start date to the last date that matters, with the deadline and today marked.
// Positions are set through the CSSOM (el.style), which the Content Security Policy allows.
function timelineBar(ev, { compact = false } = {}) {
  const marks = ev.rows.filter((r) => r.key !== "response");
  const start = ev.startDate;
  const end = Math.max(...marks.map((r) => r.date));
  const span = Math.max(end - start, 1);
  const pct = (d) => Math.min(100, Math.max(0, ((d - start) / span) * 100));
  const today = ev.rows.find((r) => r.key === "today");
  const fill = h("span", { class: "tl-fill" });
  fill.style.width = `${pct(today.date)}%`;
  const track = h("span", { class: "tl-track" }, fill);
  for (const r of marks) {
    if (r.key === "start" || r.key === "today") continue;
    const at = pct(r.date);
    const edge = at > 85 ? " edge-r" : at < 15 ? " edge-l" : "";
    const m = h("span", { class: `tl-mark tl-${r.key}${r.when === "past" ? " passed" : ""}${edge}` });
    m.style.left = `${at}%`;
    const label = r.key === "deadline" ? (ev.guideline ? "Check-in" : "Deadline") : r.key === "window" ? "Appeal closes" : "Escalate";
    if (!compact) m.append(h("span", { class: "tl-label", text: label }));
    track.append(m);
  }
  const dot = h("span", { class: "tl-today" });
  dot.style.left = `${pct(today.date)}%`;
  track.append(dot);
  const summary = `Timeline from ${formatDate(start)} to ${formatDate(end)}. Deadline ${formatDate(ev.deadlineDate)}. Today is ${formatDate(today.date)}.`;
  const box = h("div", { class: `timeline${compact ? " compact" : ""}`, role: "img", "aria-label": summary }, track);
  if (!compact) box.append(h("div", { class: "tl-ends", "aria-hidden": "true" }, h("span", { text: formatDate(start) }), h("span", { text: formatDate(end) })));
  return box;
}

// Lower number = more urgent. Cases that need a letter now come first, then the ones running out of time.
function urgency(ev) {
  const order = { unsatisfactory: 0, escalate: 1, overdue: 1, window_closed: 2, on_time: 3, resolved: 4 };
  const tie = ev.state === "on_time" ? -ev.daysOverdue + diffToDeadline(ev) : -ev.daysOverdue;
  return [order[ev.state] ?? 5, tie];
}
function diffToDeadline(ev) {
  const t = ev.rows.find((r) => r.key === "today").date;
  return Math.round((ev.deadlineDate - t) / 86400000);
}

function keepBox(type, values, saved, linkedFrom, shareHeadline = "") {
  const p = RULES.processes[type];
  const remote = store.remoteEnabled();
  const d0 = store.getDraft();
  const exampleDraft = !saved && Boolean(d0 && d0.sample && d0.type === type);
  if (saved) {
    const url = `${location.origin}${location.pathname}#/case/${saved.id}`;
    const input = h("input", { type: "text", readonly: true, value: url, "aria-label": "Private link to this case" });
    return h("section", { class: "keep", "aria-labelledby": "keep-h" },
      h("h2", { id: "keep-h", text: "Your private link" }),
      h("p", { text: "Bookmark it or send it to yourself to come back to this case." }),
      h("div", { class: "link-box" }, input, h("button", {
        class: "btn secondary", type: "button", text: "Copy",
        onclick: async () => { try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { input.select(); toast("Select the link and copy it"); } },
      })),
      saved.remote ? h("div", { class: "btn-row share-row" }, h("a", {
        class: "btn whatsapp", href: `https://wa.me/?text=${encodeURIComponent(`${p.name} on Kab Tak?: ${shareHeadline}. ${url}`)}`,
        target: "_blank", rel: "noopener noreferrer", text: "Share on WhatsApp",
      })) : null,
      h("p", { class: "where", text: saved.remote
        ? "Anyone with this link sees the dates and the office name. Your name and application numbers stay on this device."
        : (remote ? "This case is saved in this browser only (examples and cases saved offline stay on this device)." : "This link works in this browser only, because no server is connected.") }));
  }
  const btn = h("button", { class: "btn", type: "button", text: "Save and get a private link" });
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    btn.textContent = "Saving…";
    try {
      const draftNow = store.getDraft();
      const isSample = Boolean(draftNow && draftNow.sample && draftNow.type === type);
      const { id, offline } = await store.saveNew(type, publicFields(p, values), privateOnly(p, values), linkedFrom, { localOnly: isSample });
      store.clearDraft();
      toast(isSample ? "Example saved on this device only, so it isn't counted in the Impact totals." : offline ? "You're offline, so this case is saved on this device only." : "Saved");
      location.hash = `#/case/${id}`;
    } catch (e) {
      toast(e.message);
      btn.disabled = false;
      btn.textContent = "Save and get a private link";
    }
  });
  return h("section", { class: "keep", "aria-labelledby": "keep-h" },
    h("h2", { id: "keep-h", text: "Come back to this later" }),
    h("p", { text: exampleDraft
      ? "This is an example, so saving keeps it in this browser only and it isn't counted in the Impact totals. Change the details to your own dates to get a link that works on any phone."
      : remote
        ? "We'll keep the dates and the office name so you can open this case from any phone. Your name and application numbers stay on this device. Cases are deleted automatically after 400 days."
        : "We'll keep this case in this browser so you can come back to it." }),
    btn);
}

// ---------- Letter dialog ----------
function openLetter(type, values, ev, letterId) {
  const dlg = document.querySelector(".letter-dialog");
  const profile = { ...store.getProfile() };
  let remember = Object.keys(profile).length > 0 || true;
  const make = buildLetter(RULES, LETTERS, type, values, ev, profile, today());
  const sheet = h("div", { class: "sheet", "aria-live": "polite" });
  const warn = h("p", { class: "blank-warning", text: "Fill in the highlighted parts in [brackets] before you send it." });

  const withBlanks = (text) => text.split(/(\[[^\]]*\])/).map((part) => (/^\[.*\]$/.test(part) ? h("span", { class: "blank", text: part }) : part));

  // Blanks such as [Your state] or [state your reason] can be filled in here,
  // so the PDF and copied text come out complete. Name and address blanks are
  // filled from the details above instead.
  const PROFILE_BLANKS = new Set(["[Your name]", "[Your address]", "[Your name and signature]"]);
  const fills = {};
  let place = {};
  try { place = JSON.parse(localStorage.getItem("kt.place") || "{}") || {}; } catch { /* ignore */ }
  const applyFills = (L) => {
    const f = (t) => String(t).replace(/\[[^\]]*\]/g, (m) => (fills[m] && fills[m].trim() ? fills[m].trim() : m));
    return { ...L, from: L.from.map(f), to: L.to.map(f), subject: f(L.subject), body: L.body.map(f), signoff: L.signoff.map(f), enclosures: L.enclosures.map(f) };
  };
  const raw0 = make(letterId);
  const tokens = [...new Set([...raw0.from, ...raw0.to, raw0.subject, ...raw0.body, ...raw0.signoff, ...raw0.enclosures]
    .flatMap((t) => String(t).match(/\[[^\]]*\]/g) || []))].filter((t) => !PROFILE_BLANKS.has(t));
  if (tokens.includes("[Your state]") && place.state) fills["[Your state]"] = place.state;
  const blanksBox = tokens.length ? h("div", { class: "blanks" },
    h("p", { class: "blanks-title", text: "Fill in the blanks" }),
    ...tokens.map((t, i) => {
      const id = `b-${i}`;
      const label = t.slice(1, -1).replace(/^_+$/, "Missing detail");
      const long = /reason/i.test(t);
      const el = long
        ? h("textarea", { id, maxlength: 400, oninput: (e) => { fills[t] = e.target.value; draw(); } })
        : h("input", { id, type: "text", maxlength: 120, value: fills[t] || "", oninput: (e) => { fills[t] = e.target.value; draw(); } });
      if (long) el.value = fills[t] || "";
      return h("div", { class: "field" }, h("label", { for: id, text: label.charAt(0).toUpperCase() + label.slice(1) }), el);
    })) : "";

  function draw() {
    const L = applyFills(make(letterId));
    sheet.replaceChildren(
      h("div", { class: "s-from" }, ...L.from.map((l) => h("div", null, withBlanks(l)))),
      h("div", { class: "s-date", text: `Date: ${L.date}` }),
      h("div", null, "To,"), ...L.to.map((l) => h("div", null, withBlanks(l))),
      h("div", { class: "s-subject" }, "Subject: ", withBlanks(L.subject)),
      h("p", { text: "Sir / Madam," }),
      ...L.body.map((b) => h("p", null, withBlanks(b))),
      ...L.signoff.map((l) => h("div", null, withBlanks(l))),
      L.enclosures.length ? h("div", { class: "s-encl" }, h("strong", { text: "Enclosures:" }), ...L.enclosures.map((e, i) => h("div", { text: `${i + 1}. ${e}` }))) : "");
    warn.hidden = !letterHasBlanks(L);
    return L;
  }

  const input = (key, label, opts = {}) => {
    const id = `p-${key}`;
    const el = opts.multiline
      ? h("textarea", { id, autocomplete: opts.ac || "off", maxlength: 300, oninput: (e) => { profile[key] = e.target.value; draw(); } })
      : h("input", { id, type: opts.type || "text", autocomplete: opts.ac || "off", maxlength: 120, value: profile[key] || "", oninput: (e) => { profile[key] = e.target.value; draw(); } });
    if (opts.multiline) el.value = profile[key] || "";
    return h("div", { class: "field" }, h("label", { for: id, text: label }), el);
  };

  const rememberBox = h("input", { type: "checkbox", id: "p-remember", checked: remember, onchange: (e) => { remember = e.target.checked; } });
  const close = () => {
    if (remember) store.setProfile({ name: profile.name || "", address: profile.address || "", phone: profile.phone || "", email: profile.email || "" });
    else store.forgetProfile();
    dlg.close();
  };

  dlg.replaceChildren(
    h("div", { class: "d-head" }, h("h2", { id: "letter-title", text: LETTERS[letterId].title }), h("button", { class: "close-x", type: "button", "aria-label": "Close", text: "×", onclick: close })),
    h("div", { class: "d-body" },
      h("div", { class: "you" },
        h("p", { text: "Your details go on the letter. They stay on this device and are never uploaded." }),
        input("name", "Your full name", { ac: "name" }),
        input("address", "Your postal address", { multiline: true, ac: "street-address" }),
        input("phone", "Phone (optional)", { type: "tel", ac: "tel" }),
        input("email", "Email (optional)", { type: "email", ac: "email" }),
        h("div", { class: "field check" }, rememberBox, h("label", { for: "p-remember", text: "Remember my details on this device for the next letter" }))),
      getLang() !== "en" ? h("p", { class: "where", text: "Letters are in English because offices accept English letters. Everything else on this page is in your language." }) : "",
      blanksBox,
      warn,
      sheet,
      h("div", { class: "btn-row" },
        h("button", { class: "btn", type: "button", text: "Download PDF", onclick: () => {
          const L = draw();
          try {
            download(`${letterId.replace(/_/g, "-")}-${today()}.pdf`, letterToPDF(L));
            toast("Letter downloaded. Print it, sign it and keep a copy.");
          } catch {
            toast("The PDF tool didn't load. Use Copy text instead.");
          }
        } }),
        h("button", { class: "btn secondary", type: "button", text: "Copy text", onclick: async () => {
          const L = draw();
          try { await navigator.clipboard.writeText(letterToText(L)); toast("Letter copied"); } catch { toast("Your browser blocked copying. Download the PDF instead."); }
        } })),
      h("p", { class: "guide-link" }, h("a", { href: "#/guide", onclick: () => close(), text: "Next: how to send it and what to do if it's ignored" }))));
  draw();
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); }, { once: true });
  dlg.showModal();
}

// ---------- Cases ----------
function renderCases() {
  setTitle("My cases");
  mark("cases");
  const items = [];
  for (const c of store.listLocal()) {
    const p = RULES.processes[c.type];
    if (!p) continue;
    const values = { ...c.fields, ...(store.getPrivate(c.id) || {}) };
    try { items.push({ c, p, ev: evaluate(RULES, c.type, values, today()) }); } catch { /* incomplete record */ }
  }
  items.sort((a, b) => { const x = urgency(a.ev); const y = urgency(b.ev); return x[0] - y[0] || x[1] - y[1]; });
  const need = items.filter((i) => ["unsatisfactory", "overdue", "escalate", "window_closed"].includes(i.ev.state)).length;
  const waiting = items.filter((i) => i.ev.state === "on_time").length;
  const done = items.filter((i) => i.ev.state === "resolved").length;

  const page = h("div", { class: "page" }, h("h1", { class: "page-title", text: "My cases" }));
  if (!items.length) {
    page.append(h("p", { class: "empty" }, "No saved cases on this device yet. ", h("a", { href: "#/", text: "Check an application" }), " and save it to see it here."));
    main.append(page);
    return;
  }
  page.append(h("dl", { class: "tally" },
    h("div", { class: need ? "t-need" : "" }, h("dt", { text: "Need action" }), h("dd", { text: String(need) })),
    h("div", null, h("dt", { text: "Waiting" }), h("dd", { text: String(waiting) })),
    h("div", { class: done ? "t-done" : "" }, h("dt", { text: "Resolved" }), h("dd", { text: String(done) }))));
  page.append(h("p", { class: "where", text: "Most urgent first. Cases saved on this device only." }));
  page.append(h("ul", { class: "case-list" }, items.map(({ c, p, ev }) => h("li", { class: `tone-${ev.tone}` },
    h("a", { href: `#/case/${c.id}` },
      h("span", { class: "c-state", text: ev.headline }),
      h("span", { class: "c-name", text: `${p.name}${c.fields.authority ? `, ${c.fields.authority}` : ""}` }),
      timelineBar(ev, { compact: true }),
      h("span", { class: "c-meta", text: ev.sub || `Started ${formatDate(ev.startDate)}` }))))));
  main.append(page);
}

function renderPrivacy() {
  setTitle("Privacy");
  mark("privacy");
  const remote = store.remoteEnabled();
  main.append(h("div", { class: "page prose" },
    h("h1", { text: "What we keep, and where" }),
    h("p", { text: "Kab Tak? is built to need as little about you as possible. There's no account, no cookies and no tracking." }),
    h("h2", { text: "Stays on your device, always" }),
    h("ul", null,
      h("li", { text: "Your name, address, phone and email for letters." }),
      h("li", { text: "Application numbers, enrolment numbers and what you asked for in an RTI." }),
      h("li", { text: "The letters themselves. PDFs are made inside your browser." })),
    h("h2", { text: remote ? "Sent to our server when you save a case" : "Saved cases" }),
    remote
      ? h("ul", null,
        h("li", { text: "The type of case, its dates, the office name and the status you chose." }),
        h("li", { text: "A random case ID. Anyone with the private link can read these details, so share it only with people you trust." }),
        h("li", { text: "Cases are deleted automatically 400 days after they were last saved. You can delete one sooner from its page." }))
      : h("p", { text: "This copy of Kab Tak? isn't connected to a server, so saved cases stay in this browser." }),
    h("h2", { text: "Forget everything on this device" }),
    h("p", { text: "This removes your saved details and the list of cases from this browser." }),
    h("button", { class: "btn secondary", type: "button", text: "Clear this device", onclick: () => {
      for (const k of ["kt.profile", "kt.cases", "kt.private", "kt.tokens"]) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
      store.clearDraft();
      toast("Cleared from this device");
    } })));
}

// ---------- Impact ----------
const BIG_PICTURE = [
  { n: "3.85 lakh", text: "RTI appeals and complaints pending across 28 information commissions (30 June 2026).", src: "Satark Nagrik Sangathan, via ThePrint", url: "https://theprint.in/india/rti-at-21-3-85-lakh-cases-pending-procedural-hurdles-flagged-in-returned-appeals/3070554/" },
  { n: "253 days", text: "Average wait for a disability certificate (UDID card) in Madhya Pradesh.", src: "Rajya Sabha data, via Free Press Journal", url: "https://www.freepressjournal.in/bhopal/persons-with-disabilities-bound-to-wait-for-253-days-for-udid-cards-in-mp-over-12k-applications-exceed-6-months" },
  { n: "9 lakh+", text: "Students in Gujarat alone waiting for pre-matric and post-matric scholarship payments (August 2026).", src: "Careers360", url: "https://news.careers360.com/congress-flags-6-month-delay-in-central-scholarships-for-over-9-lakh-gujarat-students-writes-cm" },
];

async function renderImpact() {
  setTitle("Impact");
  mark("impact");
  const page = h("div", { class: "page" },
    h("h1", { class: "page-title", text: "Kab Tak? so far" }),
    h("p", { class: "lede-small", text: "Live, anonymous totals from every case saved with a private link. No names, offices or dates are shown." }));
  const live = h("div", { class: "impact-live" }, h("p", { class: "loading", text: "Counting cases…" }));
  page.append(live);
  page.append(h("h2", { class: "section-title", text: "Why this matters" }));
  page.append(h("ul", { class: "big-picture" }, BIG_PICTURE.map((b) => h("li", null,
    h("span", { class: "bp-n", text: b.n }),
    h("span", { class: "bp-text", text: b.text }),
    h("a", { class: "bp-src", href: b.url, target: "_blank", rel: "noopener noreferrer", text: `Source: ${b.src}` })))));
  main.append(page);

  const s = await store.getStats();
  if (!s) {
    live.replaceChildren(h("p", { class: "where", text: store.remoteEnabled() ? "Live totals couldn't load right now. Check your connection." : "Live totals appear once the Kab Tak? server is connected." }));
    return;
  }
  if (!s.total) {
    live.replaceChildren(h("p", { class: "empty" }, "No cases saved yet. ", h("a", { href: "#/", text: "Check an application" }), " and save it to be the first."));
    return;
  }
  const stat = (n, label, cls = "") => h("div", { class: cls }, h("dt", { text: label }), h("dd", { text: String(n) }));
  const max = Math.max(...Object.values(s.byType).map((t) => t.total), 1);
  live.replaceChildren(
    h("dl", { class: "tally four" },
      stat(s.total, "Cases tracked"),
      stat(s.pastDeadline, "Past their deadline", s.pastDeadline ? "t-need" : ""),
      stat(s.avgDaysPastDeadline, "Average days late"),
      stat(s.resolved, "Resolved", s.resolved ? "t-done" : "")),
    h("ul", { class: "by-type" }, Object.entries(s.byType).sort((a, b) => b[1].total - a[1].total).map(([type, t]) => {
      const bar = h("span", { class: "bt-bar" }, h("span", { class: "bt-all" }), h("span", { class: "bt-late" }));
      bar.children[0].style.width = `${(t.total / max) * 100}%`;
      bar.children[1].style.width = `${(t.pastDeadline / max) * 100}%`;
      return h("li", null,
        h("span", { class: "bt-name", text: (RULES.processes[type] || {}).name || type }),
        bar,
        h("span", { class: "bt-num", text: `${t.pastDeadline} of ${t.total} late` }));
    })),
    h("p", { class: "where", text: `Updated ${new Date(s.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}. Deadlines here ignore special cases (like the 48-hour RTI rule), so they're approximate.` }));
}

// ---------- Find the office near you ----------
// Kab Tak? keeps no office directory of its own; it builds Google Maps and web searches for the offices each case needs.
function officeFinder(p, values) {
  let place = {};
  try { place = JSON.parse(localStorage.getItem("kt.place") || "{}"); } catch { /* ignore */ }
  const pin = h("input", { id: "of-pin", type: "text", inputmode: "numeric", maxlength: 6, autocomplete: "postal-code", placeholder: "e.g. 560054", value: place.pin || "" });
  const state = h("select", { id: "of-state" },
    h("option", { value: "", text: "Choose your state" }),
    RULES.states.map((st) => h("option", { value: st, text: st, selected: place.state === st })));
  const err = h("p", { class: "error", hidden: true });
  const list = h("ul", { class: "office-list" });
  const show = () => {
    const pv = pin.value.trim();
    if (!/^[1-9][0-9]{5}$/.test(pv)) { err.textContent = "Enter your 6-digit PIN code."; err.hidden = false; pin.focus(); return; }
    if (!state.value) { err.textContent = "Choose your state."; err.hidden = false; state.focus(); return; }
    err.hidden = true;
    try { localStorage.setItem("kt.place", JSON.stringify({ pin: pv, state: state.value })); } catch { /* ignore */ }
    const fill = (q) => q.replace("{authority}", values.authority || "").replace("{pin}", pv).replace("{state}", state.value).replace(/\s+/g, " ").trim();
    list.replaceChildren(...p.offices.map((o) => {
      const q = fill(o.query);
      return h("li", null,
        h("span", { class: "of-label", text: o.label }),
        h("span", { class: "of-links" },
          h("a", { href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`, target: "_blank", rel: "noopener noreferrer", text: "Open in Maps" }),
          h("a", { href: `https://www.google.com/search?q=${encodeURIComponent(`${q} official website`)}`, target: "_blank", rel: "noopener noreferrer", text: "Find official website" })));
    }));
  };
  if (place.pin && place.state) setTimeout(show, 0);
  return h("section", { class: "offices", "aria-labelledby": "of-h" },
    h("h2", { id: "of-h", text: "Find the office near you" }),
    h("p", { class: "where", text: "Enter your PIN code and state, and we'll open Google Maps and web search for the offices this case needs. Kab Tak? doesn't keep its own list of offices, so check the address on the office's official website. Your PIN code stays on this device until you tap a link." }),
    h("div", { class: "of-form" },
      h("div", { class: "field" }, h("label", { for: "of-pin", text: "PIN code" }), pin),
      h("div", { class: "field" }, h("label", { for: "of-state", text: "State or UT" }), state),
      h("button", { class: "btn secondary", type: "button", text: "Show offices", onclick: show })),
    err,
    list);
}

// ---------- Guide: what to do with your letter ----------
let GUIDE;
async function renderGuide() {
  setTitle("What to do with your letter");
  mark("guide");
  if (!GUIDE) {
    try { GUIDE = await (await fetch("data/guide.json")).json(); } catch { renderNotFound("The guide didn't load. Check your connection."); return; }
  }
  let lang = getLang();
  if (!GUIDE.content[lang]) lang = "en";
  const body = h("div", { class: "guide-body" });
  const tabs = h("div", { class: "lang-tabs", role: "group", "aria-label": "Language" });
  const draw = () => {
    const c = GUIDE.content[lang];
    tabs.replaceChildren(...GUIDE.languages.map((l) => h("button", {
      type: "button", class: `lang-btn${l.code === lang ? " on" : ""}`, lang: l.code, "aria-pressed": l.code === lang ? "true" : "false", text: l.name,
      onclick: () => { lang = l.code; setLang(lang); applyChrome(); draw(); },
    })));
    body.setAttribute("lang", lang);
    body.replaceChildren(
      h("h1", { class: "page-title", text: c.title }),
      h("p", { class: "lede-small", text: c.intro }),
      c.note ? h("p", { class: "where", text: c.note }) : "",
      ...c.sections.map((sec) => h("section", { class: "guide-sec" }, h("h2", { text: sec.heading }), h("ul", null, sec.items.map((it) => h("li", { text: it }))))),
      h("div", { class: "helpline" },
        h("a", { class: "btn", href: "tel:15100", text: "Call 15100 (free legal aid)" }),
        h("a", { class: "btn secondary", href: "https://pgportal.gov.in/", target: "_blank", rel: "noopener noreferrer", text: "Open CPGRAMS" })));
  };
  draw();
  main.append(h("div", { class: "page prose guide" }, body));
}

function renderNotFound(msg) {
  setTitle("Not found");
  main.append(h("div", { class: "page" },
    h("h1", { text: "We couldn't find that page" }),
    h("p", { text: msg || "The link may be incomplete." }),
    h("a", { class: "btn", href: "#/", text: "Check an application" })));
}

// ---------- Start ----------
async function start() {
  try {
    const [r, l] = await Promise.all([fetch("data/rules.json"), fetch("data/letters.json")]);
    if (!r.ok || !l.ok) throw new Error();
    RULES = await r.json();
    LETTERS = await l.json();
  } catch {
    main.replaceChildren(h("div", { class: "page" }, h("h1", { text: "Kab Tak? didn't load" }), h("p", { text: "Check your connection and refresh the page." })));
    return;
  }
  window.addEventListener("hashchange", route);
  await loadUITranslations();
  applyChrome();
  route();
  startAutoTranslate();
  setupOffline();
}

// ---------- Offline + install ----------
let installEvent = null;
function setupOffline() {
  const bar = document.querySelector(".offline-bar");
  const sync = () => { bar.hidden = navigator.onLine !== false; };
  window.addEventListener("online", sync);
  window.addEventListener("offline", sync);
  sync();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* app still works without it */ });
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e;
    const slot = document.querySelector(".install-slot");
    if (slot) slot.hidden = false;
  });
}

function installBlock() {
  const btn = h("button", { class: "btn secondary", type: "button", text: "Install Kab Tak? on this phone" });
  btn.addEventListener("click", async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice;
    installEvent = null;
    btn.closest(".install-slot").hidden = true;
  });
  return h("section", { class: "install-slot", hidden: !installEvent },
    h("h2", { class: "section-title", text: "Use it like an app" }),
    h("p", { class: "where", text: "Install it to your home screen. Deadlines and letters work even with no internet." }),
    btn);
}
start();
