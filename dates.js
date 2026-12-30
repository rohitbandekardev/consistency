// Calendar days as local-time Dates at midnight, keyed "YYYY-MM-DD".

const pad = n => String(n).padStart(2, "0");

export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => new Date(k + "T00:00");
export const sameDay = (a, b) => dayKey(a) === dayKey(b);
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
