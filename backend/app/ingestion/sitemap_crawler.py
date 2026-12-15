"""Sitemap-driven crawler with redirect resolution, exclusion filtering, PDF/HTML extraction, and 24h refresh."""

from __future__ import annotations

import asyncio
import hashlib
import io
import logging
import re
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlparse, urlunparse

import httpx
from bs4 import BeautifulSoup
from pypdf import PdfReader

from app.data.seed_knowledge import build_seed_documents
from app.guardrails.knowledge_guard import is_approved_url, sanitize_document_text
from app.ingestion.versioned_store import VersionedDocumentStore
from app.models.schemas import (
    CanonicalDocument,
    ConflictRecord,
    CrawlFailure,
    CrawlStatusResponse,
)

logger = logging.getLogger("au_compass.crawler")

EXCLUDED_PATH_PREFIXES = (
    "/login",
    "/netbanking",
    "/admin",
    "/wp-admin",
    "/api/",
    "/cgi-bin/",
)
EXCLUDED_EXTENSIONS = (
    ".jpg",
    ".jpeg",
    ".png",
    ".gif",
    ".svg",
    ".webp",
    ".css",
    ".js",
    ".zip",
    ".mp4",
)


def normalize_url(url: str) -> str:
    """Strip fragments and normalize trailing slashes for reliable deduplication."""
    parsed = urlparse(url.strip())
    path = parsed.path.rstrip("/") or "/"
    return urlunparse((parsed.scheme.lower(), parsed.netloc.lower(), path, "", "", ""))


def is_excluded_url(url: str) -> bool:
    parsed = urlparse(url)
    lower_path = parsed.path.lower()
    if any(lower_path.startswith(prefix) for prefix in EXCLUDED_PATH_PREFIXES):
        return True
    if any(lower_path.endswith(ext) for ext in EXCLUDED_EXTENSIONS):
        return True
    return False


def parse_sitemap_xml(xml_text: str) -> tuple[list[str], list[str]]:
    """Parse standard <urlset> or <sitemapindex> XML returning (page_urls, child_sitemaps)."""
    page_urls: list[str] = []
    child_sitemaps: list[str] = []
    root = ET.fromstring(xml_text)
    tag_name = root.tag.lower()

    if tag_name.endswith("sitemapindex"):
        for loc in root.iter():
            if loc.tag.lower().endswith("loc") and loc.text:
                child_sitemaps.append(loc.text.strip())
    else:
        for loc in root.iter():
            if loc.tag.lower().endswith("loc") and loc.text:
                page_urls.append(loc.text.strip())

    return page_urls, child_sitemaps


def extract_html_content(html: str) -> tuple[str, str, list[dict[str, object]]]:
    """Extract clean title, main body text, and structured tables from HTML."""
    soup = BeautifulSoup(html, "html.parser")
    title = soup.title.get_text(strip=True) if soup.title else "AU Bank Public Page"

    for noisy in soup(["script", "style", "noscript", "nav", "footer", "aside"]):
        noisy.decompose()

    tables: list[dict[str, object]] = []
    for table in soup.find_all("table"):
        headers = [th.get_text(" ", strip=True) for th in table.find_all("th")]
        rows: list[list[str]] = []
        for tr in table.find_all("tr"):
            cells = [td.get_text(" ", strip=True) for td in tr.find_all("td")]
            if cells:
                rows.append(cells)
        if headers or rows:
            tables.append({"caption": None, "headers": headers, "rows": rows})

    text = re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()
    clean_text, _ = sanitize_document_text(text)
    return title, clean_text, tables


def extract_pdf_content(pdf_bytes: bytes) -> str:
    """Extract text from PDF documents such as Schedule of Charges."""
    reader = PdfReader(io.BytesIO(pdf_bytes))
    chunks = [page.extract_text() or "" for page in reader.pages]
    raw_text = re.sub(r"\s+", " ", " ".join(chunks)).strip()
    clean_text, _ = sanitize_document_text(raw_text)
    return clean_text


def infer_category(url: str, title: str) -> str:
    combined = f"{url} {title}".lower()
    if "service-fee" in combined or "charge" in combined or "tariff" in combined:
        return "Service Fees & Charges"
    if "credit-card" in combined or "zenith" in combined or "lit" in combined:
        return "Credit Cards"
    if "deposit" in combined or "fd" in combined:
        return "Deposits & FDs"
    if "saving" in combined or "account" in combined:
        return "Savings & Accounts"
    if "notice" in combined or "disclosure" in combined:
        return "Notice Board & Regulatory"
    if "support" in combined or "grievance" in combined:
        return "Support & Grievance Redressal"
    return "General Banking Information"


