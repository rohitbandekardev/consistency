// Screens and dialogs. All data goes through the store; every change re-renders.

import { createStore } from "./store.js";
import { dayKey, sameDay, addDays, startOfToday as today, WEEKDAYS, MONDAY_FIRST, EVERY_DAY } from "./dates.js";

const store = createStore({ onChange: () => render() });
let view = "today";
let cur = today();

const HISTORY_WEEKS = 20;
const STRIP_DAYS = 14;

/* formatting */
const num = v => String(Number(v.toFixed(2)));
const unitOf = x => x.unit ? " " + x.unit : "";
const level = r => r <= 0 ? 0 : r < .5 ? 1 : r < 1 ? 2 : 3;
const daysText = x => {
  const d = x.days || EVERY_DAY;
  return d.length === 7 ? "Every day" : MONDAY_FIRST.filter(i => d.includes(i)).map(i => WEEKDAYS[i]).join(" ");
};

/* dom */
function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k];
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k.startsWith("aria-") && typeof v === "boolean") e.setAttribute(k, String(v));
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c);
  return e;
}
function checkIcon() {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.innerHTML = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
  return s;
}
const cell = (x, d, mark) => `c l${level(store.progress(x, d))}${mark ? " now" : ""}`;

/* navigation */
function go(to, day = cur) { view = to; cur = day; render(); }
const jump = (to, day) => { go(to, day); window.scrollTo(0, 0); };

function render() {
  const screens = { today: todayScreen, history: historyScreen, manage: habitsScreen };
  document.getElementById("app").replaceChildren(...screens[view]().flat());
  const tabs = [["today", "Today"], ["history", "History"], ["manage", "Habits"]];
  document.getElementById("tabs").replaceChildren(...tabs.map(([id, label]) =>
    el("button", { "aria-current": view === id ? "page" : null, onclick: () => jump(id, id === "today" ? today() : cur) }, label)));
}

function emptyState() {
  return el("div", { class: "empty" },
    el("p", {}, "Nothing to track yet. Add a habit and it shows up here every day."),
    el("button", { class: "btn pri", onclick: () => editHabit() }, "Add habit"));
}

/* today */
function todayScreen() {
  const isToday = sameDay(cur, today());
  const title = isToday ? "Today" : sameDay(cur, addDays(today(), -1)) ? "Yesterday"
    : cur.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const full = cur.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const habits = store.habits();
  const due = habits.filter(x => store.isScheduled(x, cur) || store.isDone(x, cur));
  const n = due.filter(x => store.isDone(x, cur)).length, total = due.length;
  const out = [
    el("header", { class: "head" },
      el("div", {}, el("h1", {}, title), el("p", { class: "sub" }, full)),
      el("div", { class: "nav" },
        el("button", { "aria-label": "Previous day", onclick: () => go("today", addDays(cur, -1)) }, "‹"),
        el("button", { "aria-label": "Next day", disabled: isToday, onclick: () => go("today", addDays(cur, 1)) }, "›")))
  ];
  if (!habits.length) return [...out, emptyState()];
  out.push(
    el("div", { class: "bar", role: "progressbar", "aria-valuenow": n, "aria-valuemax": total },
      el("i", { style: `width:${total ? n / total * 100 : 0}%` })),
    el("div", { class: "sum" }, el("b", {}, n), ` of ${total} done`),
    habits.map(habitRow));
  return out;
}

function recentStrip(x) {
  const t = today();
  return el("div", { class: "strip", "aria-hidden": "true" },
    Array.from({ length: STRIP_DAYS }, (_, i) => {
      const d = addDays(t, i - STRIP_DAYS + 1);
      return el("div", { class: cell(x, d, sameDay(d, cur)) });
    }));
}

