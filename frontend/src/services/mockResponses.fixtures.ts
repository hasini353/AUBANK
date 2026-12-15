import type {
  AssistantResponsePayload,
  Conversation,
} from '../types/conversation';

export const DEMO_VERIFICATION_LABEL =
  'Demonstration response — not verified banking guidance.';

export interface IntentMatchConfig {
  phrases: string[];
  /**
   * Each group is an array of synonym tokens. If at least one token from EACH
   * sub-array appears in the normalized query, the group scores strongly.
   */
  keywordGroups: string[][][];
  /** Individual high-signal tokens/synonyms */
  signals: string[];
}

export interface ResponseFixture {
  id: string;
  intent: IntentMatchConfig;
  response: AssistantResponsePayload;
}

export const RESPONSE_FIXTURES: readonly ResponseFixture[] = [
  {
    id: 'open-savings-account',
    intent: {
      phrases: [
        'open account',
        'open savings',
        'open au savings',
        'create account',
        'create savings',
        'new account',
        'new savings',
        'account opening',
        'become customer',
        'become au customer',
        'become bank customer',
        'join au bank',
        'video kyc',
        'vkyc',
        'documents open account',
        'documents required account',
      ],
      keywordGroups: [
        [
          [
            'open',
            'opening',
            'create',
            'creating',
            'start',
            'starting',
            'apply',
            'applying',
            'register',
            'new',
            'documents',
            'document',
            'kyc',
            'process',
            'steps',
          ],
          ['account', 'savings', 'vkyc'],
        ],
        [
          ['become', 'join', 'enroll', 'onboard'],
          ['customer', 'member', 'client', 'au'],
        ],
      ],
      signals: ['vkyc', 'onboarding'],
    },
    response: {
      category: 'Savings & Accounts',
      verificationLabel: DEMO_VERIFICATION_LABEL,
      verificationNote:
        'Source verification status: Local demonstration only. Verify current KYC norms, account variants, and initial funding rules against official AU Small Finance Bank documentation.',
      blocks: [
        {
          type: 'paragraph',
          text: 'Opening an AU Small Finance Bank savings account begins with selecting a savings variant suited to your balance preference and completing mandatory Know Your Customer (KYC) verification digitally or at a branch.',
        },
        {
          type: 'heading',
          text: 'Account Opening Procedure',
        },
        {
          type: 'list',
          ordered: true,
          items: [
            'Compare savings account variants (digital, standard, or relationship tiers) to select the right balance and feature set.',
            'Prepare valid KYC identity and address proof (such as Aadhaar and PAN details) and an active mobile number linked to Aadhaar for digital onboarding.',
            'Submit your application online via official AU Bank digital channels (using Video KYC where eligible) or in person at an AU Bank branch.',
            'Complete initial account funding if applicable to the chosen variant and confirm your Schedule of Charges.',
          ],
        },
        {
          type: 'heading',
          text: 'Onboarding Channel Overview',
        },
        {
          type: 'table',
          caption: 'Comparison of standard savings account onboarding paths',
          headers: ['Channel', 'Verification Method', 'Best Suited For'],
          rows: [
            [
              'Digital / Video KYC',
              'Aadhaar OTP + live video verification (subject to eligibility)',
              'Resident individuals seeking paperless onboarding',
            ],
            [
              'Branch Assisted',
              'Physical KYC form and original document inspection',
              'Joint accounts, special categories, or assisted setup',
            ],
          ],
        },
      ],
      followUpQuestions: [
        'What are the savings account minimum balance requirements?',
        'What are NEFT, RTGS and IMPS transaction limits?',
      ],
    },
  },
  {
    id: 'savings-minimum-balance',
    intent: {
      phrases: [
        'minimum balance',
        'minimum average balance',
        'average balance',
        'monthly average balance',
        'quarterly balance',
        'balance requirement',
        'balance requirements',
        'zero balance',
        'non maintenance',
        'shortfall fee',
      ],
      keywordGroups: [
        [
          [
            'minimum',
            'min',
            'average',
            'monthly',
            'quarterly',
            'maintain',
            'maintenance',
            'non',
            'zero',
            'shortfall',
            'required',
            'requirement',
            'requirements',
          ],
          ['balance', 'amb', 'mab', 'aqb'],
        ],
      ],
      signals: ['amb', 'mab', 'aqb'],
    },
    response: {
      category: 'Accounts & Balance Policy',
      verificationLabel: DEMO_VERIFICATION_LABEL,
      verificationNote:
        'Source verification status: Requires verification. Exact balance thresholds and non-maintenance charges depend on account variant and location tier in the official Schedule of Charges.',
      blocks: [
        {
          type: 'paragraph',
          text: 'AU Small Finance Bank sets minimum balance requirements based on the specific savings account variant and branch/location classification, measured either as an Average Monthly Balance (AMB) or Average Quarterly Balance (AQB).',
        },
        {
          type: 'heading',
          text: 'How Balance Rules Are Structured',
        },
        {
          type: 'list',
          items: [
            'Account Tier: Digital savings, regular savings, and premium relationship variants carry separate balance commitments.',
            'Location Classification: Urban, semi-urban, and rural classifications may specify different balance thresholds.',
            'Calculation Method: Average balance is computed across daily closing balances over the month or quarter rather than a single day snapshot.',
            'Non-Maintenance Impact: Shortfalls below the required average may attract slab-based charges unless waived by linked deposits or product terms.',
          ],
        },
        {
          type: 'cards',
          items: [
            {
              id: 'mab-card-1',
              category: 'Balance Check',
              title: 'Variant & Fee Verification',
              summary:
                'Specific rupee amounts for AMB/AQB and shortfall slabs are not hardcoded in this demonstration.',
              highlights: [
                {
                  label: 'Metric Used',
                  value: 'Verify AMB vs. AQB for your account tier',
                },
                {
                  label: 'Fee Schedule',
                  value: 'Confirm latest non-maintenance slabs officially',
                },
              ],
            },
          ],
        },
      ],
      followUpQuestions: [
        'How to open an AU Small Finance Bank savings account?',
        'What are the FD premature withdrawal rules?',
      ],
    },
  },
  {
    id: 'zenith-plus-charges',
    intent: {
      phrases: [
        'zenith+',
        'zenith plus',
        'credit card charges',
        'credit card fee',
        'credit card fees',
        'card charges',
        'forex markup',
        'annual fee',
        'joining fee',
        'lounge access',
        'card mitc',
      ],
      keywordGroups: [
        [
          ['zenith', 'zenith+', 'credit', 'card', 'cards'],
          [
            'charge',
            'charges',
            'fee',
            'fees',
            'tariff',
            'forex',
            'markup',
            'annual',
            'joining',
            'renewal',
            'waiver',
            'lounge',
            'late',
            'interest',
            'mitc',
          ],
        ],
      ],
      signals: ['zenith', 'zenith+'],
    },
    response: {
      category: 'Credit Cards & Fee Schedule',
      verificationLabel: DEMO_VERIFICATION_LABEL,
      verificationNote:
        'Source verification status: Requires verification. Exact joining/annual fees, forex markup rates, and spend-waiver thresholds must be confirmed in the latest official AU Bank Credit Card MITC.',
      blocks: [
        {
          type: 'paragraph',
          text: 'AU Zenith+ credit card fees and tariffs are governed by AU Small Finance Bank’s Most Important Terms and Conditions (MITC) and Cardmember Agreement. Specific fee amounts are omitted here so outdated or unverified figures are never presented as official.',
        },
        {
          type: 'heading',
          text: 'Key Charge Categories to Check',
        },
        {
          type: 'list',
          items: [
            'Joining & Annual Fees: Primary and add-on membership fees, plus any annual spend milestone that qualifies for renewal fee reversal.',
            'Foreign Currency Markup: Percentage charged on international POS, e-commerce, or dynamic currency conversion transactions.',
            'Finance & Late Payment Charges: Monthly interest rate on revolving balances and slab-based late fees if minimum due is missed.',
            'Cash Advance & Processing Fees: Charges on ATM cash withdrawals, over-limit usage, or EMI conversion.',
          ],
        },
        {
          type: 'cards',
          items: [
            {
              id: 'zenith-card-1',
              category: 'Tariff Scope',
              title: 'AU Zenith+ Fee Verification Checklist',
              summary:
                'Cross-check these tariff items against the latest official AU Bank MITC before applying or transacting abroad.',
              highlights: [
                {
                  label: 'Joining / Renewal Fee',
                  value: 'Verify current tariff & GST in official MITC',
                },
                {
                  label: 'Forex Markup Rate',
                  value: 'Verify international spend fee officially',
                },
                {
                  label: 'Spend Waiver',
                  value: 'Confirm annual waiver threshold in product terms',
                },
              ],
            },
          ],
        },
      ],
      followUpQuestions: [
        'What are NEFT, RTGS and IMPS transaction limits?',
        'What are the savings account minimum balance requirements?',
      ],
    },
  },
  {
    id: 'home-loan-eligibility',
    intent: {
      phrases: [
        'home loan',
        'housing loan',
        'mortgage loan',
        'property loan',
        'loan eligibility',
        'home finance',
      ],
      keywordGroups: [
        [
          ['home', 'housing', 'property', 'mortgage'],
          [
            'loan',
            'loans',
            'finance',
            'eligibility',
            'eligible',
            'qualify',
            'criteria',
            'income',
            'documents',
            'ltv',
            'foir',
            'tenure',
            'apply',
          ],
        ],
        [
          ['eligibility', 'eligible', 'qualify'],
          ['loan', 'loans', 'mortgage'],
        ],
      ],
      signals: ['ltv', 'foir'],
    },
    response: {
      category: 'Loans & Mortgages',
      verificationLabel: DEMO_VERIFICATION_LABEL,
      verificationNote:
        'Source verification status: Requires verification. Exact age limits, minimum income cutoffs, interest rates, and Loan-to-Value (LTV) caps depend on current official AU Bank housing loan policies.',
      blocks: [
        {
          type: 'paragraph',
          text: 'Home loan eligibility at AU Small Finance Bank is evaluated across applicant residency and age, income stability, existing debt obligations, credit score, and the legal and technical assessment of the property.',
        },
        {
          type: 'heading',
          text: 'Primary Eligibility & Documentation Pillars',
        },
        {
          type: 'list',
          items: [
            'Applicant Profile: Resident Indian salaried employees, self-employed professionals, or business owners within policy age limits at sanction and maturity.',
            'Income & FOIR Assessment: Verification of net monthly income or business financials alongside existing EMIs (Fixed Obligation to Income Ratio).',
            'Credit History: Credit bureau report and repayment track record across existing credit facilities.',
            'Property & LTV Norms: Clear property title verification, technical valuation, and RBI-aligned Loan-to-Value ratio caps.',
          ],
        },
        {
          type: 'cards',
          items: [
            {
              id: 'hl-card-1',
              category: 'Underwriting Scope',
              title: 'Salaried vs. Self-Employed Checkpoints',
              summary:
                'Required income proofs differ by employment category and sanctioned loan amount.',
              highlights: [
                {
                  label: 'Salaried Applicants',
                  value: 'Salary slips, Form 16, bank statements & KYC',
                },
                {
                  label: 'Self-Employed',
                  value: 'ITRs, financial statements, business proof & KYC',
                },
              ],
            },
          ],
        },
      ],
      followUpQuestions: [
        'What are the FD premature withdrawal rules?',
        'How to open an AU Small Finance Bank savings account?',
      ],
    },
  },
  {
    id: 'fd-premature-withdrawal',
    intent: {
      phrases: [
        'premature withdrawal',
        'early withdrawal',
        'premature closure',
        'early closure',
        'break fd',
        'close fd',
        'fixed deposit',
        'term deposit',
        'fd penalty',
        'non callable',
      ],
      keywordGroups: [
        [
          ['fd', 'fds', 'fixed', 'deposit', 'deposits', 'term'],
          [
            'premature',
            'early',
            'break',
            'breaking',
            'close',
            'closing',
            'closure',
            'withdraw',
            'withdrawal',
            'penalty',
            'lock',
            'callable',
            'rules',
          ],
        ],
      ],
      signals: ['non-callable', 'callable'],
    },
    response: {
      category: 'Term Deposits',
      verificationLabel: DEMO_VERIFICATION_LABEL,
      verificationNote:
        'Source verification status: Requires verification. Exact premature penalty rates, senior citizen exemptions, and callable deposit terms must be confirmed against official AU Bank FD Terms & Conditions.',
      blocks: [
        {
          type: 'paragraph',
          text: 'Premature withdrawal of an AU Small Finance Bank Fixed Deposit (FD) depends on whether the booked deposit is callable or non-callable, and how long the funds remained invested prior to early closure.',
        },
        {
          type: 'heading',
          text: 'Key Premature Withdrawal Rules to Review',
        },
        {
          type: 'list',
          items: [
            'Product Eligibility: Standard callable FDs generally permit early closure, whereas non-callable bulk/special FDs and 5-year tax-saving FDs restrict premature withdrawal.',
            'Interest Recalculation: Interest is normally recalculated at the rate applicable for the actual tenure completed (or contracted rate, whichever is lower) as of the booking date.',
            'Premature Penalty Deduction: An applicable premature penalty percentage may be deducted from the recalculated interest rate as per deposit rules.',
            'Liquidity Alternative: Where eligible, an Overdraft against FD may provide short-term liquidity without breaking the term deposit.',
          ],
        },
        {
          type: 'cards',
          items: [
            {
              id: 'fd-card-1',
              category: 'Before Closing Early',
              title: 'FD Premature Closure Checklist',
              summary:
                'Confirm deposit type and net interest impact on your FD advice before submitting a closure request.',
              highlights: [
                {
                  label: 'Lock-In Check',
                  value: 'Verify callable vs. tax-saver / non-callable status',
                },
                {
                  label: 'Penalty Percentage',
                  value: 'Confirm current deduction rate in official FD terms',
                },
              ],
            },
          ],
        },
      ],
      followUpQuestions: [
        'What are the savings account minimum balance requirements?',
        'What are the home loan eligibility requirements?',
      ],
    },
  },
  {
    id: 'neft-rtgs-imps-limits',
    intent: {
      phrases: [
        'neft',
        'rtgs',
        'imps',
        'transaction limit',
        'transaction limits',
        'transfer limit',
        'transfer limits',
        'daily limit',
        'fund transfer',
        'payment limits',
      ],
      keywordGroups: [
        [
          ['transfer', 'transfers', 'transaction', 'transactions', 'payment', 'remittance'],
          ['limit', 'limits', 'cap', 'caps', 'maximum', 'minimum', 'daily', 'channel'],
        ],
      ],
      signals: ['neft', 'rtgs', 'imps'],
    },
    response: {
      category: 'Payments & Transfers',
      verificationLabel: DEMO_VERIFICATION_LABEL,
      verificationNote:
        'Source verification status: Requires verification. Exact per-transaction and daily caps vary by digital channel (AU 0101 / NetBanking / Branch) and account segment.',
      blocks: [
        {
          type: 'paragraph',
          text: 'AU Small Finance Bank supports IMPS, NEFT, and RTGS for domestic electronic fund transfers. Each payment rail follows distinct settlement mechanics and channel-specific limits.',
        },
        {
          type: 'heading',
          text: 'Payment Rail Comparison',
        },
        {
          type: 'table',
          caption: 'Overview of domestic electronic transfer rails',
          headers: ['Rail', 'Settlement Speed', 'Typical Use Case', 'Limit Verification'],
          rows: [
            [
              'IMPS',
              'Instant, 24x7',
              'Immediate retail transfers up to channel cap',
              'Verify per-transaction & daily cap in AU 0101',
            ],
            [
              'NEFT',
              'Half-hourly batches, 24x7',
              'General retail & scheduled transfers',
              'Confirm digital vs. branch ceilings officially',
            ],
            [
              'RTGS',
              'Real-time gross settlement',
              'High-value transfers above RBI floor',
              'Verify RBI threshold & bank channel limit',
            ],
          ],
        },
        {
          type: 'list',
          title: 'Operational Notes',
          items: [
            'Newly added beneficiaries typically have a temporary cooling-period cap for security.',
            'Digital banking limits may be lower than branch-assisted transfer ceilings.',
          ],
        },
      ],
      followUpQuestions: [
        'What are the AU Zenith+ credit card charges?',
        'How to open an AU Small Finance Bank savings account?',
      ],
    },
  },
];

