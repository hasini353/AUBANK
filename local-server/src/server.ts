import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { URL } from 'node:url';
import { loadConfig, type LocalServerConfig } from './config.js';
import { LocalCompassOrchestrator } from './orchestrator.js';
import { TRUSTED_SOURCE_DIRECTORY } from './seedKnowledge.js';
import { LocalKnowledgeAndSessionStore } from './store.js';
import { MetricsCollector } from './telemetry.js';
import type { ChatRequest } from './types.js';

export interface AppRuntime {
  config: LocalServerConfig;
  store: LocalKnowledgeAndSessionStore;
  metrics: MetricsCollector;
  orchestrator: LocalCompassOrchestrator;
  activeConfigVersion: string;
  configHistory: Array<{ version: string; note: string }>;
}

export function createRuntime(overrides: Partial<LocalServerConfig> = {}): AppRuntime {
  const config = loadConfig(overrides);
  const store = new LocalKnowledgeAndSessionStore(
    config.dataDir,
    config.sessionTtlSeconds,
    config.crawlIntervalHours,
  );
  const metrics = new MetricsCollector();
  const orchestrator = new LocalCompassOrchestrator(config, store, metrics);
  return {
    config,
    store,
    metrics,
    orchestrator,
    activeConfigVersion: config.configVersion,
    configHistory: [
      { version: '2026.11.0', note: 'Initial seeded baseline' },
      { version: config.configVersion, note: 'Active AU Compass v1 release' },
    ],
  };
}

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token',
  });
  res.end(body);
}

async function readJsonBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

