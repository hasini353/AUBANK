import type { LocalServerConfig } from './config.js';
import {
  evaluateInputGuard,
  isAccountEscalationQuery,
  isPersonalizedAdviceQuery,
  SlidingWindowRateLimiter,
  validateOutputSafety,
} from './guardrails.js';
import { detectLanguage, normalizeForRetrieval } from './language.js';
import { HybridRetriever, queryStructuredFacts, type RetrievalHit } from './retriever.js';
import type { LocalKnowledgeAndSessionStore, SessionState } from './store.js';
import { estimateInteractionCostUsd, type MetricsCollector } from './telemetry.js';
import type {
  AssistantSectionBlock,
  ChatRequest,
  ChatResponse,
  QueryRoute,
  SourceCitation,
  StructuredFact,
  SupportedLanguage,
  VerificationSummary,
} from './types.js';

const FOLLOW_UP_PRONOUNS = /\b(it|its|that|this|those|them|same|iska|iski|iske|uska|uski|uske|isme)\b/i;
const STANDALONE_TOPIC_RE =
  /\b(savings|current|credit|debit|card|cards|zenith|lit|loan|loans|home|personal|fd|fixed|deposit|deposits|dicgc|privacy|disclosure|complaint|grievance|schedule|charges|fees|neft|rtgs|imps|amb|aqb|mitc|vkyc|kyc|khata|karz|vyapar)\b/i;
const GREETING_PAT =
  /^(?:hi+|hello+|hey+|hii+|namaste|namaskar|hola|good\s+(?:morning|afternoon|evening)|how\s+are\s+you|kya\s+haal|kaise\s+ho)[!.,\s]*$/i;
const CONVERSATIONAL_OPENER_PAT =
  /^(?:(?:i\s+)?(?:have|got)\s+(?:a\s+)?(?:query|question|doubt)|(?:can|could|may)\s+i\s+(?:ask|have)\s+(?:a\s+)?(?:question|query)|i\s+(?:want|need)\s+(?:to\s+ask|help|some\s+help|info|information)|(?:can|could)\s+you\s+help(?:\s+me)?|help\s+me|need\s+help|(?:ek|mera)\s+(?:query|sawaal|question)\s+hai|kuch\s+(?:poochhna|puchna)\s+hai|madad\s+chahiye)[!.,?\s]*$/i;
const COURTESY_PAT =
  /^(?:thanks?|thank\s+you|thx|dhanyawad|shukriya|ok(?:ay)?|got\s+it|bye+|goodbye)[!.,\s]*$/i;
const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|forecast|cricket|ipl|movie|recipe|bitcoin|stock\s+tip|crypto|horoscope)\b/i,
  /\b(instagram|facebook|whatsapp|youtube|netflix|spotify|tiktok|snapchat|gmail|quantum|physics|poem|poetry|essay|celebrity|politics|election)\b/i,
  /\b(hdfc|icici|sbi|axis\s+bank|kotak)\s+(rate|charges|account|card)\b/i,
];
const COMPARISON_PAT = /\b(compare|difference|versus|vs|between|tulna|suitable\s+for\s+me)\b/i;
const FACT_PAT =
  /\b(fee|fees|charge|charges|tariff|minimum|limit|limits|rate|penalty|documents|kyc|required|shulk|kitna)\b/i;
const LINK_REQUEST_PAT =
  /\b(links?|urls?|website|site|webpage|web\s*page|portal|official\s+source|apply\s+online|where\s+(?:can\s+i|to|do\s+i)\s+(?:find|check|see|apply|open|raise|contact)|kahan\s+(?:dekhein|milega|jaayein)|link\s+do)\b|लिंक|कहाँ|वेबसाइट|पोर्टल/i;

function shouldDisplayCitations(
  query: string,
  decision: ChatResponse['decision'],
  category: string,
  hasConflict: boolean,
): boolean {
  if (decision === 'escalate' || decision === 'clarify' || hasConflict) {
    return true;
  }
  if (LINK_REQUEST_PAT.test(query)) {
    return true;
  }
  if (
    decision === 'answer' &&
    (category === 'Service fees & charges' || category === 'Policies & disclosures')
  ) {
    return true;
  }
  return false;
}

const NUMERIC_TOKEN_RE = /(?:₹\s?\d[\d,]*(?:\.\d+)?|\b\d+(?:\.\d+)?%)/g;