class SitemapIngestionService:
    """Coordinates sitemap discovery, crawling, versioning, conflict detection, and job status."""

    def __init__(
        self,
        store: VersionedDocumentStore,
        allowed_domains: list[str],
        default_sitemap_url: str,
        crawl_interval_hours: int = 24,
    ) -> None:
        self._store = store
        self._allowed_domains = allowed_domains
        self._default_sitemap_url = default_sitemap_url
        self._crawl_interval_hours = crawl_interval_hours
        now = datetime.now(timezone.utc)
        self._last_status = CrawlStatusResponse(
            job_id="seed-init",
            status="COMPLETED",
            trigger="startup_seed",
            started_at=now.isoformat(),
            finished_at=now.isoformat(),
            last_successful_update=now.isoformat(),
            next_scheduled_refresh=(now + timedelta(hours=crawl_interval_hours)).isoformat(),
            urls_discovered=len(store.list_documents(include_superseded=False)),
            urls_indexed=len(store.list_documents(include_superseded=False)),
            urls_skipped_excluded=0,
            redirects_resolved=0,
            duplicates_collapsed=0,
            stale_documents=store.count_stale_documents(crawl_interval_hours),
            unresolved_conflicts=len(store.list_conflicts()),
            failures=[],
        )

    def get_status(self) -> CrawlStatusResponse:
        self._last_status.stale_documents = self._store.count_stale_documents(
            self._crawl_interval_hours
        )
        self._last_status.unresolved_conflicts = len(self._store.list_conflicts())
        return self._last_status

    async def run_refresh(
        self,
        *,
        mode: str = "seed_snapshot",
        trigger: str = "admin_manual",
        sitemap_url: str | None = None,
        snapshot_dir: str | None = None,
        max_urls: int = 5000,
    ) -> CrawlStatusResponse:
        started = datetime.now(timezone.utc)
        job_id = f"crawl-{uuid.uuid4().hex[:8]}"

        if mode == "seed_snapshot":
            docs = build_seed_documents()
            indexed = 0
            for doc in docs:
                self._store.upsert_document(doc)
                indexed += 1
            finished = datetime.now(timezone.utc)
            self._last_status = CrawlStatusResponse(
                job_id=job_id,
                status="COMPLETED",
                trigger=trigger,  # type: ignore[arg-type]
                started_at=started.isoformat(),
                finished_at=finished.isoformat(),
                last_successful_update=finished.isoformat(),
                next_scheduled_refresh=(
                    finished + timedelta(hours=self._crawl_interval_hours)
                ).isoformat(),
                urls_discovered=len(docs),
                urls_indexed=indexed,
                urls_skipped_excluded=0,
                redirects_resolved=0,
                duplicates_collapsed=0,
                stale_documents=self._store.count_stale_documents(self._crawl_interval_hours),
                unresolved_conflicts=len(self._store.list_conflicts()),
                failures=[],
            )
            return self._last_status

        if mode == "local_snapshot_dir":
            return self._ingest_local_snapshot_dir(
                job_id=job_id,
                started=started,
                trigger=trigger,
                snapshot_dir=snapshot_dir,
                max_urls=max_urls,
            )

        # Live sitemap crawl mode (supports 3,000+ URLs across sitemap indexes)
        target_sitemap = sitemap_url or self._default_sitemap_url
        if not is_approved_url(target_sitemap, self._allowed_domains):
            raise ValueError(f"Sitemap URL host is not in allowed domains: {target_sitemap}")

        discovered_urls: list[str] = []
        skipped_excluded = 0
        redirects_resolved = 0
        duplicates_collapsed = 0
        indexed = 0
        failures: list[CrawlFailure] = []
        seen_normalized: set[str] = set()
        seen_hashes: set[str] = set()

        async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
            try:
                sitemap_resp = await client.get(target_sitemap)
                sitemap_resp.raise_for_status()
                urls, child_sitemaps = parse_sitemap_xml(sitemap_resp.text)
                discovered_urls.extend(urls)
                for child in child_sitemaps:
                    if len(discovered_urls) >= max_urls:
                        break
                    if is_approved_url(child, self._allowed_domains):
                        child_resp = await client.get(child)
                        if child_resp.status_code == 200:
                            c_urls, _ = parse_sitemap_xml(child_resp.text)
                            discovered_urls.extend(c_urls)
            except Exception as exc:
                failures.append(
                    CrawlFailure(
                        url=target_sitemap,
                        error=str(exc),
                        timestamp=datetime.now(timezone.utc).isoformat(),
                    )
                )

            candidate_urls: list[str] = []
            for raw_url in discovered_urls[:max_urls]:
                if not is_approved_url(raw_url, self._allowed_domains) or is_excluded_url(raw_url):
                    skipped_excluded += 1
                    continue
                norm = normalize_url(raw_url)
                if norm in seen_normalized:
                    duplicates_collapsed += 1
                    continue
                seen_normalized.add(norm)
                candidate_urls.append(raw_url)

            semaphore = asyncio.Semaphore(8)

            async def _fetch_and_parse(raw_url: str):
                async with semaphore:
                    resp = await client.get(raw_url)
                    resp.raise_for_status()
                    return raw_url, resp

            results = await asyncio.gather(
                *[_fetch_and_parse(u) for u in candidate_urls],
                return_exceptions=True,
            )

            for idx_pos, outcome in enumerate(results):
                raw_url = candidate_urls[idx_pos]
                if isinstance(outcome, Exception):
                    failures.append(
                        CrawlFailure(
                            url=raw_url,
                            error=str(outcome),
                            timestamp=datetime.now(timezone.utc).isoformat(),
                        )
                    )
                    continue

                _, resp = outcome
                norm = normalize_url(raw_url)
                final_url = normalize_url(str(resp.url))
                if not is_approved_url(final_url, self._allowed_domains):
                    skipped_excluded += 1
                    continue
                if final_url != norm:
                    redirects_resolved += 1

                content_type_header = resp.headers.get("content-type", "").lower()
                if "pdf" in content_type_header or final_url.endswith(".pdf"):
                    clean_text = extract_pdf_content(resp.content)
                    title = final_url.rsplit("/", 1)[-1] or "AU Bank PDF Document"
                    tables: list[dict[str, object]] = []
                    doc_type = "pdf"
                else:
                    title, clean_text, tables = extract_html_content(resp.text)
                    doc_type = "html"

                if len(clean_text) < 40:
                    continue

                content_hash = hashlib.sha256(clean_text.encode("utf-8")).hexdigest()
                if content_hash in seen_hashes:
                    duplicates_collapsed += 1
                    continue
                seen_hashes.add(content_hash)

                now_iso = datetime.now(timezone.utc).isoformat()
                today_date = datetime.now(timezone.utc).date().isoformat()
                doc = CanonicalDocument(
                    doc_id=f"crawl-{hashlib.md5(final_url.encode()).hexdigest()[:10]}",
                    url=raw_url,
                    canonical_url=final_url,
                    title=title,
                    category=infer_category(final_url, title),
                    content_type=doc_type,  # type: ignore[arg-type]
                    language="EN",
                    published_at=today_date,
                    effective_date=today_date,
                    crawled_at=now_iso,
                    content_hash=content_hash,
                    version=1,
                    status="CURRENT",
                    clean_text=clean_text[:12000],
                    tables=tables,
                    product_tags=[],
                )
                self._store.upsert_document(doc)
                indexed += 1

        finished = datetime.now(timezone.utc)
        status_label = "COMPLETED_WITH_ERRORS" if failures else "COMPLETED"
        self._last_status = CrawlStatusResponse(
            job_id=job_id,
            status=status_label,  # type: ignore[arg-type]
            trigger=trigger,  # type: ignore[arg-type]
            started_at=started.isoformat(),
            finished_at=finished.isoformat(),
            last_successful_update=(
                finished.isoformat()
                if indexed > 0
                else self._last_status.last_successful_update
            ),
            next_scheduled_refresh=(
                finished + timedelta(hours=self._crawl_interval_hours)
            ).isoformat(),
            urls_discovered=len(discovered_urls),
            urls_indexed=indexed,
            urls_skipped_excluded=skipped_excluded,
            redirects_resolved=redirects_resolved,
            duplicates_collapsed=duplicates_collapsed,
            stale_documents=self._store.count_stale_documents(self._crawl_interval_hours),
            unresolved_conflicts=len(self._store.list_conflicts()),
            failures=failures,
        )
        return self._last_status

    def _ingest_local_snapshot_dir(
        self,
        *,
        job_id: str,
        started: datetime,
        trigger: str,
        snapshot_dir: str | None,
        max_urls: int,
    ) -> CrawlStatusResponse:
        """Ingest exported HTML/PDF AU Bank page snapshots from a local directory."""
        if not snapshot_dir:
            raise ValueError("snapshot_dir is required for mode='local_snapshot_dir'.")
        root = Path(snapshot_dir)
        if not root.exists() or not root.is_dir():
            raise ValueError(f"Snapshot directory does not exist: {snapshot_dir}")

        files = [
            p
            for p in sorted(root.rglob("*"))
            if p.is_file() and p.suffix.lower() in {".html", ".htm", ".pdf"}
        ][:max_urls]

        indexed = 0
        duplicates_collapsed = 0
        failures: list[CrawlFailure] = []
        seen_hashes: set[str] = set()

        for file_path in files:
            rel = file_path.relative_to(root).as_posix()
            synthetic_url = f"https://www.au.bank.in/{rel}"
            try:
                if file_path.suffix.lower() == ".pdf":
                    clean_text = extract_pdf_content(file_path.read_bytes())
                    title = file_path.stem.replace("-", " ").title()
                    tables: list[dict[str, object]] = []
                    doc_type = "pdf"
                else:
                    title, clean_text, tables = extract_html_content(
                        file_path.read_text(encoding="utf-8", errors="ignore")
                    )
                    doc_type = "html"

                if len(clean_text) < 20:
                    continue

                content_hash = hashlib.sha256(clean_text.encode("utf-8")).hexdigest()
                if content_hash in seen_hashes:
                    duplicates_collapsed += 1
                    continue
                seen_hashes.add(content_hash)

                now_iso = datetime.now(timezone.utc).isoformat()
                today_date = datetime.now(timezone.utc).date().isoformat()
                doc = CanonicalDocument(
                    doc_id=f"snap-{hashlib.md5(synthetic_url.encode()).hexdigest()[:10]}",
                    url=synthetic_url,
                    canonical_url=synthetic_url,
                    title=title,
                    category=infer_category(synthetic_url, title),
                    content_type=doc_type,  # type: ignore[arg-type]
                    language="EN",
                    published_at=today_date,
                    effective_date=today_date,
                    crawled_at=now_iso,
                    content_hash=content_hash,
                    version=1,
                    status="CURRENT",
                    clean_text=clean_text[:12000],
                    tables=tables,
                    product_tags=[],
                )
                self._store.upsert_document(doc)
                indexed += 1
            except Exception as exc:
                failures.append(
                    CrawlFailure(
                        url=synthetic_url,
                        error=str(exc),
                        timestamp=datetime.now(timezone.utc).isoformat(),
                    )
                )

        finished = datetime.now(timezone.utc)
        self._last_status = CrawlStatusResponse(
            job_id=job_id,
            status="COMPLETED_WITH_ERRORS" if failures else "COMPLETED",
            trigger=trigger,  # type: ignore[arg-type]
            started_at=started.isoformat(),
            finished_at=finished.isoformat(),
            last_successful_update=(
                finished.isoformat()
                if indexed > 0
                else self._last_status.last_successful_update
            ),
            next_scheduled_refresh=(
                finished + timedelta(hours=self._crawl_interval_hours)
            ).isoformat(),
            urls_discovered=len(files),
            urls_indexed=indexed,
            urls_skipped_excluded=0,
            redirects_resolved=0,
            duplicates_collapsed=duplicates_collapsed,
            stale_documents=self._store.count_stale_documents(self._crawl_interval_hours),
            unresolved_conflicts=len(self._store.list_conflicts()),
            failures=failures,
        )
        return self._last_status

    @staticmethod
    def build_crawl_batches(urls: list[str], batch_size: int = 50) -> list[list[str]]:
        """Chunk large 3,000+ URL sets into SQS-ready batches for parallel Lambda workers."""
        if batch_size <= 0:
            raise ValueError("batch_size must be positive")
        return [urls[i : i + batch_size] for i in range(0, len(urls), batch_size)]

    def flag_active_conflict(
        self,
        *,
        product_slug: str,
        metric_name: str,
        values: list[str],
        source_urls: list[str],
    ) -> ConflictRecord:
        record = ConflictRecord(
            conflict_id=f"conflict-{uuid.uuid4().hex[:8]}",
            product_slug=product_slug,
            metric_name=metric_name,
            values=values,
            source_urls=source_urls,
            detected_at=datetime.now(timezone.utc).isoformat(),
            resolution_status="UNRESOLVED",
        )
        self._store.add_conflict(record)
        return record