export function createHttpServer(runtime: AppRuntime): http.Server {
  return http.createServer(async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Token',
      });
      res.end();
      return;
    }

    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const pathname = url.pathname;
    const prefix = `/api/${runtime.config.apiVersion}`;

    try {
      if (req.method === 'GET' && pathname === '/health') {
        sendJson(res, 200, {
          status: 'ok',
          service: 'AU Compass Local Server',
          environment: runtime.config.appEnv,
          api_version: runtime.config.apiVersion,
          config_version: runtime.activeConfigVersion,
        });
        return;
      }

      if (req.method === 'GET' && pathname === `${prefix}/sources`) {
        sendJson(res, 200, {
          official_domain: 'https://www.au.bank.in',
          sources: TRUSTED_SOURCE_DIRECTORY,
        });
        return;
      }

      if (req.method === 'POST' && pathname === `${prefix}/chat`) {
        const body = (await readJsonBody(req)) as unknown as ChatRequest;
        if (!body.query || typeof body.query !== 'string' || !body.query.trim()) {
          sendJson(res, 422, { detail: 'query must be a non-empty string' });
          return;
        }
        const clientId = req.socket.remoteAddress ?? 'anonymous';
        const response = await runtime.orchestrator.handleChat(body, clientId);
        sendJson(res, 200, response);
        return;
      }

      if (req.method === 'DELETE' && pathname.startsWith(`${prefix}/sessions/`)) {
        const convId = decodeURIComponent(pathname.slice(`${prefix}/sessions/`.length));
        runtime.store.deleteSession(convId);
        sendJson(res, 200, { status: 'deleted', conversation_id: convId });
        return;
      }

      if (req.method === 'GET' && pathname === `${prefix}/admin/crawl/status`) {
        sendJson(res, 200, runtime.store.getCrawlStatus());
        return;
      }

      if (req.method === 'POST' && pathname === `${prefix}/admin/crawl/refresh`) {
        const token = req.headers['x-admin-token'];
        if (runtime.config.adminToken && token !== runtime.config.adminToken) {
          sendJson(res, 401, { detail: 'Invalid or missing X-Admin-Token header.' });
          return;
        }
        const body = await readJsonBody(req);
        const mode =
          body.mode === 'local_snapshot_dir'
            ? 'local_snapshot_dir'
            : body.mode === 'live_sitemap'
              ? 'live_sitemap'
              : 'seed_snapshot';
        const status =
          mode === 'live_sitemap'
            ? await runtime.store.refreshLiveSitemap({
                trigger: 'admin_manual',
                allowedDomains: runtime.config.allowedDomains,
                sitemapUrl: typeof body.sitemap_url === 'string' ? body.sitemap_url : undefined,
                maxUrls: typeof body.max_urls === 'number' ? body.max_urls : 500,
              })
            : runtime.store.refresh({
                mode,
                trigger: 'admin_manual',
                snapshotDir: typeof body.snapshot_dir === 'string' ? body.snapshot_dir : undefined,
                maxUrls: typeof body.max_urls === 'number' ? body.max_urls : 5000,
              });
        runtime.orchestrator.refreshIndex();
        sendJson(res, 200, status);
        return;
      }

      if (req.method === 'GET' && pathname === `${prefix}/admin/documents`) {
        const includeSuperseded = url.searchParams.get('include_superseded') === 'true';
        sendJson(res, 200, runtime.store.listDocuments(includeSuperseded));
        return;
      }

      if (req.method === 'GET' && pathname === `${prefix}/admin/facts`) {
        sendJson(res, 200, runtime.store.listFacts());
        return;
      }

      if (req.method === 'GET' && pathname === `${prefix}/admin/conflicts`) {
        sendJson(res, 200, runtime.store.listConflicts());
        return;
      }

      if (req.method === 'GET' && pathname === `${prefix}/admin/metrics`) {
        sendJson(res, 200, {
          environment: runtime.config.appEnv,
          llm_provider: runtime.config.llmProvider,
          config_version: runtime.activeConfigVersion,
          documents_current: runtime.store.listDocuments(false).length,
          documents_total_versions: runtime.store.listDocuments(true).length,
          telemetry: runtime.metrics.snapshot(),
        });
        return;
      }

      if (req.method === 'GET' && pathname === `${prefix}/admin/config`) {
        sendJson(res, 200, {
          active_config_version: runtime.activeConfigVersion,
          api_version: runtime.config.apiVersion,
          max_output_tokens: runtime.config.maxOutputTokens,
          crawl_interval_hours: runtime.config.crawlIntervalHours,
          allowed_domains: runtime.config.allowedDomains,
          history: runtime.configHistory,
        });
        return;
      }

      if (req.method === 'POST' && pathname === `${prefix}/admin/config/rollback`) {
        const token = req.headers['x-admin-token'];
        if (runtime.config.adminToken && token !== runtime.config.adminToken) {
          sendJson(res, 401, { detail: 'Invalid or missing X-Admin-Token header.' });
          return;
        }
        const body = await readJsonBody(req);
        const target = typeof body.target_version === 'string' ? body.target_version : '';
        if (!runtime.configHistory.some((h) => h.version === target)) {
          sendJson(res, 404, { detail: 'Target configuration version not found.' });
          return;
        }
        runtime.activeConfigVersion = target;
        runtime.configHistory.push({
          version: target,
          note: `Rollback: ${typeof body.reason === 'string' ? body.reason : 'Admin rollback'}`,
        });
        sendJson(res, 200, {
          status: 'rolled_back',
          active_config_version: runtime.activeConfigVersion,
          history: runtime.configHistory,
        });
        return;
      }

      if (req.method === 'GET' && pathname === `${prefix}/eval/summary`) {
        const reportPath = path.resolve(process.cwd(), '..', 'eval', 'results', 'latest_report.json');
        if (!fs.existsSync(reportPath)) {
          sendJson(res, 404, { detail: 'Benchmark report not yet generated. Run npm run eval.' });
          return;
        }
        sendJson(res, 200, JSON.parse(fs.readFileSync(reportPath, 'utf8')));
        return;
      }

      sendJson(res, 404, { detail: `Route not found: ${req.method} ${pathname}` });
    } catch (err) {
      if (err instanceof Error && err.message === 'RATE_LIMIT_EXCEEDED') {
        sendJson(res, 429, { detail: 'Rate limit exceeded. Please wait briefly before retrying.' });
        return;
      }
      sendJson(res, 500, {
        detail: err instanceof Error ? err.message : 'Internal server error',
      });
    }
  });
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));

if (isEntrypoint) {
  const runtime = createRuntime();
  const server = createHttpServer(runtime);

  const timer = setInterval(() => {
    runtime.store.refresh({ mode: 'seed_snapshot', trigger: 'scheduled_24h' });
    runtime.orchestrator.refreshIndex();
  }, runtime.config.crawlIntervalHours * 3600_000);
  timer.unref();

  server.listen(runtime.config.port, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        event: 'au_compass_local_server_started',
        url: `http://localhost:${runtime.config.port}`,
        environment: runtime.config.appEnv,
        llm_provider: runtime.config.llmProvider,
        documents_indexed: runtime.store.listDocuments(false).length,
      }),
    );
  });
}
