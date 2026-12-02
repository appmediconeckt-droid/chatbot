export function matchesTransactionDate(createdAt, selectedDate) {
  if (!selectedDate) return true;
  if (!createdAt) return false;
  const date = new Date(createdAt);
  if (!Number.isFinite(date.getTime())) return false;
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  return key === selectedDate;
}
