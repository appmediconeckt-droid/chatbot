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

export function specificDatesForWeekdays(dateMap = {}, weekdays = [], today = '') {
  return Object.entries(dateMap).filter(([date, info]) => date >= today && info?.ranges?.length && weekdays.includes(weekdayForDate(date)))
    .sort(([a], [b]) => a.localeCompare(b)).map(([date, info]) => ({ date, ranges: info.ranges, blocked: Boolean(info.blocked) }));
}
