export const BETA_PROMPT_DELAY_MS = 3 * 60 * 1000;

const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
const seenKey = userId => `humaeli_beta_prompt_${encodeURIComponent(userId)}`;
const startKey = userId => `betaPromptStart:${userId}`;

// The server keeps the real once-per-account record. This cookie only saves
// asking it again; it survives sign-out, which clears localStorage.
export const hasSeenBetaPrompt = (userId, cookie = document.cookie) =>
  cookie.split('; ').includes(`${seenKey(userId)}=1`);

export const markBetaPromptSeen = (userId, target = document) => {
  target.cookie = `${seenKey(userId)}=1; Max-Age=${COOKIE_MAX_AGE_SECONDS}; Path=/; SameSite=Lax`;
};

// The start time survives page reloads, so refreshing does not restart the wait.
export const isBetaPromptDue = (userId, now = Date.now(), storage = sessionStorage) => {
  const start = Number(storage.getItem(startKey(userId)));
  if (!start) {
    storage.setItem(startKey(userId), String(now));
    return false;
  }
  return now - start >= BETA_PROMPT_DELAY_MS;
};