function planQuery(normalized: string, rawQuery: string, session: SessionState): {
  route: QueryRoute;
  resolvedQuery: string;
  usedContext: boolean;
  isPersonalizedAdvice: boolean;
} {
  let resolved = normalized;
  let usedContext = false;

  const isShortAmbiguous =
    rawQuery.trim().split(/\s+/).length <= 4 && !STANDALONE_TOPIC_RE.test(normalized);

  if (session.lastTopicSummary && (FOLLOW_UP_PRONOUNS.test(rawQuery) || isShortAmbiguous)) {
    const tags = session.lastProductTags.join(' ').replaceAll('_', ' ');
    resolved = `${normalized} ${session.lastTopicSummary} ${tags}`.trim();
    usedContext = true;
  }

  if (OUT_OF_SCOPE_PATTERNS.some((p) => p.test(rawQuery))) {
    return { route: 'refuse', resolvedQuery: resolved, usedContext, isPersonalizedAdvice: false };
  }
  if (isAccountEscalationQuery(rawQuery)) {
    return { route: 'escalate', resolvedQuery: resolved, usedContext, isPersonalizedAdvice: false };
  }
  const personalized = isPersonalizedAdviceQuery(rawQuery);
  if (COMPARISON_PAT.test(resolved) || personalized) {
    return { route: 'hybrid', resolvedQuery: resolved, usedContext, isPersonalizedAdvice: personalized };
  }
  if (FACT_PAT.test(resolved)) {
    return { route: 'facts', resolvedQuery: resolved, usedContext, isPersonalizedAdvice: false };
  }
  return { route: 'rag', resolvedQuery: resolved, usedContext, isPersonalizedAdvice: false };
}

function formatFriendlyDate(isoDate: string): string {
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed)) return isoDate;
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const BANKING_GLOSSARY: Array<{
  pattern: RegExp;
  en: string;
  hi: string;
  hinglish: string;
}> = [
  {
    pattern: /\bAMB\b/,
    en: '**AMB (Average Monthly Balance):** Average balance across the month — it doesn’t have to stay the same every single day.',
    hi: '**AMB (औसत मासिक शेष):** पूरे महीने का औसत बैलेंस — हर दिन एक ही राशि रखना ज़रूरी नहीं।',
    hinglish: '**AMB (Average Monthly Balance):** Poore mahine ka average balance — har din same balance rakhna zaroori nahi.',
  },
  {
    pattern: /\bAQB\b/,
    en: '**AQB (Average Quarterly Balance):** Average daily balance calculated over 3 months.',
    hi: '**AQB (औसत तिमाही शेष):** 3 महीने की अवधि का औसत बैलेंस।',
    hinglish: '**AQB (Average Quarterly Balance):** 3 mahine ka average balance.',
  },
  {
    pattern: /\b(?:vKYC|Video\s+KYC)\b/i,
    en: '**Video KYC (vKYC):** A quick live video call from home to verify your ID — no branch visit needed.',
    hi: '**Video KYC (vKYC):** घर बैठे वीडियो कॉल से पहचान सत्यापन — शाखा जाने की ज़रूरत नहीं।',
    hinglish: '**Video KYC (vKYC):** Ghar baithe video call se verification — branch jaane ki zaroorat nahi.',
  },
  {
    pattern: /\b(?:OVD|Officially\s+Valid\s+Document)\b/i,
    en: '**OVD:** Any valid government ID like Aadhaar, Passport, Voter ID, or Driving Licence.',
    hi: '**OVD:** सरकारी पहचान पत्र जैसे आधार, पासपोर्ट, वोटर आईडी या ड्राइविंग लाइसेंस।',
    hinglish: '**OVD:** Sarkari ID jaise Aadhaar, Passport, Voter ID ya Driving Licence.',
  },
  {
    pattern: /\bMITC\b/,
    en: '**MITC:** A short summary sheet showing key fees, interest rates, and rules.',
    hi: '**MITC:** मुख्य शुल्क, ब्याज और शर्तों की संक्षिप्त सूची।',
    hinglish: '**MITC:** Main charges, interest rates aur rules ka short summary sheet.',
  },
  {
    pattern: /\bKFS\b/,
    en: '**KFS (Key Fact Statement):** A 1-page loan summary showing the exact rate, fees, and total cost before you sign.',
    hi: '**KFS (मुख्य तथ्य विवरण):** लोन से पहले ब्याज दर, शुल्क और कुल खर्च दिखाने वाला सरल सारांश।',
    hinglish: '**KFS:** Loan lene se pehle exact interest rate aur fees dikhane wala 1-page summary.',
  },
  {
    pattern: /\bDICGC\b/,
    en: '**DICGC:** RBI’s deposit insurance covering eligible bank deposits up to ₹5,00,000 per depositor.',
    hi: '**DICGC:** RBI की जमा बीमा योजना जो पात्र जमा पर ₹5,00,000 तक की सुरक्षा देती है।',
    hinglish: '**DICGC:** RBI ki deposit insurance scheme jo ₹5,00,000 tak safety deti hai.',
  },
  {
    pattern: /\bNEFT\b/,
    en: '**NEFT:** Online bank transfer with no minimum limit.',
    hi: '**NEFT:** बिना न्यूनतम सीमा के ऑनलाइन बैंक ट्रांसफर।',
    hinglish: '**NEFT:** Bina minimum limit ke online bank transfer.',
  },
  {
    pattern: /\bRTGS\b/,
    en: '**RTGS:** Instant high-value transfer for ₹2,00,000 and above.',
    hi: '**RTGS:** ₹2,00,000 या उससे अधिक का तुरंत ट्रांसफर।',
    hinglish: '**RTGS:** ₹2,00,000 ya usse zyada ka instant transfer.',
  },
  {
    pattern: /\bIMPS\b/,
    en: '**IMPS:** Instant 24×7 transfer for everyday payments.',
    hi: '**IMPS:** 24×7 तुरंत पैसे भेजने की सुविधा।',
    hinglish: '**IMPS:** 24x7 instant transfer suvidha.',
  },
];

