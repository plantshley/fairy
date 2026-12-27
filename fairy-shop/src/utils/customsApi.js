// Talks to the Apps Script backend (apps-script/Code.gs). Shared by the customs
// form and the design contest.
import { CUSTOMS_ENDPOINT } from '../customsConfig';

const SEND_TIMEOUT_MS = 120000;
const STATUS_TIMEOUT_MS = 15000;

export class SubmitError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const request = async (options, timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(CUSTOMS_ENDPOINT, { ...options, signal: controller.signal });
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
};

// Resending with the same submissionId is safe: the script saves each ID once.
export const sendSubmission = async (payload) => {
  let result;
  try {
    // A string body with no headers goes out as text/plain. A JSON content type
    // would trigger a CORS preflight, which Apps Script can't answer.
    result = await request({
      method: 'POST',
      body: JSON.stringify({ ...payload, elapsedMs: Math.round(performance.now()) }),
    }, SEND_TIMEOUT_MS);
  } catch {
    throw new SubmitError('network', 'It didn’t send. Check your connection, then try again.');
  }
  if (!result?.ok) throw new SubmitError(result?.code ?? 'server', result?.message ?? 'Something went wrong while sending.');
  return result;
};

// The script takes a few seconds to answer, so the last answer is kept to show
// the contest right away on later visits.
const CONTEST_KEY = 'fairy-contest-open';

export const lastKnownContest = () => {
  try {
    const contest = JSON.parse(localStorage.getItem(CONTEST_KEY));
    return contest?.open && !(contest.closes && new Date(contest.closes) <= new Date()) ? contest : null;
  } catch {
    return null;
  }
};

const rememberContest = (contest) => {
  try {
    if (contest) localStorage.setItem(CONTEST_KEY, JSON.stringify(contest));
    else localStorage.removeItem(CONTEST_KEY);
  } catch {
    // It just won't show as quickly next time.
  }
};

// Null when the contest is closed or the check fails.
export const fetchOpenContest = async () => {
  try {
    const result = await request({ method: 'GET' }, STATUS_TIMEOUT_MS);
    const contest = result?.ok && result.contest?.open ? result.contest : null;
    rememberContest(contest);
    return contest;
  } catch {
    return null;
  }
};

export const createSubmissionId = () => {
  // randomUUID only exists on https and localhost.
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
};

export const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
