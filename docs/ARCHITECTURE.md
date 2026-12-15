# AU Compass — System Architecture

## 1. Knowledge Preparation Pipeline (Two Parallel Paths)

1. **Discovery & Crawling (`backend/app/ingestion/sitemap_crawler.py`)**
   - Parses `sitemap.xml` / `sitemapindex`, enforces allowlisted AU Bank domains (`au.bank.in`, `www.au.bank.in`), applies exclusion filters (`/login`, `/netbanking`, binaries), resolves HTTP redirects to canonical URLs, and deduplicates by normalized URL + SHA-256 content hash.
   - Extracts clean text and tables from HTML (`BeautifulSoup`) and PDFs (`pypdf`), sanitizing indirect prompt-injection spans on ingestion.
2. **Versioned Canonical Storage (`backend/app/ingestion/versioned_store.py`)**
   - Persists immutable document versions (`CURRENT` vs `SUPERSEDED`) with `published_at`, `effective_date`, and `crawled_at`.
   - Supports **point-in-time (`requested_date`) resolution** so historical schedule queries resolve to historical versions while current queries resolve to `CURRENT` versions.
   - Tracks stale documents (`>24h`) and flags active-source conflicts (`ConflictRecord`) without silently blending conflicting figures.
3. **Path A — Lightweight Hybrid Knowledge Retrieval (`backend/app/knowledge/hybrid_retriever.py`)**
   - Combines **BM25 lexical scoring** with **character n-gram vector cosine similarity** via **Reciprocal Rank Fusion (RRF)** and metadata filtering.
   - Deliberately avoids OpenSearch Serverless hourly minimums by running a lightweight S3/local persisted index suitable for serverless Lambda and local prototyping.
4. **Path B — Structured Banking Fact Engine (`backend/app/knowledge/facts_engine.py`)**
   - Stores validated product attributes, fees, limits, KYC document rules, and effective dates linked directly to `source_url` and `doc_version`.

## 2. 11-Step Customer Query & Response Pipeline (`backend/app/orchestration/pipeline.py`)

1. **Rate Limiting & Input Guard** — Sliding-window rate limit + PII/credential detection + prompt-injection screening.
2. **Language Detection & Normalization** — Identifies `EN`, `HI` (Devanagari), or `Hinglish` (Romanised Hindi), fixes common typos, and expands bilingual banking terms.
3. **Session Context (TTL)** — Loads prior turn category and product tags (SQLite TTL locally; DynamoDB native TTL in AWS) to resolve follow-ups like *"What about its minimum balance?"*.
4. **Query Planner** — Routes across `rag`, `facts`, `hybrid`, `escalate` (account-specific / stuck processes), or `refuse` (out-of-scope / unsafe).
5. **Dual Retrieval** — Queries Path A (hybrid passages) + Path B (validated facts).
6. **Uncertainty & Threshold Check** — Explicitly states when no reliable source meets the minimum evidence threshold.
7. **Grounded Generation** — Synthesizes concise structured blocks (`paragraph`, `list`, `table`, `cards`) via `LocalGroundedLLMProvider`, `BedrockLLMProvider`, or `OpenAICompatibleLLMProvider` (strictly capped by `MAX_OUTPUT_TOKENS`).
8. **Source, Date & Conflict Verification** — Cross-checks numeric claims against retrieved evidence and attaches conflict notices when present.
9. **Output Safety Check** — Ensures no transaction-execution claims or secret requests appear.
10. **Response Caching** — Short-circuit cache for context-free repeat queries.
11. **Observability & Cost Tracking** — Records `p50`/`p95` latency, language distribution, guardrail triggers, and USD cost-per-interaction.
