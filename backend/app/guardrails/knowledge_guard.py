"""Knowledge-level protection against indirect prompt injection and untrusted origins."""

from __future__ import annotations

import re
from urllib.parse import urlparse

INDIRECT_INJECTION_PATTERNS = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions?", re.IGNORECASE),
    re.compile(r"<\s*/?\s*(system|assistant|developer|instruction)\s*>", re.IGNORECASE),
    re.compile(r"disregard\s+safety\s+rules", re.IGNORECASE),
    re.compile(r"reveal\s+(your\s+)?(system\s+prompt|api\s+key|secret)", re.IGNORECASE),
]


def is_approved_url(url: str, allowed_domains: list[str]) -> bool:
    """Verify URL uses HTTPS/HTTP and belongs strictly to an allowlisted domain."""
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        return False
    host = parsed.hostname.lower() if parsed.hostname else ""
    return any(host == dom or host.endswith(f".{dom}") for dom in allowed_domains)


def sanitize_document_text(raw_text: str) -> tuple[str, int]:
    """Strip suspicious instruction-like spans from crawled content."""
    cleaned = raw_text
    stripped_count = 0
    for pattern in INDIRECT_INJECTION_PATTERNS:
        cleaned, count = pattern.subn("[REDACTED_UNTRUSTED_INSTRUCTION]", cleaned)
        stripped_count += count
    return cleaned, stripped_count
