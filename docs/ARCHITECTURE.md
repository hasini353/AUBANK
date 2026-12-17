# AU Compass — System Architecture

> Visual diagrams are included below as both **GitHub-native Mermaid diagrams** and standalone **SVG files** in [`docs/diagrams/`](diagrams/) for easy export into your presentation slides.

---

## 1. End-to-End System Architecture

![AU Compass End-to-End Architecture](diagrams/end-to-end-architecture.svg)

```mermaid
flowchart TB
  subgraph Prep["A. Knowledge Preparation (Two Parallel Paths)"]
    A1["AU Bank Sitemap / Approved Domains"] --> A2["Controlled Crawler (Redirects & Exclusions)"]
    A2 --> A3["HTML / PDF / Table Extraction + Sanitizer"]
    A3 --> A4["Clean & SHA-256 Dedupe"]
    A4 --> A5["Versioned Canonical Store (S3 / Local JSON)"]
    A5 --> PA["Path A: Hybrid Retrieval (BM25 + Vector Cosine + RRF)"]
    A5 --> PB["Path B: Structured Fact Engine (SQLite / PostgreSQL)"]
  end

  subgraph Query["B. Customer Query & Response Pipeline (11 Steps)"]
    Q1["1. Customer Web App / Shadow DOM Widget"] --> Q2["2. API + Input Guard (PII / OTP / Prompt Injection)"]
    Q2 --> Q3["3. Language & Typo Normalizer (EN / HI / Hinglish)"]
    Q3 --> Q4["4. TTL Session Context"]
    Q4 --> Q5["5. Query Planner (RAG / Facts / Hybrid / Escalate)"]
    Q5 --> Q6["6. Dual Retrieval (Path A + Path B)"]
    Q6 --> Q7["7. Evidence Collection & Coverage Gate"]
    Q7 --> Q8["8. Source, Effective-Date & Conflict Check"]
    Q8 --> Q9["9. Grounded Synthesis (Local Grounded / Bedrock)"]
    Q9 --> Q10["10. Claim, Numeric & Safety Verification"]
    Q10 --> Q11["11. Answer / Clarify / Refuse / Escalate"]
  end

  PA --> Q6
  PB --> Q6

  subgraph Ctrl["C. Control & Observability Layer"]
    C1["Admin API & Sources/Ops Modal: Manual Refresh, Crawl Status, Config Rollback"]
    C2["Telemetry & Budget: p50/p95 Latency, Guardrail Blocks, Cost per Interaction"]
  end
```

---

## 2. Two Knowledge Engines & Versioned Date Resolution

![Dual Knowledge Orchestration](diagrams/dual-knowledge-orchestration.svg)

1. **Discovery & Crawling (`backend/app/ingestion/sitemap_crawler.py`, `local-server/src/store.ts`)**
   - Parses `sitemap.xml` / `sitemapindex`, enforces allowlisted AU Bank domains (`au.bank.in`, `www.au.bank.in`), applies exclusion filters (`/login`, `/netbanking`, binaries), resolves HTTP redirects to canonical URLs, and deduplicates by normalized URL + SHA-256 content hash.
   - Extracts clean text and tables from HTML and PDFs, sanitizing indirect prompt-injection spans on ingestion.
2. **Versioned Canonical Storage (`CURRENT` vs `SUPERSEDED`)**
   - Persists immutable document versions (`v1 SUPERSEDED` vs `v2 CURRENT`) with `published_at`, `effective_date`, and `crawled_at`.
   - Supports **point-in-time (`requested_date`) resolution** so historical schedule queries resolve to historical versions while current queries resolve to `CURRENT` versions.
   - Tracks stale documents (`>24h`) and flags active-source conflicts without silently blending conflicting figures.
3. **Path A — Lightweight Hybrid Knowledge Retrieval**
   - Combines **BM25 lexical scoring** with **character n-gram vector cosine similarity** via **Reciprocal Rank Fusion (RRF)** and a **query-term coverage gate (`>= 45%`)** so unrelated queries trigger explicit uncertainty (`clarify`) rather than false matches.
4. **Path B — Structured Banking Fact Engine**
   - Stores validated product attributes, fees, limits, KYC document rules, and effective dates linked directly to `source_url` and `doc_version`.

---

## 3. Dual Runtime Deployment (Zero-Credit Local & AWS `ap-south-1`)

![Local Zero-Cost & AWS Serverless Architecture](diagrams/aws-serverless-architecture.svg)

```mermaid
flowchart LR
  subgraph Local["Local Zero-Cloud-Credit Stack (Running Today)"]
    L1["React Web App (:5173)"] --> L3["AU Compass API (:8000)"]
    L2["Shadow DOM Widget (:4173)"] --> L3
    L3 --> L4["In-Memory Hybrid Index + Local JSON/SQLite"]
  end

  subgraph AWS["AWS Mumbai ap-south-1 Target (infra/template.yaml)"]
    W1["API Gateway HTTP API"] --> W2["Lambda: CompassApi (FastAPI + Mangum)"]
    W3["EventBridge (24h) + SQS + DLQ"] --> W4["Lambda: CompassCrawler"]
    W2 --> W5["Private S3 (Versioned Docs)"]
    W2 --> W6["DynamoDB On-Demand (TTL Sessions)"]
    W2 --> W7["Bedrock On-Demand + Guardrails"]
    W4 --> W5
  end
```

- **Local Mode**: Runs 100% natively on Node.js 22 (`local-server/`) or Docker/Python (`backend/`) with zero cloud credits.
- **AWS Mode**: Targets `ap-south-1` strictly within the AUreka USD 100 budget—zero NAT Gateways, zero OpenSearch Serverless, zero idle RDS/EKS, `max_tokens` caps, 7-day CloudWatch log retention, and one-command teardown (`infra/destroy.ps1`).