function habitRow(x) {
  const v = store.value(x, cur), streak = store.stats(x).streak;
  const rest = !store.isScheduled(x, cur) && v === 0;
  const status = el("span", {}, rest ? "Rest day" : streak ? `${streak} day streak` : "no streak");
  const set = n => store.setValue(x, cur, n);

  let info, controls;
  if (x.type === "check") {
    info = [status];
    controls = [el("button", { class: "box", "aria-pressed": v >= 1, "aria-label": x.name, onclick: () => set(v >= 1 ? 0 : 1) }, checkIcon())];
  } else {
    const exact = el("button", { "aria-label": `Set ${x.name} exactly`, onclick: () => {
      const r = prompt(`${x.name}${unitOf(x)}`, num(v));
      if (r !== null && r.trim() !== "" && isFinite(r)) set(Number(r));
    } }, `${num(v)} / ${num(x.target)}${unitOf(x)}`);
    info = [exact, status];
    controls = [
      el("button", { class: "step", disabled: v <= 0, "aria-label": "Decrease", onclick: () => set(v - x.step) }, "−"),
      el("button", { class: "step add", "aria-label": "Increase", onclick: () => set(v + x.step) }, "+")];
  }
  return el("div", { class: "row" + (rest ? " rest" : "") },
    el("div", {}, el("div", { class: "name" }, x.name), el("div", { class: "meta" }, info), recentStrip(x)),
    el("div", { class: "ctl" }, controls));
}

/* history */
function historyScreen() {
  const out = [el("header", { class: "head" },
    el("div", {}, el("h1", {}, "History"), el("p", { class: "sub" }, `Last ${HISTORY_WEEKS} weeks. Tap a day to edit it.`)))];
  const habits = store.habits();
  if (!habits.length) return [...out, emptyState()];
  const t = today();
  const monday = addDays(t, -((t.getDay() + 6) % 7));
  const start = addDays(monday, -(HISTORY_WEEKS - 1) * 7);
  for (const x of habits) {
    const s = store.stats(x);
    const cells = Array.from({ length: HISTORY_WEEKS * 7 }, (_, i) => {
      const d = addDays(start, i);
      return d > t
        ? el("div", { class: "c fut" })
        : el("div", { class: cell(x, d, sameDay(d, t)), title: dayKey(d), onclick: () => jump("today", d) });
    });
    out.push(el("section", { class: "card" },
      el("h2", {}, x.name),
      el("div", { class: "stats" },
        el("span", {}, "streak ", el("b", {}, s.streak)),
        el("span", {}, "best ", el("b", {}, s.best)),
        el("span", {}, "30 days ", el("b", {}, s.rate30 + "%"))),
      el("div", { class: "grid", style: `grid-template-columns:repeat(${HISTORY_WEEKS},1fr)` }, cells)));
  }
  return out;
}

/* habits */
function habitsScreen() {
  const habits = store.habits();
  const kind = x => x.type === "check" ? "Yes or no" : `${num(x.target)}${unitOf(x)}, step ${num(x.step)}`;
  return [
    el("header", { class: "head" }, el("div", {}, el("h1", {}, "Habits")),
      el("button", { class: "btn pri", onclick: () => editHabit() }, "Add habit")),
    habits.length
      ? habits.map(x => el("div", { class: "row" },
          el("div", {}, el("div", { class: "name" }, x.name), el("div", { class: "meta" }, `${kind(x)} · ${daysText(x)}`)),
          el("button", { class: "btn", onclick: () => editHabit(x) }, "Edit")))
      : el("div", { class: "empty" }, el("p", {}, "No habits yet.")),
    el("div", { class: "sec" }, "Backup"),
    el("p", { class: "mut" }, "Data lives only on this phone. Copy a backup now and then."),
    el("button", { class: "btn", onclick: backupDialog }, "Export or import"),
  ];
}

/* dialogs */
const dlg = document.getElementById("dlg");
function openDialog(...kids) { dlg.replaceChildren(...kids); if (!dlg.open) dlg.showModal(); }
dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

// A row of mutually exclusive or toggle buttons that reflect `isOn` after each tap.
function pressButtons(items, isOn, tap) {
  const buttons = items.map(([key, label]) => el("button", { type: "button", "aria-pressed": isOn(key),
    onclick: () => { tap(key); buttons.forEach((b, i) => b.setAttribute("aria-pressed", isOn(items[i][0]))); } }, label));
  return buttons;
}

