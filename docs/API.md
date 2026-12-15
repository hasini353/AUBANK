# AU Compass — Versioned API Reference (`/api/v1`)

Interactive OpenAPI / Swagger docs are served automatically at `/docs` when the FastAPI backend runs.

## Public / Customer Endpoints

- `GET /health` — Service health, active `api_version`, and `config_version`.
- `GET /api/v1/sources` — Verified official `https://www.au.bank.in` source directory grouped by content type.
- `POST /api/v1/chat` — Conversational search endpoint accepting `{ query, conversation_id, preferred_language, requested_date?, attachment_names? }` and returning grounded `blocks`, `citations`, `verification`, `decision`, `latency_ms`, and `estimated_cost_usd`.
- `DELETE /api/v1/sessions/{conversation_id}` — Clears stored multi-turn session context.
- `POST /api/v1/voice/transcribe` — Voice upload hook wired for Amazon Transcribe in AWS mode.

## Administrator Endpoints (Requires `X-Admin-Token` header on mutations)

- `GET /api/v1/admin/crawl/status` — Last crawl job status, indexed URL count, stale docs, unresolved conflicts, and next 24h schedule.
- `POST /api/v1/admin/crawl/refresh` — On-demand refresh (`mode`: `seed_snapshot` | `live_sitemap`).
- `GET /api/v1/admin/documents?include_superseded=false` — Inspect canonical versioned documents.
- `GET /api/v1/admin/facts?requested_date=YYYY-MM-DD` — Inspect validated structured banking facts.
- `GET /api/v1/admin/conflicts` — Inspect flagged active-source discrepancies.
- `GET /api/v1/admin/metrics` — Real-time `p50`/`p95` latency, guardrail blocks, and average USD cost per interaction.
- `GET /api/v1/admin/config` & `POST /api/v1/admin/config/rollback` — Controlled configuration versioning and instant rollback.