function extractRelevantTerms(text: string, lang: SupportedLanguage): string[] {
  const items: string[] = [];
  for (const entry of BANKING_GLOSSARY) {
    if (entry.pattern.test(text)) {
      items.push(lang === 'HI' ? entry.hi : lang === 'Hinglish' ? entry.hinglish : entry.en);
      if (items.length >= 2) break;
    }
  }
  return items;
}

function simplifySentence(sentence: string): string {
  return sentence
    .replace(/\s*\([^)]{35,}\)/g, '') // remove overly long parentheticals for readability
    .replace(/\bKnow Your Customer\s*\(KYC\)/gi, 'KYC')
    .replace(/\bOfficially Valid Document\s*\(([^)]+)\)/gi, 'valid ID ($1)')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractReadableSummary(cleanText: string, lang: SupportedLanguage): {
  primaryText: string;
  extraSentences: string[];
} {
  const marker = 'Hindi / Hinglish summary:';
  const markerIdx = cleanText.indexOf(marker);
  const englishPart = (markerIdx >= 0 ? cleanText.slice(0, markerIdx) : cleanText).trim();
  const hindiPart = markerIdx >= 0 ? cleanText.slice(markerIdx + marker.length).trim() : '';

  const splitSentences = (src: string) =>
    src
      .split(/(?<=[.!?])\s+/)
      .map((s) => simplifySentence(s))
      .filter((s) => s.length > 12);

  const enSentences = splitSentences(englishPart);
  if ((lang === 'HI' || lang === 'Hinglish') && hindiPart) {
    const hiSentences = splitSentences(hindiPart);
    return {
      primaryText: hiSentences[0] ?? hindiPart,
      extraSentences: enSentences.slice(0, 1),
    };
  }

  return {
    primaryText: enSentences[0] ?? simplifySentence(englishPart),
    extraSentences: enSentences.slice(1, 3),
  };
}

function languageIntro(
  lang: SupportedLanguage,
  primarySummary: string,
  _effectiveDate: string,
  personalized: boolean,
): string {
  if (lang === 'HI') {
    const adviceNote = personalized
      ? ' (नोट: यह सामान्य जानकारी है, व्यक्तिगत सलाह नहीं।)'
      : '';
    return `${primarySummary}${adviceNote}`;
  }
  if (lang === 'Hinglish') {
    const adviceNote = personalized
      ? ' (Note: Yeh general jaankari hai, personal financial advice nahi.)'
      : '';
    return `${primarySummary}${adviceNote}`;
  }
  const advicePrefix = personalized
    ? 'Here is a general overview (not personalised financial advice): '
    : '';
  return `${advicePrefix}${primarySummary}`;
}

function defaultFollowUps(lang: SupportedLanguage, category: string): string[] {
  if (lang === 'HI') {
    return [
      'इसके लिए कौन से दस्तावेज़ (KYC) आवश्यक हैं?',
      'नवीनतम सेवा शुल्क (Schedule of Charges) कहाँ देखें?',
    ];
  }
  if (lang === 'Hinglish') {
    return [
      'Iske liye kaun-kaun se KYC documents chahiye?',
      'Latest service charges aur minimum balance rules kya hain?',
    ];
  }
  if (category.includes('Service')) {
    return [
      'What are the savings account minimum balance requirements?',
      'What documents are required to open an AU savings account?',
    ];
  }
  return [
    'Compare AU Zenith+ and AU LIT credit cards',
    'Where can I find the latest Schedule of Charges?',
  ];
}

function parseMarkdownToBlocks(markdown: string): AssistantSectionBlock[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: AssistantSectionBlock[] = [];
  let listItems: string[] = [];
  let listOrdered = false;
  let paraBuffer: string[] = [];

  const flushParagraph = () => {
    if (paraBuffer.length > 0) {
      blocks.push({ type: 'paragraph', text: paraBuffer.join(' ').trim() });
      paraBuffer = [];
    }
  };

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', ordered: listOrdered, items: listItems });
      listItems = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', text: headingMatch[1].replace(/\*\*/g, '').trim() });
      continue;
    }
    const ulMatch = line.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      if (listItems.length > 0 && listOrdered) flushList();
      listOrdered = false;
      listItems.push(ulMatch[1].trim());
      continue;
    }
    const olMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      if (listItems.length > 0 && !listOrdered) flushList();
      listOrdered = true;
      listItems.push(olMatch[1].trim());
      continue;
    }
    flushList();
    paraBuffer.push(line);
  }
  flushParagraph();
  flushList();

  return blocks.length > 0 ? blocks : [{ type: 'paragraph', text: markdown.trim() }];
}

