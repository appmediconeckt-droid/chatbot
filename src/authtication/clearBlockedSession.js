export function clearBlockedSession() {
  localStorage.clear();
  sessionStorage.clear();
  if (typeof window !== "undefined") window.location.replace("/login");
}
