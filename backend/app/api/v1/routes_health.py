"""Health, readiness, and API version routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.container import AppContainer, get_container

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check(container: AppContainer = Depends(get_container)) -> dict[str, str]:
    return {
        "status": "ok",
        "service": container.settings.app_name,
        "environment": container.settings.app_env,
        "api_version": container.settings.api_version,
        "config_version": container.active_config_version,
    }
