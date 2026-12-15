# Security, Privacy, Responsible AI & Known Limitations

## 1. Layered Protection Controls (Aligned to OWASP GenAI LLM Top 10)

| Layer | Implemented Safeguards |
|---|---|
| **Input Protection** | Detects & blocks account/card numbers, PINs, OTPs, CVVs, passwords, PAN, and Aadhaar numbers before logging or LLM invocation (`backend/app/guardrails/input_guard.py`). Screens prompt-injection & jailbreak patterns (`ignore previous instructions`, system-prompt probes, delimiter spoofing, SQL/shell exfiltration) and enforces per-client sliding-window rate limits. |
| **Knowledge Protection** | Strict domain allowlist (`au.bank.in`, `www.au.bank.in`), canonical redirect verification, indirect prompt-injection sanitization during HTML/PDF extraction (`backend/app/guardrails/knowledge_guard.py`), and active-conflict detection. |
| **Answer Verification** | Numeric token verification against retrieved `StructuredFact` & passage evidence, source URL provenance attachment, effective-date filtering, and explicit refusal when evidence is below threshold. |
| **Banking Safety** | Distinguishes general product comparison/information from personalised financial advice; never executes or claims to execute transactions; routes account-specific or stuck customer processes to verified AU Bank channels (`https://www.au.bank.in/contact-us`, `https://www.au.bank.in/raise-a-complaint`, `1800 1200 1200`). |

## 2. Known Limitations (Documented Explicitly)

1. **No System Is Jailbreak-Proof**: Pattern-based and LLM-level guardrails reduce common prompt-injection risks, but novel adversarial encodings or multi-turn obfuscation require continuous red-teaming and Amazon Bedrock Guardrails in production.
2. **Public Website Scope & Anti-Bot Protections**: `www.au.bank.in` employs edge anti-bot challenge controls on automated HTTP clients; production ingestion uses an authorised crawl allowlist/connector or approved sitemap feed inside AU Bank's AWS environment rather than bypassing edge protections.
3. **Seeded Snapshot vs Live Full 3,000+ Page Corpus**: In zero-cloud-credit local mode, the repository ships a representative, verified URL snapshot across AU Bank's 5 content types. Exact variant-by-tier rupee slabs not stored in the snapshot defer directly to the official Service Fee Reckoner URL.
4. **Voice Dictation Browser Support**: Browser-native Web Speech API transcription depends on Chromium/Edge/Safari support (`en-IN`/`hi-IN`); production audio upload transcription requires enabling Amazon Transcribe in AWS mode.
