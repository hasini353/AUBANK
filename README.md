# AU Compass — Evidence-Verified Conversational Banking Discovery System

**Team Dual Lens** · Dandu Yaswanth Kumar & Gundubogula Hasini  
**Challenge:** AU Small Finance Bank — AI Discovery Challenge (AUreka 2026)

> Proposed prototype/solution for the AU Bank AI Discovery Challenge. Not an official AU Small Finance Bank production deployment.

---

## 1. What AU Compass Solves

AU Bank's public website hosts 3,000+ pages spanning products, service fees, notices, FAQs, and regulatory disclosures. AU Compass turns static keyword navigation into a **verified, multilingual conversational discovery assistant** that:

- Indexes only **approved public AU Bank pages** (`https://www.au.bank.in/...`) via sitemap discovery, redirect resolution, deduplication, and 24-hour refresh.
- Combines **Hybrid Knowledge Retrieval (BM25 + dense vector similarity + RRF)** with a **Structured Banking Fact Engine** linked to effective dates and source URLs.
- Enforces **Source, Date & Conflict Verification** before every reply (never blending conflicting tariffs and clearly stating when an answer cannot be reliably found).
- Supports **English, Hindi (हिन्दी), Hinglish**, spelling mistakes, and **Voice Input** via Web Speech API / Amazon Transcribe hooks.
- Embeds into existing websites via a **Shadow DOM Web Component (`<au-compass-widget>`)** script snippet or npm package (`widget/`).
- Runs **100% locally with zero cloud credits** and deploys cleanly to **AWS Mumbai (`ap-south-1`)** within the **AUreka USD 100 budget** using pay-per-use serverless (`infra/template.yaml`).

---

## 2. Architecture Overview

![AU Compass End-to-End Architecture](docs/diagrams/end-to-end-architecture.svg)

> Full diagrams (End-to-End Pipeline, Dual Knowledge Engines, and Local vs. AWS `ap-south-1` Serverless Deployment) are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [`docs/diagrams/`](docs/diagrams/).

---

## 3. Repository Structure

```text
AU-compass-main/
├── local-server/      # Native zero-cloud-credit Node 22 + TypeScript API, crawler, hybrid retrieval, guardrails & eval runner
├── frontend/          # Customer conversational UI + Trusted Sources & Ops control modal (React + TypeScript + Vite)
├── widget/            # Embeddable Shadow DOM Web Component (<au-compass-widget>) + script/npm bundle + demo.html
├── backend/           # Python FastAPI modular monolith + AWS Lambda/Mangum handler & pytest suite
├── eval/              # Reproducible 8-category evaluation benchmark dataset & measured reports (eval/results/)
├── infra/             # AWS SAM serverless template (ap-south-1, zero NAT/OpenSearch Serverless) + deploy/destroy scripts
├── docs/              # Architecture + SVG/Mermaid diagrams, API Reference, Submission Checklist, Security & Limitations
├── start-local.ps1    # One-command local launcher (Backend :8000 + Frontend :5173 + Widget :4173)
└── docker-compose.yml # Containerized local stack
```

---

## 4. Trusted Official AU Bank Source Categories

All seeded knowledge records and citations map strictly to verified `https://www.au.bank.in` pages:

| Content Type | Official AU Bank URL |
|---|---|
| **Product pages** | https://www.au.bank.in/personal-banking/savings-account |
| **Product pages** | https://www.au.bank.in/personal-banking/credit-cards |
| **Product pages** | https://www.au.bank.in/personal-banking/fixed-deposit |
| **Service fees & charges** | https://www.au.bank.in/service-fee |
| **Notice board & regulatory updates** | https://www.au.bank.in/notice-board |
| **FAQs & support** | https://www.au.bank.in/contact-us |
| **FAQs & support** | https://www.au.bank.in/raise-a-complaint |
| **Policies & disclosures** | https://www.au.bank.in/regulatory-disclosures |
| **Policies & disclosures** | https://www.au.bank.in/privacy-policy |

---

## 5. Running Locally (Zero Cloud Credits Required)

### Option A: Native Local Stack (Node.js 20/22+ — Zero Python/Docker/Cloud Needed)

Run everything in one command on Windows:
```powershell
.\start-local.ps1
```
Or run tests & the reproducible evaluation benchmark:
```bash
cd local-server
npm install
npm test
npm run eval
npm start
```
- Local API Server: `http://localhost:8000/health`
- Frontend UI: `http://localhost:5173`
- Embeddable Widget Demo: `http://localhost:4173/demo.html`

### Option B: Docker Compose (Python FastAPI + Frontend)

```bash
docker compose up --build
```
- Frontend UI: `http://localhost:5173`
- Backend FastAPI + Swagger Docs: `http://localhost:8000/docs`

### Option C: Native Python FastAPI (`backend/`)
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Run backend tests & evaluation benchmark:
```bash
cd backend && pytest -v
python eval/run_benchmark.py
```

#### 2. Frontend (Node.js 20+)
```bash
cd frontend
npm install
npm run dev -- --host
```

#### 3. Embeddable Shadow DOM Widget (`widget/`)
```bash
cd widget
npm install
npm run build
```
Open `widget/demo.html` against a static server to see `<au-compass-widget>` embedded in a simulated bank host page.

---

## 6. Deploying to AWS (`ap-south-1`, AUreka USD 100 Budget Safe)

The [AWS SAM template](infra/template.yaml) follows every AUreka Hackathon guardrail:
- **Region:** `ap-south-1` (Mumbai) via AWS IAM Identity Center SSO (`aws sso login --profile team`)
- **Zero-idle-cost services only:** API Gateway HTTP API, Lambda (FastAPI + Mangum), S3 (private, encrypted, versioned), DynamoDB (`PAY_PER_REQUEST` + TTL), EventBridge (24h schedule), SQS + DLQ, Bedrock On-Demand (`max_tokens=512`), CloudWatch Logs (`7-day` retention)
- **Avoids budget drains:** No NAT Gateways, no OpenSearch Serverless, no EKS, no SageMaker endpoints, no idle Elastic IPs

Deploy & clean up in one command:
```powershell
.\infra\deploy.ps1 -Profile team -Environment dev
# End-of-hackathon full teardown:
.\infra\destroy.ps1 -Profile team -StackName au-compass-dev
```