export const GENERIC_FALLBACK_RESPONSE: AssistantResponsePayload = {
  category: 'General Banking Discovery',
  verificationLabel: DEMO_VERIFICATION_LABEL,
  verificationNote:
    'Source verification status: Local demonstration fallback. Live document-grounded retrieval will connect in a later milestone.',
  blocks: [
    {
      type: 'paragraph',
      text: 'This demonstration matched no specific sample topic for your phrasing. In this frontend preview, structured responses are available across six core AU Bank discovery topics.',
    },
    {
      type: 'heading',
      text: 'Available Demonstration Topics',
    },
    {
      type: 'list',
      items: [
        'Savings account opening steps, KYC requirements, and onboarding channels.',
        'Savings account minimum average balance rules (AMB / AQB).',
        'AU Zenith+ credit card fee categories and MITC tariff checklist.',
        'Home loan eligibility dimensions and documentation categories.',
        'Fixed Deposit premature withdrawal and early closure rules.',
        'NEFT, RTGS, and IMPS payment rail comparisons and limit rules.',
      ],
    },
  ],
  followUpQuestions: [
    'How to open an AU Small Finance Bank savings account?',
    'What are the savings account minimum balance requirements?',
    'What are the AU Zenith+ credit card charges?',
  ],
};

export const INITIAL_SAMPLE_CONVERSATIONS: readonly Conversation[] = [
  {
    id: 'sample-1',
    title: 'AU Digital Savings Account Minimum Average Balance Rules',
    group: 'Today',
    timestamp: '10:42 AM',
    isSample: true,
    messages: [
      {
        id: 'sample-1-u1',
        role: 'user',
        createdAt: '10:42 AM',
        text: 'What are the savings account minimum balance requirements?',
        status: 'complete',
      },
      {
        id: 'sample-1-a1',
        role: 'assistant',
        createdAt: '10:42 AM',
        status: 'complete',
        response: RESPONSE_FIXTURES[1].response,
        feedback: null,
      },
    ],
  },
  {
    id: 'sample-2',
    title: 'AU Zenith+ Credit Card Forex Markup & Lounge Charges',
    group: 'Today',
    timestamp: '09:15 AM',
    isSample: true,
    messages: [
      {
        id: 'sample-2-u1',
        role: 'user',
        createdAt: '09:15 AM',
        text: 'What are the AU Zenith+ credit card charges?',
        status: 'complete',
      },
      {
        id: 'sample-2-a1',
        role: 'assistant',
        createdAt: '09:15 AM',
        status: 'complete',
        response: RESPONSE_FIXTURES[2].response,
        feedback: null,
      },
    ],
  },
  {
    id: 'sample-3',
    title: 'Home Loan Eligibility Criteria & Documentation Checklist',
    group: 'Yesterday',
    timestamp: 'Yesterday · 4:20 PM',
    isSample: true,
    messages: [
      {
        id: 'sample-3-u1',
        role: 'user',
        createdAt: 'Yesterday · 4:20 PM',
        text: 'What are the home loan eligibility requirements?',
        status: 'complete',
      },
      {
        id: 'sample-3-a1',
        role: 'assistant',
        createdAt: 'Yesterday · 4:20 PM',
        status: 'complete',
        response: RESPONSE_FIXTURES[3].response,
        feedback: null,
      },
    ],
  },
  {
    id: 'sample-4',
    title: 'Fixed Deposit Premature Withdrawal Penalty Schedule',
    group: 'Previous 7 days',
    timestamp: 'Dec 9',
    isSample: true,
    messages: [
      {
        id: 'sample-4-u1',
        role: 'user',
        createdAt: 'Dec 9',
        text: 'What are the FD premature withdrawal rules?',
        status: 'complete',
      },
      {
        id: 'sample-4-a1',
        role: 'assistant',
        createdAt: 'Dec 9',
        status: 'complete',
        response: RESPONSE_FIXTURES[4].response,
        feedback: null,
      },
    ],
  },
  {
    id: 'sample-5',
    title: 'NEFT, RTGS & IMPS Daily Transaction Limits',
    group: 'Previous 7 days',
    timestamp: 'Dec 7',
    isSample: true,
    messages: [
      {
        id: 'sample-5-u1',
        role: 'user',
        createdAt: 'Dec 7',
        text: 'What are NEFT, RTGS and IMPS transaction limits?',
        status: 'complete',
      },
      {
        id: 'sample-5-a1',
        role: 'assistant',
        createdAt: 'Dec 7',
        status: 'complete',
        response: RESPONSE_FIXTURES[5].response,
        feedback: null,
      },
    ],
  },
  {
    id: 'sample-6',
    title: 'How to Open an AU Small Finance Bank Savings Account',
    group: 'Older',
    timestamp: 'Nov 28',
    isSample: true,
    messages: [
      {
        id: 'sample-6-u1',
        role: 'user',
        createdAt: 'Nov 28',
        text: 'How to open an AU Small Finance Bank savings account?',
        status: 'complete',
      },
      {
        id: 'sample-6-a1',
        role: 'assistant',
        createdAt: 'Nov 28',
        status: 'complete',
        response: RESPONSE_FIXTURES[0].response,
        feedback: null,
      },
    ],
  },
];