function editHabit(old) {
  const m = old
    ? { ...old, days: [...(old.days || EVERY_DAY)] }
    : { id: Math.random().toString(36).slice(2, 9), name: "", type: "check", target: 1, unit: "", step: 1, days: [...EVERY_DAY] };
  const name = el("input", { type: "text", required: true, maxlength: 40, value: m.name, autocomplete: "off", placeholder: "Read, Water, Gym" });
  const target = el("input", { type: "number", inputmode: "decimal", min: "0.01", step: "any", value: m.target, required: true });
  const unit = el("input", { type: "text", maxlength: 12, value: m.unit, placeholder: "ml, min, pages" });
  const step = el("input", { type: "number", inputmode: "decimal", min: "0.01", step: "any", value: m.step, required: true });
  const form = el("form", { method: "dialog", class: m.type === "count" ? "count" : "" });

  const types = pressButtons([["check", "Yes or no"], ["count", "Count or time"]], t => m.type === t,
    t => { m.type = t; form.classList.toggle("count", t === "count"); });
  // At least one day stays selected.
  const days = pressButtons(MONDAY_FIRST.map(i => [i, WEEKDAYS[i].slice(0, 2)]), i => m.days.includes(i), i => {
    if (!m.days.includes(i)) m.days.push(i);
    else if (m.days.length > 1) m.days = m.days.filter(z => z !== i);
  });

  form.append(
    el("h2", {}, old ? "Edit habit" : "New habit"),
    el("label", {}, "Name"), name,
    el("label", {}, "Type"), el("div", { class: "seg" }, types),
    el("label", {}, "Days"), el("div", { class: "days" }, days),
    el("div", { class: "cnt" }, el("div", { class: "fields" },
      el("div", {}, el("label", {}, "Daily goal"), target),
      el("div", {}, el("label", {}, "Unit"), unit),
      el("div", {}, el("label", {}, "Per tap"), step))),
    el("div", { class: "act" },
      old ? el("button", { type: "button", class: "btn bad", onclick: () => {
        if (!confirm(`Delete "${old.name}" and its history?`)) return;
        dlg.close(); store.deleteHabit(old.id);
      } }, "Delete") : null,
      el("button", { type: "button", class: "btn", onclick: () => dlg.close() }, "Cancel"),
      el("button", { type: "submit", class: "btn pri" }, "Save")));

  form.addEventListener("submit", e => {
    e.preventDefault();
    m.name = name.value.trim();
    if (!m.name) return;
    if (m.type === "count") Object.assign(m, { target: Number(target.value), step: Number(step.value), unit: unit.value.trim() });
    else Object.assign(m, { target: 1, step: 1, unit: "" });
    dlg.close(); store.saveHabit(m);
  });
  openDialog(form);
  if (!old) name.focus();
}

function backupDialog() {
  const ta = el("textarea", { spellcheck: "false", "aria-label": "Backup data" });
  ta.value = store.exportText();
  openDialog(el("h2", {}, "Backup"),
    el("p", { class: "mut" }, "Copy this text somewhere safe. To restore, paste a backup here and tap Replace data."),
    ta,
    el("div", { class: "act" },
      el("button", { class: "btn", onclick: () => dlg.close() }, "Close"),
      el("button", { class: "btn", onclick: e => {
        navigator.clipboard.writeText(ta.value).then(() => e.target.textContent = "Copied", () => ta.select());
      } }, "Copy"),
      el("button", { class: "btn bad", onclick: () => {
        try {
          if (store.importText(ta.value, () => confirm("Replace everything on this phone with this backup?"))) dlg.close();
        } catch { alert("That text is not a valid backup."); }
      } }, "Replace data")));
}

// Coming back to the app (e.g. the next morning) jumps to the current day.
document.addEventListener("visibilitychange", () => { if (!document.hidden) go(view, today()); });

render();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
