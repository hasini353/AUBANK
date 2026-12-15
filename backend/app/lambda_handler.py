"""AWS Lambda entrypoints for API Gateway (Mangum) and EventBridge 24h Crawl Refresh."""

from __future__ import annotations

import asyncio
from typing import Any

from mangum import Mangum

from app.core.container import get_container
from app.main import app

api_handler = Mangum(app, lifespan="off")


def crawl_handler(event: dict[str, Any], context: Any) -> dict[str, Any]:
    """Scheduled EventBridge / SQS / Step Functions handler for 24h sitemap refresh."""
    container = get_container()
    mode = str(event.get("mode", "live_sitemap"))
    max_urls = int(event.get("max_urls", 5000))
    status = asyncio.run(
        container.ingestion.run_refresh(
            mode=mode,
            trigger="scheduled_24h",
            sitemap_url=event.get("sitemap_url"),
            snapshot_dir=event.get("snapshot_dir"),
            max_urls=max_urls,
        )
    )
    container.orchestrator.refresh_index()
    return status.model_dump()
