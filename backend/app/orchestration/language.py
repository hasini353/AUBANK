"""Multilingual language detection (EN / HI / Hinglish) and typo/colloquial query normalizer."""

from __future__ import annotations

import re

from app.models.schemas import SupportedLanguage

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

HINGLISH_MARKERS = frozenset({
    "kya", "hai", "hain", "kaise", "kholna", "khulwana", "khata", "bachat",
    "kitna", "kitni", "chahiye", "nahi", "mera", "meri", "mere", "byaj",
    "todna", "dastavez", "kagaz", "batao", "bataye", "bataiye", "karna",
    "kare", "milega", "lagta", "lagti", "ke", "liye", "mein", "me", "par",
    "se", "aur", "uska", "uski", "iska", "iski", "madad", "atka", "paisa",
    "rupay", "shulk", "samjhao", "samjhaiye", "kaunsa", "kaunsi",
})

TYPO_CORRECTIONS: dict[str, str] = {
    "savngs": "savings",
    "saving": "savings",
    "acount": "account",
    "acnt": "account",
    "documnts": "documents",
    "documnt": "documents",
    "documetns": "documents",
    "balnce": "balance",
    "balanc": "balance",
    "minimun": "minimum",
    "chargse": "charges",
    "chrges": "charges",
    "withdrwl": "withdrawal",
    "withdrawl": "withdrawal",
    "prematurely": "premature",
    "intrest": "interest",
    "interst": "interest",
    "credt": "credit",
    "depost": "deposit",
    "eligiblity": "eligibility",
    "eligibilty": "eligibility",
    "zenithplus": "zenith+",
}

HINGLISH_TO_ENGLISH_GLOSS: dict[str, str] = {
    "khata": "savings account",
    "kholna": "open",
    "khulwana": "open",
    "bachat": "savings",
    "byaj": "interest rate",
    "dastavez": "documents kyc",
    "kagaz": "documents kyc",
    "shulk": "charges fees",
    "todna": "premature withdrawal",
    "paisa": "balance money",
    "madad": "support help",
    "atka": "unable stuck",
    "tulna": "compare",
    "kaunsa": "which",
    "samjhao": "explain",
    "samjhaiye": "explain",
    "खाता": "savings account",
    "खोलना": "open",
    "दस्तावेज": "documents kyc",
    "शुल्क": "charges fees",
    "ब्याज": "interest rate",
    "मदद": "support help",
    "तुलना": "compare",
}


def detect_language(text: str) -> SupportedLanguage:
    """Detect whether the query is English, Hindi (Devanagari), or Hinglish."""
    if DEVANAGARI_RE.search(text):
        return "HI"

    words = set(re.findall(r"[a-z]+", text.lower()))
    hinglish_hits = len(words & HINGLISH_MARKERS)
    if hinglish_hits >= 2 or (hinglish_hits == 1 and len(words) <= 6):
        return "Hinglish"
    return "EN"


def normalize_for_retrieval(query: str) -> str:
    """Fix common spelling mistakes and append canonical English banking terms for Hinglish/Hindi."""
    raw_tokens = re.findall(r"[a-zA-Z0-9+\u0900-\u097F]+", query)
    normalized_parts: list[str] = []
    extra_concepts: list[str] = []

    for tok in raw_tokens:
        low = tok.lower()
        fixed = TYPO_CORRECTIONS.get(low, low)
        normalized_parts.append(fixed)
        if fixed in HINGLISH_TO_ENGLISH_GLOSS:
            extra_concepts.append(HINGLISH_TO_ENGLISH_GLOSS[fixed])

    combined = " ".join(normalized_parts + extra_concepts).strip()
    return combined or query
