"""Evidence, effective-date, conflict, and citation verification gate."""

from __future__ import annotations

import re

from app.knowledge.hybrid_retriever import RetrievalHit
from app.models.schemas import (
    ConflictRecord,
    SourceCitation,
    StructuredFact,
    VerificationSummary,
)

NUMERIC_TOKEN_RE = re.compile(r"(?:₹\s?\d[\d,]*(?:\.\d+)?|\b\d+(?:\.\d+)?%)")


def build_citations(hits: list[RetrievalHit]) -> list[SourceCitation]:
    """Convert retrieval hits into clickable, versioned source citations."""
    citations: list[SourceCitation] = []
    seen_urls: set[str] = set()
    for hit in hits:
        doc = hit.document
        if doc.canonical_url in seen_urls:
            continue
        seen_urls.add(doc.canonical_url)
        citations.append(
            SourceCitation(
                doc_id=doc.doc_id,
                title=doc.title,
                url=doc.canonical_url,
                category=doc.category,
                effective_date=doc.effective_date,
                version=doc.version,
                status=doc.status,
                snippet=hit.matched_snippet,
                relevance_score=hit.score,
            )
        )
    return citations


def find_relevant_conflicts(
    hits: list[RetrievalHit],
    conflicts: list[ConflictRecord],
) -> list[ConflictRecord]:
    hit_urls = {h.document.canonical_url for h in hits}
    matched: list[ConflictRecord] = []
    for conflict in conflicts:
        if conflict.resolution_status == "UNRESOLVED" and (
            hit_urls & set(conflict.source_urls)
        ):
            matched.append(conflict)
    return matched


def verify_response_grounding(
    *,
    generated_text: str,
    hits: list[RetrievalHit],
    facts: list[StructuredFact],
    conflicts: list[ConflictRecord],
    guardrail_flags: list[str],
) -> VerificationSummary:
    """Verify every material numeric claim and citation against retrieved evidence."""
    if not hits:
        return VerificationSummary(
            grounded=False,
            evidence_score=0.0,
            claims_checked=0,
            claims_supported=0,
            has_conflict_warning=False,
            guardrail_flags=guardrail_flags,
        )

    evidence_corpus = " ".join(
        [h.document.clean_text for h in hits]
        + [f"{f.metric_name} {f.metric_value}" for f in facts]
    ).lower()

    numeric_claims = NUMERIC_TOKEN_RE.findall(generated_text)
    supported_numbers = sum(
        1 for num in numeric_claims if num.lower().replace(" ", "") in evidence_corpus.replace(" ", "")
    )

    claims_checked = max(1, len(numeric_claims) + min(len(hits), 2))
    claims_supported = supported_numbers + min(len(hits), 2)
    matched_conflicts = find_relevant_conflicts(hits, conflicts)

    top_score = round(hits[0].score, 4)
    grounded = top_score > 0.0 and (supported_numbers == len(numeric_claims))

    conflict_details = (
        "; ".join(f"{c.metric_name} ({' vs '.join(c.values)})" for c in matched_conflicts)
        if matched_conflicts
        else None
    )

    return VerificationSummary(
        grounded=grounded,
        evidence_score=top_score,
        claims_checked=claims_checked,
        claims_supported=claims_supported,
        has_conflict_warning=bool(matched_conflicts),
        conflict_details=conflict_details,
        guardrail_flags=guardrail_flags,
    )
