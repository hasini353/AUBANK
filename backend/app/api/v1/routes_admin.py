"""Administrator control, crawl refresh, conflict inspection, config rollback & telemetry routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException

from app.core.container import AppContainer, get_container
from app.models.schemas import (
    CanonicalDocument,
    ConfigRollbackRequest,
    ConflictRecord,
    CrawlRefreshRequest,
    CrawlStatusResponse,
    StructuredFact,
)

router = APIRouter(prefix="/admin", tags=["admin"])


def require_admin(
    x_admin_token: str | None = Header(default=None),
    container: AppContainer = Depends(get_container),
) -> None:
    expected = container.settings.admin_api_token
    if expected and x_admin_token != expected:
        raise HTTPException(status_code=401, detail="Invalid or missing X-Admin-Token header.")


@router.get("/crawl/status", response_model=CrawlStatusResponse)
async def get_crawl_status(
    container: AppContainer = Depends(get_container),
) -> CrawlStatusResponse:
    return container.ingestion.get_status()


@router.post("/crawl/refresh", response_model=CrawlStatusResponse)
async def trigger_crawl_refresh(
    payload: CrawlRefreshRequest,
    _: None = Depends(require_admin),
    container: AppContainer = Depends(get_container),
) -> CrawlStatusResponse:
    try:
        status = await container.ingestion.run_refresh(
            mode=payload.mode,
            trigger="admin_manual",
            sitemap_url=payload.sitemap_url,
            snapshot_dir=payload.snapshot_dir,
            max_urls=payload.max_urls,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    container.orchestrator.refresh_index()
    return status


@router.get("/documents", response_model=list[CanonicalDocument])
async def list_documents(
    include_superseded: bool = False,
    container: AppContainer = Depends(get_container),
) -> list[CanonicalDocument]:
    return container.doc_store.list_documents(include_superseded=include_superseded)


@router.get("/facts", response_model=list[StructuredFact])
async def list_facts(
    requested_date: str | None = None,
    container: AppContainer = Depends(get_container),
) -> list[StructuredFact]:
    return container.facts_engine.list_facts(requested_date=requested_date)


@router.get("/conflicts", response_model=list[ConflictRecord])
async def list_conflicts(
    container: AppContainer = Depends(get_container),
) -> list[ConflictRecord]:
    return container.doc_store.list_conflicts()


@router.get("/metrics")
async def get_metrics(
    container: AppContainer = Depends(get_container),
) -> dict[str, object]:
    return {
        "environment": container.settings.app_env,
        "llm_provider": container.settings.llm_provider,
        "config_version": container.active_config_version,
        "documents_current": len(container.doc_store.list_documents(include_superseded=False)),
        "documents_total_versions": len(container.doc_store.list_documents(include_superseded=True)),
        "telemetry": container.metrics.snapshot(),
    }


@router.get("/config")
async def get_config_state(
    container: AppContainer = Depends(get_container),
) -> dict[str, object]:
    return {
        "active_config_version": container.active_config_version,
        "api_version": container.settings.api_version,
        "max_output_tokens": container.settings.max_output_tokens,
        "crawl_interval_hours": container.settings.crawl_interval_hours,
        "allowed_domains": container.settings.allowed_domain_list,
        "history": container.config_history,
    }


@router.post("/config/rollback")
async def rollback_config(
    payload: ConfigRollbackRequest,
    _: None = Depends(require_admin),
    container: AppContainer = Depends(get_container),
) -> dict[str, object]:
    known = {item["version"] for item in container.config_history}
    if payload.target_version not in known:
        raise HTTPException(status_code=404, detail="Target configuration version not found.")
    container.active_config_version = payload.target_version
    container.config_history.append(
        {"version": payload.target_version, "note": f"Rollback: {payload.reason}"}
    )
    return {
        "status": "rolled_back",
        "active_config_version": container.active_config_version,
        "history": container.config_history,
    }
