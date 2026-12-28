import test from 'node:test';
import assert from 'node:assert/strict';
import { BETA_PROMPT_DELAY_MS, hasSeenBetaPrompt, isBetaPromptDue, markBetaPromptSeen } from '../src/utils/betaPrompt.js';

const createStorage = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};

test('prompt becomes due three minutes after the first check, per account', () => {
  const storage = createStorage();
  assert.equal(isBetaPromptDue('a', 1000, storage), false);
  assert.equal(isBetaPromptDue('a', 1000 + BETA_PROMPT_DELAY_MS - 1, storage), false);
  assert.equal(isBetaPromptDue('a', 1000 + BETA_PROMPT_DELAY_MS, storage), true);
  assert.equal(isBetaPromptDue('b', 1000 + BETA_PROMPT_DELAY_MS, storage), false);
});

test('seen state is remembered separately for each account', () => {
  const target = {};
  markBetaPromptSeen('a', target);
  assert.match(target.cookie, /Max-Age=31536000; Path=\//);
  const cookie = `other=x; ${target.cookie.split(';')[0]}`;
  assert.equal(hasSeenBetaPrompt('a', cookie), true);
  assert.equal(hasSeenBetaPrompt('ab', cookie), false);
  assert.equal(hasSeenBetaPrompt('a', ''), false);
});
