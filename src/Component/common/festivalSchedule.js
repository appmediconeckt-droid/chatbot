// The server clock determines the schedule; subtract the full request time so
// a slow response cannot keep an expired theme visible after its end.
export function festivalDelay(timestamp, serverTime, requestDuration = 0) {
  const target = Date.parse(timestamp), server = Date.parse(serverTime);
  if (!Number.isFinite(target) || !Number.isFinite(server)) return null;
  return Math.max(0, target - server - Math.max(0, requestDuration));
}
