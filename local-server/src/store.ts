import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sanitizeKnowledgeText } from './guardrails.js';
import { buildSeedConflicts, buildSeedDocuments, buildSeedFacts } from './seedKnowledge.js';
import type {
  CanonicalDocument,
  ConflictRecord,
  CrawlFailure,
  CrawlStatusResponse,
  StructuredFact,
} from './types.js';

export interface SessionTurn {
  role: string;
  query: string;
  category: string;
  productTags: string[];
}

export interface SessionState {
  conversationId: string;
  lastCategory: string;
  lastProductTags: string[];
  lastTopicSummary: string;
  turns: SessionTurn[];
  expiresAt: number;
}

const EXCLUDED_PREFIXES = ['/login', '/netbanking', '/admin', '/wp-admin', '/api/'];
const EXCLUDED_EXTS = ['.jpg', '.jpeg', '.png', '.gif', '.svg', '.webp', '.css', '.js', '.zip'];

export function normalizeUrl(rawUrl: string): string {
  const u = new URL(rawUrl.trim());
  const cleanPath = u.pathname.replace(/\/+$/, '') || '/';
  return `${u.protocol.toLowerCase()}//${u.host.toLowerCase()}${cleanPath}`;
}

export function isApprovedUrl(rawUrl: string, allowedDomains: string[]): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return allowedDomains.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

export function isExcludedUrl(rawUrl: string): boolean {
  try {
    const low = new URL(rawUrl).pathname.toLowerCase();
    return (
      EXCLUDED_PREFIXES.some((p) => low.startsWith(p)) ||
      EXCLUDED_EXTS.some((e) => low.endsWith(e))
    );
  } catch {
    return true;
  }
}