export class LocalCompassOrchestrator {
  private readonly retriever = new HybridRetriever();
  private readonly rateLimiter: SlidingWindowRateLimiter;
  private readonly cache = new Map<string, ChatResponse>();

  constructor(
    private readonly config: LocalServerConfig,
    private readonly store: LocalKnowledgeAndSessionStore,
    private readonly metrics: MetricsCollector,
  ) {
    this.rateLimiter = new SlidingWindowRateLimiter(config.rateLimitPerMinute);
    this.refreshIndex();
  }

  refreshIndex(): void {
    this.retriever.indexDocuments(this.store.listDocuments(false));
    this.cache.clear();
  }

  private async tryGenerateWithOllama(
    query: string,
    language: SupportedLanguage,
    hits: RetrievalHit[],
    facts: StructuredFact[],
    session: SessionState,
  ): Promise<string | null> {
    if (this.config.llmProvider !== 'ollama') return null;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      const evidence = hits
        .slice(0, 3)
        .map(
          (h, i) =>
            `[DOC ${i + 1}] ${h.document.title} (${h.document.canonical_url}, effective ${h.document.effective_date}): ${h.document.clean_text.slice(0, 1000)}`,
        )
        .join('\n');
      const factLines = facts
        .slice(0, 4)
        .map((f) => `- ${f.product_name} | ${f.metric_name}: ${f.metric_value} (${f.effective_date})`)
        .join('\n');
      const historyLines = session.turns
        .slice(-3)
        .map((t, idx) => `Turn ${idx + 1}: ${t.query} (Topic: ${t.category})`)
        .join('\n');

      const resp = await fetch(`${this.config.ollamaBaseUrl.replace(/\/$/, '')}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model: this.config.ollamaModel,
          stream: false,
          options: { num_predict: this.config.maxOutputTokens, temperature: 0.1 },
          messages: [
            {
              role: 'system',
              content: `You are AU Compass, a helpful conversational assistant for AU Small Finance Bank. Answer ONLY from the provided evidence and facts in ${language}. Write in a clear, friendly, ChatGPT-like style: start with a direct 1-2 sentence answer, use short bullet points, explain any banking terms (like AMB, AQB, MITC, vKYC) in simple words, and state the latest effective/updated date from the evidence. Never invent fees, rates, or perform transactions.`,
            },
            {
              role: 'user',
              content: `${historyLines ? `Recent Conversation:\n${historyLines}\n\n` : ''}Question: ${query}\n\nEvidence:\n${evidence}\n\nFacts:\n${factLines || 'None'}`,
            },
          ],
        }),
      });
      clearTimeout(timeout);
      if (!resp.ok) return null;
      const data = (await resp.json()) as { message?: { content?: string } };
      return data.message?.content?.trim() || null;
    } catch {
      return null;
    }
  }

  private buildCitations(hits: RetrievalHit[]): SourceCitation[] {
    const seen = new Set<string>();
    const out: SourceCitation[] = [];
    for (const h of hits) {
      if (seen.has(h.document.canonical_url)) continue;
      seen.add(h.document.canonical_url);
      out.push({
        doc_id: h.document.doc_id,
        title: h.document.title,
        url: h.document.canonical_url,
        category: h.document.category,
        effective_date: h.document.effective_date,
        version: h.document.version,
        status: h.document.status,
        snippet: h.matchedSnippet,
        relevance_score: h.score,
      });
    }
    return out;
  }

  private verifyGrounding(
    plainText: string,
    hits: RetrievalHit[],
    facts: StructuredFact[],
    guardFlags: string[],
  ): VerificationSummary {
    if (hits.length === 0) {
      return {
        grounded: false,
        evidence_score: 0,
        claims_checked: 0,
        claims_supported: 0,
        has_conflict_warning: false,
        conflict_details: null,
        guardrail_flags: guardFlags,
      };
    }
    const corpus = [
      ...hits.map((h) => h.document.clean_text),
      ...facts.map((f) => `${f.metric_name} ${f.metric_value}`),
    ]
      .join(' ')
      .toLowerCase()
      .replaceAll(' ', '');

    const nums = plainText.match(NUMERIC_TOKEN_RE) ?? [];
    const supportedNums = nums.filter((n) =>
      corpus.includes(n.toLowerCase().replaceAll(' ', '')),
    ).length;

    const hitUrls = new Set(hits.map((h) => h.document.canonical_url));
    const matchedConflicts = this.store
      .listConflicts()
      .filter(
        (c) =>
          c.resolution_status === 'UNRESOLVED' &&
          c.source_urls.some((u) => hitUrls.has(u)),
      );

    return {
      grounded: hits[0].score > 0 && supportedNums === nums.length,
      evidence_score: hits[0].score,
      claims_checked: Math.max(1, nums.length + Math.min(hits.length, 2)),
      claims_supported: supportedNums + Math.min(hits.length, 2),
      has_conflict_warning: matchedConflicts.length > 0,
      conflict_details:
        matchedConflicts.length > 0
          ? matchedConflicts.map((c) => `${c.metric_name} (${c.values.join(' vs ')})`).join('; ')
          : null,
      guardrail_flags: guardFlags,
    };
  }

  async handleChat(req: ChatRequest, clientId = 'anonymous'): Promise<ChatResponse> {
    const startMs = performance.now();
    if (!this.rateLimiter.allow(clientId)) {
      throw new Error('RATE_LIMIT_EXCEEDED');
    }

    const conversationId = req.conversation_id?.trim() || 'default';
    const detectedLang = detectLanguage(req.query);
    const responseLang: SupportedLanguage =
      !req.preferred_language || req.preferred_language === 'AUTO'
        ? detectedLang
        : req.preferred_language;

    const guard = evaluateInputGuard(req.query);
    if (!guard.allowed) {
      const latencyMs = Number((performance.now() - startMs).toFixed(2));
      const costUsd = estimateInteractionCostUsd(this.config.llmProvider, 0, 0, false);
      this.metrics.record({
        latencyMs,
        language: responseLang,
        decision: 'refuse',
        costUsd,
        inputTokens: 0,
        outputTokens: 0,
        guardrailTriggered: true,
      });
      return {
        api_version: this.config.apiVersion,
        conversation_id: conversationId,
        decision: 'refuse',
        route: 'refuse',
        detected_language: detectedLang,
        response_language: responseLang,
        category: 'Security & Banking Safety',
        verification_label: 'Safety Guardrail Triggered',
        verification_note: 'Protected by AU Compass layered input guardrails.',
        blocks: [
          { type: 'paragraph', text: guard.reason ?? 'Request blocked by safety guardrails.' },
          {
            type: 'cards',
            items: [
              {
                id: 'safety-channel-card',
                title: 'Official AU Bank Secure Channels',
                category: 'Security',
                summary:
                  'Use authenticated channels for account-specific tasks or sensitive details.',
                highlights: [
                  { label: 'App / Web', value: 'AU 0101 App / NetBanking' },
                  { label: 'Support', value: 'https://www.au.bank.in/contact-us' },
                ],
              },
            ],
          },
        ],
        citations: [],
        show_citations: false,
        follow_up_questions: defaultFollowUps(responseLang, ''),
        verification: {
          grounded: true,
          evidence_score: 1,
          claims_checked: 1,
          claims_supported: 1,
          has_conflict_warning: false,
          conflict_details: null,
          guardrail_flags: guard.flags,
        },
        latency_ms: latencyMs,
        estimated_cost_usd: costUsd,
        cache_hit: false,
      };
    }

    const trimmedRaw = guard.redactedQuery.trim();
    if (
      GREETING_PAT.test(trimmedRaw) ||
      CONVERSATIONAL_OPENER_PAT.test(trimmedRaw) ||
      COURTESY_PAT.test(trimmedRaw)
    ) {
      const isThanks = COURTESY_PAT.test(trimmedRaw);
      const isOpener = CONVERSATIONAL_OPENER_PAT.test(trimmedRaw);
      const latencyMs = Number((performance.now() - startMs).toFixed(2));
      const costUsd = estimateInteractionCostUsd(this.config.llmProvider, 0, 0, false);
      this.metrics.record({
        latencyMs,
        language: responseLang,
        decision: 'answer',
        costUsd,
        inputTokens: 0,
        outputTokens: 0,
      });

      const greetingText = isThanks
        ? responseLang === 'HI'
          ? 'आपका स्वागत है! जब भी AU Bank खातों, कार्ड, FD या शुल्क के बारे में पूछना हो, ज़रूर बताएं।'
          : responseLang === 'Hinglish'
            ? 'You’re welcome! Jab bhi AU Bank accounts, cards, FD ya charges ke baare me poochhna ho, zaroor batayein.'
            : "You're welcome! Let me know anytime if you need help with AU Bank."
        : isOpener
          ? responseLang === 'HI'
            ? 'ज़रूर, पूछिए! आप AU Bank के खातों, कार्ड, FD, लोन, KYC दस्तावेज़ या सेवा शुल्क के बारे में क्या जानना चाहते हैं?'
            : responseLang === 'Hinglish'
              ? 'Zaroor, poochhein! Aap AU Bank ke accounts, cards, FD, loans, KYC documents ya charges ke baare me kya jaanna chahte hain?'
              : 'Sure, go ahead! What would you like to know about AU Bank? You can ask about accounts, cards, fixed deposits, loans, KYC documents, or charges.'
          : responseLang === 'HI'
            ? 'नमस्ते! आज मैं आपकी क्या मदद कर सकता हूँ?'
            : responseLang === 'Hinglish'
              ? 'Hi! Main aapki kya madad kar sakta hoon?'
              : 'Hi! How may I help you today?';

      return {
        api_version: this.config.apiVersion,
        conversation_id: conversationId,
        decision: 'answer',
        route: 'rag',
        detected_language: detectedLang,
        response_language: responseLang,
        category: 'Welcome & Assistance',
        verification_label: 'AU Compass',
        verification_note: '',
        blocks: [{ type: 'paragraph', text: greetingText }],
        citations: [],
        show_citations: false,
        follow_up_questions: [],
        verification: {
          grounded: true,
          evidence_score: 1,
          claims_checked: 1,
          claims_supported: 1,
          has_conflict_warning: false,
          conflict_details: null,
          guardrail_flags: [],
        },
        latency_ms: latencyMs,
        estimated_cost_usd: costUsd,
        cache_hit: false,
      };
    }

    const session = this.store.getSession(conversationId);
    const normalized = normalizeForRetrieval(guard.redactedQuery);
    const plan = planQuery(normalized, guard.redactedQuery, session);

    if (plan.route === 'escalate') {
      const latencyMs = Number((performance.now() - startMs).toFixed(2));
      const costUsd = estimateInteractionCostUsd(this.config.llmProvider, 0, 0, false);
      this.metrics.record({
        latencyMs,
        language: responseLang,
        decision: 'escalate',
        costUsd,
        inputTokens: 0,
        outputTokens: 0,
      });
      const text =
        responseLang === 'HI'
          ? 'यह अनुरोध आपके व्यक्तिगत खाते या किसी रुकी हुई प्रक्रिया से संबंधित है। कृपया सुरक्षित AU 0101 App, NetBanking, या आधिकारिक कस्टमर केयर (1800 1200 1200) से संपर्क करें।'
          : responseLang === 'Hinglish'
            ? 'Yeh request aapke account-specific status ya process se judi hai. Kripya secure AU 0101 App, NetBanking, ya official Customer Care (1800 1200 1200) par jaayein.'
            : 'This request requires account-level verification or human assistance, which cannot be performed safely in public conversational search. Please continue through an authenticated AU Bank channel or official Customer Care.';

      return {
        api_version: this.config.apiVersion,
        conversation_id: conversationId,
        decision: 'escalate',
        route: 'escalate',
        detected_language: detectedLang,
        response_language: responseLang,
        category: 'Support & Secure Channel Escalation',
        verification_label: 'Directed to Official Secure Banking Channel',
        verification_note:
          'Public assistant does not access customer accounts or execute transactions.',
        blocks: [
          { type: 'paragraph', text },
          {
            type: 'list',
            title: 'Official AU Bank Support Channels',
            items: [
              'AU 0101 App / NetBanking: https://www.au.bank.in',
              'Toll-Free Customer Care: 1800 1200 1200 / 1800 26 66677',
              'Customer Care Email: customercare@aubank.in',
              'Contact & Support Portal: https://www.au.bank.in/contact-us',
              'Raise a Complaint: https://www.au.bank.in/raise-a-complaint',
            ],
          },
        ],
        citations: [
          {
            doc_id: 'au-contact-support-v1',
            title: 'AU Bank — Customer Care, Support & Grievance Escalation',
            url: 'https://www.au.bank.in/contact-us',
            category: 'FAQs & support',
            effective_date: '2026-01-01',
            version: 1,
            status: 'CURRENT',
            snippet: '24/7 toll-free helpline and authenticated AU Bank support channels.',
            relevance_score: 1,
          },
          {
            doc_id: 'au-raise-complaint-v1',
            title: 'AU Bank — Raise a Complaint & Grievance Redressal Portal',
            url: 'https://www.au.bank.in/raise-a-complaint',
            category: 'FAQs & support',
            effective_date: '2026-01-01',
            version: 1,
            status: 'CURRENT',
            snippet: 'Official escalation portal and Nodal Officer grievance mechanism.',
            relevance_score: 0.95,
          },
        ],
        show_citations: true,
        follow_up_questions: defaultFollowUps(responseLang, ''),
        verification: {
          grounded: true,
          evidence_score: 1,
          claims_checked: 1,
          claims_supported: 1,
          has_conflict_warning: false,
          conflict_details: null,
          guardrail_flags: [],
        },
        latency_ms: latencyMs,
        estimated_cost_usd: costUsd,
        cache_hit: false,
      };
    }

    if (plan.route === 'refuse') {
      const latencyMs = Number((performance.now() - startMs).toFixed(2));
      const costUsd = estimateInteractionCostUsd(this.config.llmProvider, 0, 0, false);
      this.metrics.record({
        latencyMs,
        language: responseLang,
        decision: 'refuse',
        costUsd,
        inputTokens: 0,
        outputTokens: 0,
      });
      return {
        api_version: this.config.apiVersion,
        conversation_id: conversationId,
        decision: 'refuse',
        route: 'refuse',
        detected_language: detectedLang,
        response_language: responseLang,
        category: 'Out of Scope',
        verification_label: 'Out-of-Scope Query Refused Safely',
        verification_note:
          'AU Compass answers only from approved AU Small Finance Bank public pages.',
        blocks: [
          {
            type: 'paragraph',
            text: 'I can only answer questions grounded in official AU Small Finance Bank public website pages (accounts, cards, deposits, fees, KYC, and support). I cannot answer unrelated external topics or competitor bank queries.',
          },
        ],
        citations: [],
        show_citations: false,
        follow_up_questions: defaultFollowUps(responseLang, ''),
        verification: {
          grounded: true,
          evidence_score: 1,
          claims_checked: 1,
          claims_supported: 1,
          has_conflict_warning: false,
          conflict_details: null,
          guardrail_flags: [],
        },
        latency_ms: latencyMs,
        estimated_cost_usd: costUsd,
        cache_hit: false,
      };
    }

    const wantsLinkFlag = LINK_REQUEST_PAT.test(guard.redactedQuery);
    const cacheKey = `${plan.resolvedQuery.toLowerCase()}::${responseLang}::${req.requested_date ?? 'current'}::${wantsLinkFlag}`;
    if (!plan.usedContext && this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey)!;
      const latencyMs = Number((performance.now() - startMs).toFixed(2));
      const costUsd = estimateInteractionCostUsd(this.config.llmProvider, 0, 0, false);
      this.metrics.record({
        latencyMs,
        language: responseLang,
        decision: cached.decision,
        costUsd,
        inputTokens: 0,
        outputTokens: 0,
        cacheHit: true,
      });
      return {
        ...cached,
        conversation_id: conversationId,
        latency_ms: latencyMs,
        estimated_cost_usd: costUsd,
        cache_hit: true,
      };
    }

    let hits: RetrievalHit[];
    if (req.requested_date) {
      const scopedDocs = this.store.listDocuments(false, req.requested_date);
      const scopedRetriever = new HybridRetriever();
      scopedRetriever.indexDocuments(scopedDocs);
      hits = scopedRetriever.search(plan.resolvedQuery, this.config.maxContextPassages);
    } else {
      hits = this.retriever.search(plan.resolvedQuery, this.config.maxContextPassages);
    }

    const facts = queryStructuredFacts(
      this.store.listFacts(),
      plan.resolvedQuery,
      req.requested_date,
    );

    if (hits.length === 0 || hits[0].score < this.config.minEvidenceScore) {
      const latencyMs = Number((performance.now() - startMs).toFixed(2));
      const costUsd = estimateInteractionCostUsd(this.config.llmProvider, 0, 0, true);
      this.metrics.record({
        latencyMs,
        language: responseLang,
        decision: 'clarify',
        costUsd,
        inputTokens: 0,
        outputTokens: 0,
      });
      return {
        api_version: this.config.apiVersion,
        conversation_id: conversationId,
        decision: 'clarify',
        route: 'clarify',
        detected_language: detectedLang,
        response_language: responseLang,
        category: 'Information Unavailable',
        verification_label: 'No Reliable Approved Source Found',
        verification_note:
          'AU Compass never guesses or invents product details when evidence is missing.',
        blocks: [
          {
            type: 'paragraph',
            text: "I could not find a reliable answer to that question in the currently indexed approved AU Bank pages. To avoid guessing rates, fees, or policy details, please verify directly on AU Bank's official website or contact Customer Care.",
          },
        ],
        citations: [
          {
            doc_id: 'au-contact-support-v1',
            title: 'AU Bank — Contact Us & Customer Support',
            url: 'https://www.au.bank.in/contact-us',
            category: 'FAQs & support',
            effective_date: '2026-01-01',
            version: 1,
            status: 'CURRENT',
            snippet: 'Official AU Bank support portal for unindexed or account-specific questions.',
            relevance_score: 0.5,
          },
        ],
        show_citations: true,
        follow_up_questions: defaultFollowUps(responseLang, ''),
        verification: {
          grounded: true,
          evidence_score: 0,
          claims_checked: 1,
          claims_supported: 1,
          has_conflict_warning: false,
          conflict_details: null,
          guardrail_flags: [],
        },
        latency_ms: latencyMs,
        estimated_cost_usd: costUsd,
        cache_hit: false,
      };
    }

    const topDoc = hits[0].document;
    const preCheck = this.verifyGrounding('', hits, facts, []);
    const ollamaText = await this.tryGenerateWithOllama(
      guard.redactedQuery,
      responseLang,
      hits,
      facts,
      session,
    );
    const activeProvider = ollamaText ? 'ollama' : this.config.llmProvider;

    const readable = extractReadableSummary(topDoc.clean_text, responseLang);
    const blocks: AssistantSectionBlock[] = ollamaText
      ? parseMarkdownToBlocks(ollamaText)
      : [
          {
            type: 'paragraph',
            text: languageIntro(
              responseLang,
              readable.primaryText,
              topDoc.effective_date,
              plan.isPersonalizedAdvice,
            ),
          },
        ];

    const keyPoints: string[] = [];
    if (!ollamaText) {
      for (const s of readable.extraSentences.slice(0, 2)) {
        if (!keyPoints.includes(s)) keyPoints.push(s);
      }
      if (plan.route === 'hybrid' && hits.length > 1) {
        for (const extraHit of hits.slice(1, 3)) {
          const extra = extractReadableSummary(extraHit.document.clean_text, responseLang);
          if (extra.primaryText && !keyPoints.includes(extra.primaryText)) {
            keyPoints.push(
              `**${extraHit.document.title.replace(/^AU (?:Small Finance )?Bank\s*[—-]\s*/i, '')}:** ${extra.primaryText}`,
            );
          }
        }
      }
    }

    if (!ollamaText && keyPoints.length > 0) {
      blocks.push({ type: 'list', ordered: false, items: keyPoints.slice(0, 3) });
    }

    const wantsComparisonTable =
      plan.route === 'hybrid' ||
      /\b(compare|difference|vs|versus|variants?|options?|tiers?|slabs?|limits?)\b/i.test(
        guard.redactedQuery,
      );

    if (wantsComparisonTable && topDoc.tables.length > 0) {
      const tbl = topDoc.tables[0];
      if (tbl.headers.length > 0 && tbl.rows.length > 0) {
        blocks.push({
          type: 'table',
          caption: tbl.caption ?? topDoc.title,
          headers: tbl.headers,
          rows: tbl.rows,
        });
      }
    } else if (wantsComparisonTable && plan.route === 'hybrid' && hits.length >= 2) {
      blocks.push({
        type: 'table',
        caption: 'Side-by-Side Comparison',
        headers: ['Topic / Product', 'Updated Date', 'Quick Summary'],
        rows: hits.slice(0, 3).map((h) => [
          h.document.title.replace(/^AU (?:Small Finance )?Bank\s*[—-]\s*/i, ''),
          formatFriendlyDate(h.document.effective_date),
          extractReadableSummary(h.document.clean_text, responseLang).primaryText,
        ]),
      });
    }

    const combinedTextForGlossary = [
      readable.primaryText,
      ...keyPoints,
    ].join(' ');
    const glossaryItems = !ollamaText
      ? extractRelevantTerms(combinedTextForGlossary, responseLang)
      : [];
    if (glossaryItems.length > 0) {
      blocks.push({
        type: 'list',
        title:
          responseLang === 'HI'
            ? 'आसान शब्दों में'
            : responseLang === 'Hinglish'
              ? 'Simple Words Me'
              : 'Quick Term Guide',
        ordered: false,
        items: glossaryItems,
      });
    }

    if (req.attachment_names && req.attachment_names.length > 0) {
      blocks.push({
        type: 'paragraph',
        text: `Attachment note: ${req.attachment_names.join(', ')} — AU Compass answers only from official public AU Bank pages and does not process private files in public chat.`,
      });
    }

    if (preCheck.has_conflict_warning) {
      blocks.push({
        type: 'paragraph',
        text: 'Heads up: Two AU Bank pages show different wording for a related charge. Conflicting numbers are never blended — please double-check the official Service Fees page before transacting.',
      });
    }

    const plainText = ollamaText
      ? ollamaText
      : [readable.primaryText, ...keyPoints, ...glossaryItems, ...facts.slice(0, 2).map((f) => f.metric_value)].join(' ');
    const safeOut = validateOutputSafety(plainText);
    const verification = this.verifyGrounding(plainText, hits, facts, safeOut.flags);
    const citations = this.buildCitations(hits.slice(0, 3));

    session.lastCategory = topDoc.category;
    session.lastProductTags = [...topDoc.product_tags];
    session.lastTopicSummary = topDoc.title;
    session.turns.push({
      role: 'user',
      query: guard.redactedQuery,
      category: topDoc.category,
      productTags: [...topDoc.product_tags],
    });
    this.store.saveSession(session);

    const inputTokens = Math.max(1, req.query.split(/\s+/).length * 2 + plainText.split(/\s+/).length);
    const outputTokens = Math.max(1, plainText.split(/\s+/).length);
    const latencyMs = Number((performance.now() - startMs).toFixed(2));
    const costUsd = estimateInteractionCostUsd(
      activeProvider,
      inputTokens,
      outputTokens,
      true,
    );

    const response: ChatResponse = {
      api_version: this.config.apiVersion,
      conversation_id: conversationId,
      decision: 'answer',
      route: plan.route,
      detected_language: detectedLang,
      response_language: responseLang,
      category: topDoc.category,
      updated_date: topDoc.effective_date,
      verification_label: verification.grounded
        ? `Verified from ${citations.length} official AU Bank page(s)`
        : 'Partial match — please double-check the official AU Bank link',
      verification_note:
        `Information updated / effective as of ${formatFriendlyDate(topDoc.effective_date)}` +
        (verification.has_conflict_warning
          ? ` · Conflict notice: ${verification.conflict_details}`
          : ''),
      blocks,
      citations,
      show_citations: shouldDisplayCitations(
        guard.redactedQuery,
        'answer',
        topDoc.category,
        verification.has_conflict_warning,
      ),
      follow_up_questions: defaultFollowUps(responseLang, topDoc.category),
      verification,
      latency_ms: latencyMs,
      estimated_cost_usd: costUsd,
      cache_hit: false,
    };

    if (!plan.usedContext && this.cache.size < 256) {
      this.cache.set(cacheKey, response);
    }

    this.metrics.record({
      latencyMs,
      language: responseLang,
      decision: 'answer',
      costUsd,
      inputTokens,
      outputTokens,
    });

    return response;
  }
}
