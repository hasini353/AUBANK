"""Pluggable LLM providers: Local Grounded (zero-cost), AWS Bedrock On-Demand, and OpenAI-compatible."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import Protocol

import httpx

from app.knowledge.hybrid_retriever import RetrievalHit
from app.models.schemas import (
    AssistantSectionBlock,
    BankingCardHighlight,
    BankingInfoCardData,
    HeadingBlock,
    ListBlock,
    ParagraphBlock,
    StructuredFact,
    SupportedLanguage,
    TableBlock,
)

logger = logging.getLogger("au_compass.llm")


@dataclass
class LLMGenerationResult:
    blocks: list[AssistantSectionBlock]
    follow_up_questions: list[str]
    plain_text: str
    input_tokens: int
    output_tokens: int
    provider: str


class LLMProvider(Protocol):
    async def generate(
        self,
        *,
        query: str,
        language: SupportedLanguage,
        hits: list[RetrievalHit],
        facts: list[StructuredFact],
        is_personalized_advice: bool,
        has_conflict: bool,
    ) -> LLMGenerationResult: ...


def _language_intro(language: SupportedLanguage, title: str, personalized: bool) -> str:
    if language == "HI":
        base = f"AU Small Finance Bank की आधिकारिक जानकारी ({title}) के आधार पर:"
        if personalized:
            return (
                f"{base} यह सामान्य उत्पाद जानकारी है, व्यक्तिगत वित्तीय सलाह नहीं है। "
                "अपनी आवश्यकता और बैलेंस क्षमता के अनुसार नीचे दिए गए विकल्प देखें।"
            )
        return base
    if language == "Hinglish":
        base = f"AU Small Finance Bank ki official jaankari ({title}) ke hisaab se:"
        if personalized:
            return (
                f"{base} Yeh general product information hai, personalised financial advice nahi hai. "
                "Apni zaroorat aur balance preference ke hisaab se options compare karein."
            )
        return base
    if personalized:
        return (
            f"Based on official AU Small Finance Bank documentation ({title}) — "
            "note that this is general product information rather than personalised financial advice:"
        )
    return f"Based on verified AU Small Finance Bank public documentation ({title}):"


def _default_follow_ups(language: SupportedLanguage, category: str) -> list[str]:
    if language == "HI":
        return [
            "इसके लिए कौन से दस्तावेज़ (KYC) आवश्यक हैं?",
            "नवीनतम सेवा शुल्क (Schedule of Charges) कहाँ देखें?",
        ]
    if language == "Hinglish":
        return [
            "Iske liye kaun-kaun se KYC documents chahiye?",
            "Latest service charges aur minimum balance rules kya hain?",
        ]
    if "Credit Card" in category:
        return [
            "Compare AU Zenith+ and AU LIT credit cards",
            "Where can I verify the official Credit Card MITC charges?",
        ]
    if "Service Fees" in category:
        return [
            "What are the savings account minimum balance requirements?",
            "What are NEFT, RTGS and IMPS transaction limits?",
        ]
    return [
        "What documents are required to open an AU savings account?",
        "Where can I find the latest Schedule of Charges?",
    ]


class LocalGroundedLLMProvider:
    """Zero-cost deterministic synthesis strictly grounded in retrieved passages & facts."""

    async def generate(
        self,
        *,
        query: str,
        language: SupportedLanguage,
        hits: list[RetrievalHit],
        facts: list[StructuredFact],
        is_personalized_advice: bool,
        has_conflict: bool,
    ) -> LLMGenerationResult:
        top_doc = hits[0].document
        blocks: list[AssistantSectionBlock] = [
            ParagraphBlock(
                text=_language_intro(language, top_doc.title, is_personalized_advice)
            )
        ]

        # Synthesize concise grounded summary from top 2 passages
        summary_bullets: list[str] = []
        for hit in hits[:2]:
            summary_bullets.append(
                f"{hit.matched_snippet} (Effective: {hit.document.effective_date})"
            )

        if summary_bullets:
            blocks.append(
                HeadingBlock(
                    text=(
                        "मुख्य बिंदु (आधिकारिक स्रोत से)"
                        if language == "HI"
                        else "Key Verified Details"
                    )
                )
            )
            blocks.append(ListBlock(ordered=False, items=summary_bullets))

        # Include structured facts as evidence cards when available
        if facts:
            cards: list[BankingInfoCardData] = []
            for f in facts[:3]:
                cards.append(
                    BankingInfoCardData(
                        id=f.fact_id,
                        title=f"{f.product_name} — {f.metric_name}",
                        category=f.category,
                        summary=f.metric_value,
                        highlights=[
                            BankingCardHighlight(
                                label="Effective Date", value=f.effective_date
                            ),
                            BankingCardHighlight(
                                label="Condition",
                                value=f.conditions or "See official schedule",
                            ),
                        ],
                    )
                )
            blocks.append(CardsBlock(items=cards))

        # Include structured comparison/schedule table from top document if present
        for tbl in top_doc.tables[:1]:
            headers = [str(h) for h in tbl.get("headers", [])]  # type: ignore[union-attr]
            rows = [
                [str(c) for c in row]  # type: ignore[union-attr]
                for row in tbl.get("rows", [])  # type: ignore[union-attr]
            ]
            if headers and rows:
                blocks.append(
                    TableBlock(
                        caption=str(tbl.get("caption") or top_doc.title),
                        headers=headers,
                        rows=rows,
                    )
                )

        if has_conflict:
            blocks.append(
                ParagraphBlock(
                    text=(
                        "Notice: An active source discrepancy was detected on a related tariff notice. "
                        "Conflicting figures are not blended—please confirm the exact applicable tariff "
                        "on the official Service Fees & Charges page before transacting."
                    )
                )
            )

        plain_text = " ".join(summary_bullets + [f.metric_value for f in facts[:3]])
        follow_ups = _default_follow_ups(language, top_doc.category)

        return LLMGenerationResult(
            blocks=blocks,
            follow_up_questions=follow_ups,
            plain_text=plain_text,
            input_tokens=max(1, len(query.split()) * 2 + len(plain_text.split())),
            output_tokens=max(1, len(plain_text.split())),
            provider="local_grounded",
        )


class BedrockLLMProvider:
    """AWS Bedrock On-Demand Converse provider with max_tokens cap and optional Guardrails."""

    def __init__(
        self,
        *,
        region: str,
        model_id: str,
        max_tokens: int = 512,
        guardrail_id: str = "",
        guardrail_version: str = "DRAFT",
    ) -> None:
        self._region = region
        self._model_id = model_id
        self._max_tokens = max_tokens
        self._guardrail_id = guardrail_id
        self._guardrail_version = guardrail_version
        self._fallback = LocalGroundedLLMProvider()

    async def generate(
        self,
        *,
        query: str,
        language: SupportedLanguage,
        hits: list[RetrievalHit],
        facts: list[StructuredFact],
        is_personalized_advice: bool,
        has_conflict: bool,
    ) -> LLMGenerationResult:
        try:
            import boto3  # type: ignore[import-untyped]

            client = boto3.client("bedrock-runtime", region_name=self._region)
            evidence_lines = [
                f"[DOC {i+1}] Title: {h.document.title} | URL: {h.document.canonical_url} | "
                f"Effective: {h.document.effective_date}\nContent: {h.document.clean_text[:1200]}"
                for i, h in enumerate(hits[:4])
            ]
            fact_lines = [
                f"[FACT] {f.product_name} | {f.metric_name}: {f.metric_value} "
                f"(Effective {f.effective_date}, Source: {f.source_url})"
                for f in facts[:5]
            ]

            system_prompt = (
                "You are AU Compass, a banking discovery assistant for AU Small Finance Bank. "
                "Answer ONLY using the provided evidence documents and validated facts. "
                "Never invent interest rates, fees, slabs, or commitments. "
                "Never collect credentials or claim to execute transactions. "
                f"Respond concisely in {language}."
            )
            user_content = (
                f"Customer Question: {query}\n\n"
                f"Evidence:\n{chr(10).join(evidence_lines)}\n\n"
                f"Validated Facts:\n{chr(10).join(fact_lines) or 'None'}"
            )

            kwargs: dict[str, object] = {
                "modelId": self._model_id,
                "system": [{"text": system_prompt}],
                "messages": [{"role": "user", "content": [{"text": user_content}]}],
                "inferenceConfig": {"maxTokens": self._max_tokens, "temperature": 0.1},
            }
            if self._guardrail_id:
                kwargs["guardrailConfig"] = {
                    "guardrailIdentifier": self._guardrail_id,
                    "guardrailVersion": self._guardrail_version,
                }

            resp = client.converse(**kwargs)
            output_text = resp["output"]["message"]["content"][0]["text"]
            usage = resp.get("usage", {})
            in_tok = int(usage.get("inputTokens", 0))
            out_tok = int(usage.get("outputTokens", 0))

            return LLMGenerationResult(
                blocks=[ParagraphBlock(text=output_text)],
                follow_up_questions=_default_follow_ups(language, hits[0].document.category),
                plain_text=output_text,
                input_tokens=in_tok,
                output_tokens=out_tok,
                provider="bedrock",
            )
        except Exception as exc:
            logger.warning("Bedrock call failed, falling back to local_grounded: %s", exc)
            return await self._fallback.generate(
                query=query,
                language=language,
                hits=hits,
                facts=facts,
                is_personalized_advice=is_personalized_advice,
                has_conflict=has_conflict,
            )


class OpenAICompatibleLLMProvider:
    """Optional OpenAI / Ollama Chat Completions provider with strict grounding & token cap."""

    def __init__(
        self,
        *,
        api_key: str,
        base_url: str,
        model: str,
        max_tokens: int = 512,
    ) -> None:
        self._api_key = api_key
        self._base_url = base_url.rstrip("/")
        self._model = model
        self._max_tokens = max_tokens
        self._fallback = LocalGroundedLLMProvider()

    async def generate(
        self,
        *,
        query: str,
        language: SupportedLanguage,
        hits: list[RetrievalHit],
        facts: list[StructuredFact],
        is_personalized_advice: bool,
        has_conflict: bool,
    ) -> LLMGenerationResult:
        if not self._api_key:
            return await self._fallback.generate(
                query=query,
                language=language,
                hits=hits,
                facts=facts,
                is_personalized_advice=is_personalized_advice,
                has_conflict=has_conflict,
            )

        evidence_text = "\n".join(
            f"- {h.document.title} ({h.document.canonical_url}, effective {h.document.effective_date}): {h.matched_snippet}"
            for h in hits[:4]
        )
        facts_text = "\n".join(
            f"- {f.product_name} | {f.metric_name}: {f.metric_value} (effective {f.effective_date})"
            for f in facts[:4]
        )
        messages = [
            {
                "role": "system",
                "content": (
                    "You are AU Compass for AU Small Finance Bank. Answer strictly from the provided "
                    f"official sources and validated facts in {language}. Do not invent numbers or claim transactions."
                ),
            },
            {
                "role": "user",
                "content": f"Question: {query}\n\nSources:\n{evidence_text}\n\nFacts:\n{facts_text}",
            },
        ]
        try:
            async with httpx.AsyncClient(timeout=12.0) as client:
                resp = await client.post(
                    f"{self._base_url}/chat/completions",
                    headers={"Authorization": f"Bearer {self._api_key}"},
                    json={
                        "model": self._model,
                        "messages": messages,
                        "max_tokens": self._max_tokens,
                        "temperature": 0.1,
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                text = data["choices"][0]["message"]["content"]
                usage = data.get("usage", {})
                return LLMGenerationResult(
                    blocks=[ParagraphBlock(text=text)],
                    follow_up_questions=_default_follow_ups(language, hits[0].document.category),
                    plain_text=text,
                    input_tokens=int(usage.get("prompt_tokens", 0)),
                    output_tokens=int(usage.get("completion_tokens", 0)),
                    provider="openai",
                )
        except Exception as exc:
            logger.warning("OpenAI-compatible call failed, falling back: %s", exc)
            return await self._fallback.generate(
                query=query,
                language=language,
                hits=hits,
                facts=facts,
                is_personalized_advice=is_personalized_advice,
                has_conflict=has_conflict,
            )
