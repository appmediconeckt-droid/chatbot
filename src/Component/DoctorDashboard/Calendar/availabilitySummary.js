export function weekdayForDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const value = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(value.getTime()) || value.toISOString().slice(0, 10) !== date ? null : value.getUTCDay();
}

export function dateAvailability(date, dateMap = {}, weekdayMap = {}) {
  const info = dateMap[date] || {};
  const weekday = weekdayForDate(date);
  return { blocked: Boolean(info.blocked), weekly: weekday === null ? [] : weekdayMap[weekday] || [], specific: info.ranges || [] };
}

// Sunday to Saturday week that contains the date, without days before today.
export function weekDates(date, today = '') {
  const weekday = weekdayForDate(date);
  if (weekday === null) return [];
  const sunday = Date.parse(`${date}T00:00:00Z`) - weekday * 86400000;
  return Array.from({ length: 7 }, (_, index) => new Date(sunday + index * 86400000).toISOString().slice(0, 10)).filter(day => day >= today);
}

// Dates of the shown month from today on. Near the end of the current month the
// list continues, so it always covers at least the next 30 days.
export function previewDates(year, month, today) {
  const key = value => value.toISOString().slice(0, 10);
  const first = key(new Date(Date.UTC(year, month, 1))), last = key(new Date(Date.UTC(year, month + 1, 0)));
  const from = first > today ? first : today;
  if (last < today) return [];
  const minimum = key(new Date(Date.parse(`${today}T00:00:00Z`) + 29 * 86400000));
  const until = first <= today && minimum > last ? minimum : last;
  const dates = [];
  for (let time = Date.parse(`${from}T00:00:00Z`); key(new Date(time)) <= until; time += 86400000) dates.push(key(new Date(time)));
  return dates;
}

export function specificDatesForWeekdays(dateMap = {}, weekdays = [], today = '') {
  return Object.entries(dateMap).filter(([date, info]) => date >= today && info?.ranges?.length && weekdays.includes(weekdayForDate(date)))
    .sort(([a], [b]) => a.localeCompare(b)).map(([date, info]) => ({ date, ranges: info.ranges, blocked: Boolean(info.blocked) }));
}
