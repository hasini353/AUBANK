import type { SupportedLanguage } from './types.js';

const DEVANAGARI_RE = /[\u0900-\u097F]/;

const HINGLISH_MARKERS = new Set([
  'kya', 'hai', 'hain', 'kaise', 'kholna', 'khulwana', 'khata', 'bachat',
  'kitna', 'kitni', 'chahiye', 'nahi', 'mera', 'meri', 'mere', 'byaj',
  'todna', 'dastavez', 'kagaz', 'batao', 'bataye', 'bataiye', 'karna',
  'kare', 'milega', 'lagta', 'lagti', 'ke', 'liye', 'mein', 'me', 'par',
  'se', 'aur', 'uska', 'uski', 'iska', 'iski', 'madad', 'atka', 'paisa',
  'rupay', 'shulk', 'samjhao', 'samjhaiye', 'kaunsa', 'kaunsi', 'khole',
  'kahan', 'dekhein',
]);

const TYPO_CORRECTIONS: Record<string, string> = {
  savngs: 'savings',
  saving: 'savings',
  acount: 'account',
  acnt: 'account',
  documnts: 'documents',
  documnt: 'documents',
  documetns: 'documents',
  balnce: 'balance',
  balanc: 'balance',
  minimun: 'minimum',
  chargse: 'charges',
  chrges: 'charges',
  withdrwl: 'withdrawal',
  withdrawl: 'withdrawal',
  prematurely: 'premature',
  intrest: 'interest',
  interst: 'interest',
  credt: 'credit',
  depost: 'deposit',
  eligiblity: 'eligibility',
  eligibilty: 'eligibility',
  zenithplus: 'zenith+',
};

const HINGLISH_GLOSS: Record<string, string> = {
  khata: 'savings account',
  kholna: 'open',
  khulwana: 'open',
  khole: 'open',
  bachat: 'savings',
  byaj: 'interest rate',
  dastavez: 'documents kyc',
  kagaz: 'documents kyc',
  shulk: 'charges fees',
  todna: 'premature withdrawal',
  paisa: 'balance money',
  madad: 'support help',
  atka: 'unable stuck',
  tulna: 'compare',
  kaunsa: 'which',
  samjhao: 'explain',
  samjhaiye: 'explain',
  karz: 'loan',
  udhar: 'loan',
  ghar: 'home',
  vyapar: 'business current account',
  dhandha: 'business current account',
  elderly: 'senior citizen',
  term: 'fixed deposit',
  yield: 'interest rate',
  खाता: 'savings account',
  खोलना: 'open',
  दस्तावेज: 'documents kyc',
  शुल्क: 'charges fees',
  ब्याज: 'interest rate',
  मदद: 'support help',
  तुलना: 'compare',
};

export function detectLanguage(text: string): SupportedLanguage {
  if (DEVANAGARI_RE.test(text)) {
    return 'HI';
  }
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  const hits = words.filter((w) => HINGLISH_MARKERS.has(w)).length;
  if (hits >= 2 || (hits === 1 && words.length <= 6)) {
    return 'Hinglish';
  }
  return 'EN';
}

export function normalizeForRetrieval(query: string): string {
  const rawTokens = query.match(/[a-zA-Z0-9+\u0900-\u097F]+/g) ?? [];
  const normalized: string[] = [];
  const extra: string[] = [];

  for (const tok of rawTokens) {
    const low = tok.toLowerCase();
    const fixed = TYPO_CORRECTIONS[low] ?? low;
    normalized.push(fixed);
    if (HINGLISH_GLOSS[fixed]) {
      extra.push(HINGLISH_GLOSS[fixed]);
    }
  }

  return [...normalized, ...extra].join(' ').trim() || query;
}
