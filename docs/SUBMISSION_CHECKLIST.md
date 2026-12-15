# AUreka 2026 — HackerEarth Submission & Demo Checklist

## 1. Mandatory Submission Deliverables

1. **Public GitHub Repository**
   - Verify `.env` files, personal secrets, and temporary DB files are excluded (`.gitignore` already blocks `.env`, `backend/data/store/`, `backend/data/*.db`, `eval/.eval_tmp/`, `.aws-sam/`).
   - Ensure `README.md`, `backend/`, `frontend/`, `widget/`, `eval/`, `infra/`, and `docs/` are all committed cleanly.

2. **Solution Presentation (PPT)**
   - **Problem statement & proposed solution**: AU Bank's 3,000+ distributed pages → AU Compass dual-engine verified discovery.
   - **Key features & functionalities**:
     - Sitemap-driven ingestion with 24h refresh, versioning (`CURRENT` vs `SUPERSEDED`), and conflict flagging
     - Hybrid BM25 + vector retrieval + Structured Facts DB
     - Multilingual (`EN`, `HI`, `Hinglish`) + Web Speech voice input & audio read-aloud
     - Layered OWASP GenAI guardrails (PII/OTP/PIN/card blocking, prompt-injection shield, no-transaction boundary)
     - Drop-in Shadow DOM Web Component (`widget/`) + React web workspace (`frontend/`)
   - **Technical architecture & implementation approach**: Reference [docs/ARCHITECTURE.md](ARCHITECTURE.md) and [infra/template.yaml](../infra/template.yaml).
   - **Demo screenshots & walkthrough**: Capture screenshots from `http://localhost:5173/` showing:
     1. Welcome screen + guided starter journeys
     2. Verified response with clickable **Trusted AU Bank Source Links** (`https://www.au.bank.in/...`) and effective dates
     3. Hinglish / Hindi query response + voice input/output
     4. Prompt-injection or OTP guardrail refusal + official support escalation
     5. **Sources & Ops** modal (Trusted Source Directory, Crawl Status, and Copyable Embed Snippet)
     6. Simulated host page embedding `<au-compass-widget>` ([widget/demo.html](../widget/demo.html))
   - **Performance metrics & results**: Run `python eval/run_benchmark.py` and report actual measured metrics from `eval/results/latest_report.json` alongside methodology and limitations.
   - **Key innovations & differentiators**:
     - Validation checkpoints before & after generation (never blending conflicting active tariffs)
     - Zero-idle-cost AWS serverless architecture (`ap-south-1`, no OpenSearch Serverless, no NAT Gateways, USD 100 budget compliant)

3. **Live Demo Link (Optional)**
   - When AWS SSO access is active, deploy in `ap-south-1` via `.\infra\deploy.ps1 -Profile team -Environment dev`, test the live API endpoint, and run `.\infra\destroy.ps1` after evaluation cleanup.