function stripHtml(html: string): { title: string; cleanText: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'AU Bank Public Page';
  const noScripts = html
    .replace(/<(script|style|noscript|nav|footer|aside)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { title, cleanText: sanitizeKnowledgeText(noScripts) };
}

export class LocalKnowledgeAndSessionStore {
  private docs: CanonicalDocument[] = [];
  private facts: StructuredFact[] = [];
  private conflicts: ConflictRecord[] = [];
  private sessions = new Map<string, SessionState>();
  private lastCrawl: CrawlStatusResponse;

  private readonly docsFile: string;
  private readonly factsFile: string;
  private readonly conflictsFile: string;
  private readonly sessionsFile: string;

  constructor(
    private readonly dataDir: string,
    private readonly sessionTtlSeconds: number,
    private readonly crawlIntervalHours: number,
  ) {
    fs.mkdirSync(this.dataDir, { recursive: true });
    this.docsFile = path.join(this.dataDir, 'canonical_documents.json');
    this.factsFile = path.join(this.dataDir, 'structured_facts.json');
    this.conflictsFile = path.join(this.dataDir, 'conflicts.json');
    this.sessionsFile = path.join(this.dataDir, 'sessions.json');

    this.loadOrSeed();
    const now = new Date();
    const next = new Date(now.getTime() + this.crawlIntervalHours * 3600_000);
    this.lastCrawl = {
      job_id: 'seed-init',
      status: 'COMPLETED',
      trigger: 'startup_seed',
      started_at: now.toISOString(),
      finished_at: now.toISOString(),
      last_successful_update: now.toISOString(),
      next_scheduled_refresh: next.toISOString(),
      urls_discovered: this.listDocuments(false).length,
      urls_indexed: this.listDocuments(false).length,
      urls_skipped_excluded: 0,
      redirects_resolved: 0,
      duplicates_collapsed: 0,
      stale_documents: this.countStaleDocuments(),
      unresolved_conflicts: this.conflicts.length,
      failures: [],
    };
  }

  private loadOrSeed(): void {
    if (fs.existsSync(this.docsFile)) {
      this.docs = JSON.parse(fs.readFileSync(this.docsFile, 'utf8')) as CanonicalDocument[];
    } else {
      this.docs = buildSeedDocuments();
    }

    if (fs.existsSync(this.factsFile)) {
      this.facts = JSON.parse(fs.readFileSync(this.factsFile, 'utf8')) as StructuredFact[];
    } else {
      this.facts = buildSeedFacts();
    }

    if (fs.existsSync(this.conflictsFile)) {
      this.conflicts = JSON.parse(fs.readFileSync(this.conflictsFile, 'utf8')) as ConflictRecord[];
    } else {
      this.conflicts = buildSeedConflicts();
    }

    if (fs.existsSync(this.sessionsFile)) {
      const arr = JSON.parse(fs.readFileSync(this.sessionsFile, 'utf8')) as SessionState[];
      const nowSec = Math.floor(Date.now() / 1000);
      for (const s of arr) {
        if (s.expiresAt >= nowSec) {
          this.sessions.set(s.conversationId, s);
        }
      }
    }
    this.persist();
  }

  private persist(): void {
    fs.writeFileSync(this.docsFile, JSON.stringify(this.docs, null, 2), 'utf8');
    fs.writeFileSync(this.factsFile, JSON.stringify(this.facts, null, 2), 'utf8');
    fs.writeFileSync(this.conflictsFile, JSON.stringify(this.conflicts, null, 2), 'utf8');
    fs.writeFileSync(
      this.sessionsFile,
      JSON.stringify([...this.sessions.values()], null, 2),
      'utf8',
    );
  }

  upsertDocument(incoming: CanonicalDocument): 'created' | 'unchanged' | 'updated_version' {
    const sameUrl = this.docs.filter((d) => d.canonical_url === incoming.canonical_url);
    if (sameUrl.length === 0) {
      this.docs.push(incoming);
      this.persist();
      return 'created';
    }
    const latest = sameUrl.reduce((a, b) => (a.version >= b.version ? a : b));
    if (latest.content_hash === incoming.content_hash) {
      latest.crawled_at = incoming.crawled_at;
      this.persist();
      return 'unchanged';
    }
    for (const d of sameUrl) {
      if (d.status === 'CURRENT') d.status = 'SUPERSEDED';
    }
    this.docs.push({
      ...incoming,
      version: latest.version + 1,
      doc_id: `${incoming.doc_id}-v${latest.version + 1}`,
      status: 'CURRENT',
    });
    this.persist();
    return 'updated_version';
  }

  listDocuments(includeSuperseded = false, requestedDate?: string | null): CanonicalDocument[] {
    if (requestedDate) {
      const byUrl = new Map<string, CanonicalDocument[]>();
      for (const doc of this.docs) {
        const list = byUrl.get(doc.canonical_url) ?? [];
        list.push(doc);
        byUrl.set(doc.canonical_url, list);
      }
      const selected: CanonicalDocument[] = [];
      for (const group of byUrl.values()) {
        const eligible = group
          .filter((d) => d.effective_date <= requestedDate)
          .sort(
            (a, b) =>
              b.effective_date.localeCompare(a.effective_date) || b.version - a.version,
          );
        if (eligible.length > 0) {
          selected.push(eligible[0]);
        } else {
          const cur = group.find((d) => d.status === 'CURRENT');
          if (cur) selected.push(cur);
        }
      }
      return selected;
    }
    return includeSuperseded ? [...this.docs] : this.docs.filter((d) => d.status === 'CURRENT');
  }

  listFacts(): StructuredFact[] {
    return [...this.facts];
  }

  listConflicts(): ConflictRecord[] {
    return [...this.conflicts];
  }

  countStaleDocuments(): number {
    const cutoff = Date.now() - this.crawlIntervalHours * 3600_000;
    let stale = 0;
    for (const doc of this.docs) {
      if (doc.status !== 'CURRENT') continue;
      const ms = Date.parse(doc.crawled_at);
      if (Number.isNaN(ms) || ms < cutoff) stale += 1;
    }
    return stale;
  }

  getCrawlStatus(): CrawlStatusResponse {
    return {
      ...this.lastCrawl,
      stale_documents: this.countStaleDocuments(),
      unresolved_conflicts: this.conflicts.length,
    };
  }

  refresh(options: {
    mode: 'seed_snapshot' | 'local_snapshot_dir';
    trigger: 'admin_manual' | 'scheduled_24h';
    snapshotDir?: string;
    maxUrls?: number;
  }): CrawlStatusResponse {
    const started = new Date();
    const jobId = `crawl-${crypto.randomBytes(4).toString('hex')}`;

    if (options.mode === 'seed_snapshot') {
      const seedDocs = buildSeedDocuments();
      for (const doc of seedDocs) {
        this.upsertDocument(doc);
      }
      const finished = new Date();
      this.lastCrawl = {
        job_id: jobId,
        status: 'COMPLETED',
        trigger: options.trigger,
        started_at: started.toISOString(),
        finished_at: finished.toISOString(),
        last_successful_update: finished.toISOString(),
        next_scheduled_refresh: new Date(
          finished.getTime() + this.crawlIntervalHours * 3600_000,
        ).toISOString(),
        urls_discovered: seedDocs.length,
        urls_indexed: seedDocs.length,
        urls_skipped_excluded: 0,
        redirects_resolved: 0,
        duplicates_collapsed: 0,
        stale_documents: this.countStaleDocuments(),
        unresolved_conflicts: this.conflicts.length,
        failures: [],
      };
      return this.getCrawlStatus();
    }

    if (!options.snapshotDir || !fs.existsSync(options.snapshotDir)) {
      throw new Error(`Snapshot directory does not exist: ${options.snapshotDir ?? '(empty)'}`);
    }

    const htmlFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(html?|txt)$/i.test(entry.name)) htmlFiles.push(full);
      }
    };
    walk(options.snapshotDir);

    const capped = htmlFiles.slice(0, options.maxUrls ?? 5000);
    const seenHashes = new Set<string>();
    const failures: CrawlFailure[] = [];
    let indexed = 0;
    let duplicates = 0;

    for (const filePath of capped) {
      const rel = path.relative(options.snapshotDir, filePath).replaceAll('\\', '/');
      const syntheticUrl = `https://www.au.bank.in/${rel}`;
      try {
        const raw = fs.readFileSync(filePath, 'utf8');
        const { title, cleanText } = stripHtml(raw);
        if (cleanText.length < 20) continue;
        const hash = crypto.createHash('sha256').update(cleanText, 'utf8').digest('hex');
        if (seenHashes.has(hash)) {
          duplicates += 1;
          continue;
        }
        seenHashes.add(hash);
        const today = new Date().toISOString().slice(0, 10);
        this.upsertDocument({
          doc_id: `snap-${crypto.createHash('md5').update(syntheticUrl).digest('hex').slice(0, 10)}`,
          url: syntheticUrl,
          canonical_url: syntheticUrl,
          title,
          category: 'Product pages',
          content_type: 'html',
          language: 'EN',
          published_at: today,
          effective_date: today,
          crawled_at: new Date().toISOString(),
          content_hash: hash,
          version: 1,
          status: 'CURRENT',
          clean_text: cleanText.slice(0, 12000),
          tables: [],
          product_tags: [],
        });
        indexed += 1;
      } catch (err) {
        failures.push({
          url: syntheticUrl,
          error: err instanceof Error ? err.message : String(err),
          timestamp: new Date().toISOString(),
        });
      }
    }

    const finished = new Date();
    this.lastCrawl = {
      job_id: jobId,
      status: failures.length > 0 ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED',
      trigger: options.trigger,
      started_at: started.toISOString(),
      finished_at: finished.toISOString(),
      last_successful_update:
        indexed > 0 ? finished.toISOString() : this.lastCrawl.last_successful_update,
      next_scheduled_refresh: new Date(
        finished.getTime() + this.crawlIntervalHours * 3600_000,
      ).toISOString(),
      urls_discovered: capped.length,
      urls_indexed: indexed,
      urls_skipped_excluded: 0,
      redirects_resolved: 0,
      duplicates_collapsed: duplicates,
      stale_documents: this.countStaleDocuments(),
      unresolved_conflicts: this.conflicts.length,
      failures,
    };
    return this.getCrawlStatus();
  }

  getSession(conversationId: string): SessionState {
    const nowSec = Math.floor(Date.now() / 1000);
    for (const [id, s] of this.sessions.entries()) {
      if (s.expiresAt < nowSec) this.sessions.delete(id);
    }
    return (
      this.sessions.get(conversationId) ?? {
        conversationId,
        lastCategory: '',
        lastProductTags: [],
        lastTopicSummary: '',
        turns: [],
        expiresAt: nowSec + this.sessionTtlSeconds,
      }
    );
  }

  saveSession(state: SessionState): void {
    state.expiresAt = Math.floor(Date.now() / 1000) + this.sessionTtlSeconds;
    state.turns = state.turns.slice(-10);
    this.sessions.set(state.conversationId, state);
    this.persist();
  }

  deleteSession(conversationId: string): void {
    this.sessions.delete(conversationId);
    this.persist();
  }
}
