import type { AssistantResponsePayload } from '../types/conversation';
import {
  GENERIC_FALLBACK_RESPONSE,
  RESPONSE_FIXTURES,
  type IntentMatchConfig,
} from './mockResponses.fixtures';

export interface ChatQueryRequest {
  query: string;
  conversationId: string;
  attachmentNames?: string[];
  signal?: AbortSignal;
}

export interface ChatResponseService {
  generateResponse(request: ChatQueryRequest): Promise<AssistantResponsePayload>;
}

const ARTIFICIAL_DELAY_MS = 650;

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'in',
  'at',
  'on',
  'for',
  'of',
  'to',
  'from',
  'with',
  'by',
  'is',
  'are',
  'was',
  'were',
  'do',
  'does',
  'did',
  'can',
  'could',
  'would',
  'should',
  'will',
  'i',
  'me',
  'my',
  'we',
  'you',
  'your',
  'how',
  'what',
  'which',
  'when',
  'where',
  'who',
  'please',
  'tell',
  'explain',
  'give',
  'need',
  'want',
  'required',
]);

const TOKEN_SYNONYMS: Record<string, string> = {
  creating: 'create',
  created: 'create',
  opening: 'open',
  opened: 'open',
  starting: 'start',
  applying: 'apply',
  applied: 'apply',
  joining: 'join',
  becoming: 'become',
  closing: 'close',
  closed: 'close',
  breaking: 'break',
  withdrawing: 'withdraw',
  withdrawn: 'withdraw',
  accounts: 'account',
  customers: 'customer',
  clients: 'customer',
  members: 'customer',
  docs: 'documents',
  document: 'documents',
  documentation: 'documents',
  paperwork: 'documents',
  requirements: 'requirement',
  rules: 'rule',
  limits: 'limit',
  caps: 'cap',
  charges: 'charge',
  fees: 'fee',
  transfers: 'transfer',
  transactions: 'transaction',
  payments: 'payment',
  deposits: 'deposit',
  loans: 'loan',
  cards: 'card',
  fds: 'fd',
  'zenith+': 'zenith+',
};

export function normalizeQueryText(raw: string): {
  cleaned: string;
  compact: string;
  tokens: Set<string>;
} {
  // Preserve '+' in 'zenith+' while stripping other punctuation
  const cleaned = raw
    .toLowerCase()
    .replace(/zenith\s*\+/g, 'zenith+')
    .replace(/[^a-z0-9+\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const rawWords = cleaned ? cleaned.split(' ') : [];
  const normalizedWords: string[] = [];
  const tokenSet = new Set<string>();

  for (const word of rawWords) {
    const mapped = TOKEN_SYNONYMS[word] ?? word;
    tokenSet.add(word);
    tokenSet.add(mapped);

    if (!STOP_WORDS.has(word)) {
      normalizedWords.push(mapped);
    }
  }

  return {
    cleaned,
    compact: normalizedWords.join(' '),
    tokens: tokenSet,
  };
}

function scoreIntent(
  query: { cleaned: string; compact: string; tokens: Set<string> },
  intent: IntentMatchConfig,
): number {
  let score = 0;

  for (const phrase of intent.phrases) {
    if (query.cleaned.includes(phrase) || query.compact.includes(phrase)) {
      score += 6;
    }
  }

  for (const group of intent.keywordGroups) {
    const matchesAllBuckets = group.every((bucket) =>
      bucket.some(
        (candidate) =>
          query.tokens.has(candidate) ||
          query.cleaned.includes(candidate) ||
          query.compact.includes(candidate),
      ),
    );
    if (matchesAllBuckets) {
      score += 5;
    }
  }

  for (const signal of intent.signals) {
    if (query.tokens.has(signal) || query.cleaned.includes(signal)) {
      score += 4;
    }
  }

  return score;
}

export function resolveIntentMatch(query: string): {
  fixtureId: string;
  response: AssistantResponsePayload;
} {
  const normalized = normalizeQueryText(query);

  let bestScore = 0;
  let bestFixtureId = 'fallback';
  let bestResponse: AssistantResponsePayload | null = null;

  for (const fixture of RESPONSE_FIXTURES) {
    const score = scoreIntent(normalized, fixture.intent);
    if (score > bestScore) {
      bestScore = score;
      bestFixtureId = fixture.id;
      bestResponse = fixture.response;
    }
  }

  if (bestScore >= 4 && bestResponse) {
    return {
      fixtureId: bestFixtureId,
      response: bestResponse,
    };
  }

  return {
    fixtureId: 'fallback',
    response: GENERIC_FALLBACK_RESPONSE,
  };
}

function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Request aborted', 'AbortError'));
      return;
    }

    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Request aborted', 'AbortError'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export const mockChatResponseService: ChatResponseService = {
  async generateResponse(
    request: ChatQueryRequest,
  ): Promise<AssistantResponsePayload> {
    await waitWithAbort(ARTIFICIAL_DELAY_MS, request.signal);

    const normalized = request.query.toLowerCase().trim();
    if (normalized === 'simulate error' || normalized.includes('[test-error]')) {
      throw new Error(
        'Unable to generate a demonstration response right now. Please try again.',
      );
    }

    const { response } = resolveIntentMatch(request.query);

    if (request.attachmentNames && request.attachmentNames.length > 0) {
      return {
        ...response,
        blocks: [
          ...response.blocks,
          {
            type: 'paragraph',
            text: `Attached file note: ${request.attachmentNames.join(', ')} — document inspection is not active in this frontend demonstration.`,
          },
        ],
      };
    }

    return response;
  },
};
