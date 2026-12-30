// The tracker's data and rules. The UI never touches the stored shape directly.
//
// Stored shape (localStorage key "consistency.v1", also the backup format):
//   { habits: Habit[], log: { "YYYY-MM-DD": { [habitId]: number } } }
//   Habit = { id, name, type: "check" | "count", target, unit, step, days?: weekday[] }
// A missing `days` means every day. Days with no entries are not stored.

import { dayKey, fromKey, addDays, startOfToday, EVERY_DAY } from "./dates.js";

const KEY = "consistency.v1";
const MAX_STREAK_DAYS = 3650;

const isValid = d => d && Array.isArray(d.habits) && typeof d.log === "object" && d.log !== null;

export function createStore({ storage = localStorage, today = startOfToday, onChange = () => {} } = {}) {
  let state = read();

  function read() {
    try { const d = JSON.parse(storage.getItem(KEY)); return isValid(d) ? d : empty(); }
    catch { return empty(); }
  }
  function empty() { return { habits: [], log: {} }; }
  function commit() { storage.setItem(KEY, JSON.stringify(state)); onChange(); }

  const goal = h => h.type === "check" ? 1 : h.target;
  const value = (h, date) => state.log[dayKey(date)]?.[h.id] || 0;
  const progress = (h, date) => Math.min(1, value(h, date) / goal(h));
  const isDone = (h, date) => progress(h, date) >= 1;
  const isScheduled = (h, date) => (h.days || EVERY_DAY).includes(date.getDay());

  // A streak counts done days back from today. Unscheduled days are skipped,
  // and today does not break it until the day is over.
  function streak(h) {
    let d = today(), n = 0;
    for (let i = 0; i < MAX_STREAK_DAYS; i++, d = addDays(d, -1)) {
      if (isDone(h, d)) n++;
      else if (isScheduled(h, d) && i > 0) break;
    }
    return n;
  }

  function best(h) {
    const first = Object.keys(state.log).sort()[0];
    if (!first) return 0;
    let top = 0, run = 0;
    for (let d = fromKey(first), t = today(); d <= t; d = addDays(d, 1)) {
      if (isDone(h, d)) top = Math.max(top, ++run);
      else if (isScheduled(h, d)) run = 0;
    }
    return top;
  }

  // Share of the last 30 days that were done, out of days that were scheduled or done.
  function rate30(h) {
    let done = 0, counted = 0, t = today();
    for (let i = 0; i < 30; i++) {
      const d = addDays(t, -i), ok = isDone(h, d);
      if (ok || isScheduled(h, d)) counted++;
      if (ok) done++;
    }
    return counted ? Math.round(done / counted * 100) : 0;
  }

  return {
    habits: () => state.habits,
    value, progress, isDone, isScheduled,
    stats: h => ({ streak: streak(h), best: best(h), rate30: rate30(h) }),

    setValue(h, date, v) {
      const k = dayKey(date);
      const day = state.log[k] || (state.log[k] = {});
      v = Math.max(0, v);
      if (v === 0) delete day[h.id]; else day[h.id] = v;
      if (!Object.keys(day).length) delete state.log[k];
      commit();
    },

    // Adds the habit, or replaces the one with the same id.
    saveHabit(habit) {
      const i = state.habits.findIndex(x => x.id === habit.id);
      if (i < 0) state.habits.push(habit); else state.habits[i] = habit;
      commit();
    },

    deleteHabit(id) {
      state.habits = state.habits.filter(x => x.id !== id);
      for (const k in state.log) {
        delete state.log[k][id];
        if (!Object.keys(state.log[k]).length) delete state.log[k];
      }
      commit();
    },

    exportText: () => JSON.stringify(state),

    // Throws on text that is not a backup. `confirm` runs only for a valid
    // backup; returning false keeps the current data. Returns whether it replaced.
    importText(text, confirm = () => true) {
      const d = JSON.parse(text);
      if (!isValid(d)) throw new Error("not a backup");
      if (!confirm()) return false;
      state = d;
      commit();
      return true;
    },
  };
}
