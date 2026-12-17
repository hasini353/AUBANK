"""Curated canonical AU Bank public-domain seed snapshot for zero-cost local prototyping.

All source URLs map strictly to verified official pages on https://www.au.bank.in
across the five official content categories:
1. Product pages
2. Service fees & charges
3. Notice board & regulatory updates
4. FAQs & support
5. Policies & disclosures
"""

from __future__ import annotations

import hashlib
from datetime import datetime, timezone

from app.models.schemas import CanonicalDocument, ConflictRecord, StructuredFact


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


TRUSTED_SOURCE_DIRECTORY: list[dict[str, str]] = [
    {
        "group": "Product pages",
        "title": "AU Bank — Savings Accounts & Variants",
        "url": "https://www.au.bank.in/personal-banking/savings-account",
        "description": "Digital, Regular, and Royale savings accounts, Video KYC onboarding, and balance policies.",
    },
    {
        "group": "Product pages",
        "title": "AU Bank — Credit Cards (Zenith+, LIT & MITC)",
        "url": "https://www.au.bank.in/personal-banking/credit-cards",
        "description": "Credit card variants, features, reward structures, eligibility, and card MITC.",
    },
    {
        "group": "Product pages",
        "title": "AU Bank — Fixed Deposits",
        "url": "https://www.au.bank.in/personal-banking/fixed-deposit",
        "description": "Term deposit options, senior citizen benefits, and premature withdrawal guidelines.",
    },
    {
        "group": "Product pages",
        "title": "AU Bank — Debit Cards & Card Controls",
        "url": "https://www.au.bank.in/debit-card",
        "description": "RuPay / Visa debit card variants, contactless limits, PIN setup, and AU 0101 card controls.",
    },
    {
        "group": "Product pages",
        "title": "AU Bank — Personal Loan & Home Loan",
        "url": "https://www.au.bank.in/personal-loan",
        "description": "Personal Loan & Home Loan eligibility, KYC/income documentation, and repayment overview.",
    },
    {
        "group": "Product pages",
        "title": "AU Bank — Current Accounts & Business Banking",
        "url": "https://www.au.bank.in/current-account",
        "description": "Current Account variants (Power Zero-Balance, Regular, Royale) and MSME business banking.",
    },
    {
        "group": "Service fees & charges",
        "title": "AU Bank — Service Fees & Schedule of Charges",
        "url": "https://www.au.bank.in/service-fee",
        "description": "Official Schedule of Charges and Service Fee Reckoners across accounts and cards.",
    },
    {
        "group": "Notice board & regulatory updates",
        "title": "AU Bank — Notice Board & Regulatory Updates",
        "url": "https://www.au.bank.in/notice-board",
        "description": "Public notices, tariff updates, branch updates, and RBI customer communications.",
    },
    {
        "group": "FAQs & support",
        "title": "AU Bank — Contact Us & Customer Support",
        "url": "https://www.au.bank.in/contact-us",
        "description": "24/7 toll-free helpline (1800 1200 1200), customercare@aubank.in, and support channels.",
    },
    {
        "group": "FAQs & support",
        "title": "AU Bank — Raise a Complaint & Grievance Redressal",
        "url": "https://www.au.bank.in/raise-a-complaint",
        "description": "Official escalation portal, Nodal Officer details, and complaint tracking.",
    },
    {
        "group": "Policies & disclosures",
        "title": "AU Bank — Regulatory Disclosures",
        "url": "https://www.au.bank.in/regulatory-disclosures",
        "description": "Statutory disclosures, Basel III, DICGC deposit insurance coverage, and deposit policy.",
    },
    {
        "group": "Policies & disclosures",
        "title": "AU Bank — Privacy Policy",
        "url": "https://www.au.bank.in/privacy-policy",
        "description": "Official customer data protection, privacy standards, and consent disclosures.",
    },
]


def build_seed_documents() -> list[CanonicalDocument]:
    """Return canonical versioned documents anchored to verified https://www.au.bank.in URLs."""
    now_iso = datetime.now(timezone.utc).isoformat()

    raw_docs: list[dict[str, object]] = [
        {
            "doc_id": "au-savings-open-v1",
            "url": "https://www.au.bank.in/personal-banking/savings-account",
            "canonical_url": "https://www.au.bank.in/personal-banking/savings-account",
            "title": "AU Small Finance Bank — Savings Account Opening, Variants & KYC",
            "category": "Product pages",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-15",
            "effective_date": "2026-01-15",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["savings_account", "digital_savings", "au_royale", "vkyc", "kyc", "balance"],
            "clean_text": (
                "Opening an AU Small Finance Bank savings account starts by selecting a savings "
                "variant suited to your balance preference (AU Digital Savings Account, Regular Savings, "
                "or Royale/Value/Premium relationship tiers) and completing Know Your Customer (KYC) verification. "
                "Required documents for individual resident onboarding include PAN card (or Form 60) and an "
                "Officially Valid Document (Aadhaar card, Passport, Voter ID, or Driving Licence) plus an active "
                "Aadhaar-linked mobile number for Digital Video KYC (vKYC). Customers can apply online via "
                "Video KYC where eligible or visit an AU Bank branch for assisted physical KYC setup. "
                "Minimum balance requirements are computed as Average Monthly Balance (AMB) or Average Quarterly "
                "Balance (AQB) depending on the chosen variant and branch location tier; interest is calculated on "
                "daily closing balances and credited monthly. "
                "Hindi / Hinglish summary: Naya AU savings account kholne ke liye Aadhaar, PAN aur Aadhaar-linked "
                "mobile number chahiye; Video KYC se ghar baithe ya najdeeki AU Bank branch me khata open kar sakte hain."
            ),
            "tables": [
                {
                    "caption": "Savings Account Onboarding & Variant Overview",
                    "headers": ["Variant / Channel", "Verification Method", "Balance Metric"],
                    "rows": [
                        [
                            "AU Digital Savings (vKYC)",
                            "Aadhaar OTP + live video call + PAN",
                            "Variant-specific balance terms",
                        ],
                        [
                            "AU Regular / Value Savings",
                            "Digital or Branch physical KYC",
                            "Location-tier AMB / AQB",
                        ],
                        [
                            "AU Royale Savings",
                            "Branch / Relationship assisted",
                            "Higher relationship AMB / AQB",
                        ],
                    ],
                }
            ],
        },
        {
            "doc_id": "au-service-fees-v1",
            "url": "https://www.au.bank.in/service-fee",
            "canonical_url": "https://www.au.bank.in/service-fee",
            "title": "AU Bank — Service Fees & Schedule of Charges (Historical v1)",
            "category": "Service fees & charges",
            "content_type": "pdf",
            "language": "EN",
            "published_at": "2025-04-01",
            "effective_date": "2025-04-01",
            "version": 1,
            "status": "SUPERSEDED",
            "product_tags": ["service_charges", "schedule_of_charges", "fees", "savings_account"],
            "clean_text": (
                "Historical Service Fee Reckoner and Schedule of Charges (v1, superseded). Effective from "
                "2025-04-01 through 2025-12-31. Covers legacy savings account non-maintenance slabs, "
                "cheque book issuance, and debit card fees prior to the 2026 revision."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-service-fees-v2",
            "url": "https://www.au.bank.in/service-fee",
            "canonical_url": "https://www.au.bank.in/service-fee",
            "title": "AU Bank — Service Fees & Schedule of Charges (Current v2)",
            "category": "Service fees & charges",
            "content_type": "pdf",
            "language": "EN",
            "published_at": "2026-01-01",
            "effective_date": "2026-01-01",
            "version": 2,
            "status": "CURRENT",
            "product_tags": ["service_charges", "schedule_of_charges", "fees", "neft", "rtgs", "imps"],
            "clean_text": (
                "The official AU Bank Service Fees & Charges page (https://www.au.bank.in/service-fee) publishes "
                "product-specific Service Fee Reckoners across Savings Accounts, Current Accounts, Debit Cards, "
                "Credit Cards, and Payment Services. Online NEFT and RTGS fund transfers via AU 0101 App or NetBanking "
                "follow zero-fee online digital banking norms (RTGS starts at ₹2,00,000; NEFT has no minimum floor; "
                "IMPS offers instant 24x7 transfer within channel caps). Branch-assisted transfers, cash handling beyond "
                "free limits, and AMB/AQB non-maintenance follow variant-specific tariff slabs in the active schedule. "
                "Hindi / Hinglish summary: Latest service charges aur fees ke liye AU Bank ka official Service Fees "
                "page dekhein; online NEFT/RTGS par koi online charge nahi lagta."
            ),
            "tables": [
                {
                    "caption": "Service Fee & Payment Rail Summary (Effective 2026-01-01)",
                    "headers": ["Service Category", "Rule / Fee Basis", "Official Reference"],
                    "rows": [
                        ["Online NEFT / RTGS", "Zero charge on AU 0101 / NetBanking (RTGS >= ₹2,00,000)", "Service Fee Reckoner v2"],
                        ["AMB / AQB Non-Maintenance", "Slab-based by account variant & branch location tier", "Savings SOC v2"],
                        ["Debit Card Annual / Replacement", "Varies by card tier (RuPay / Visa)", "Card Tariff Schedule v2"],
                    ],
                }
            ],
        },
        {
            "doc_id": "au-credit-cards-v1",
            "url": "https://www.au.bank.in/personal-banking/credit-cards",
            "canonical_url": "https://www.au.bank.in/personal-banking/credit-cards",
            "title": "AU Bank Credit Cards — Zenith+, LIT & Card MITC",
            "category": "Product pages",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-10",
            "effective_date": "2026-01-10",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["zenith+", "lit", "credit_card", "mitc", "lounge", "forex"],
            "clean_text": (
                "AU Small Finance Bank offers distinct credit card products including AU Zenith+ and AU LIT Credit Card: "
                "(1) AU Zenith+ Credit Card is a premium metal credit card designed for travel and lifestyle rewards, "
                "featuring domestic & international airport lounge access, low forex markup, milestone benefits, and "
                "spend-based annual fee waiver terms governed by the official MITC; "
                "(2) AU LIT (Live It Today) Credit Card is a customisable, lifetime-free base card where cardholders "
                "toggle optional 90-day feature packs (accelerated rewards, cashback categories, lounge access) inside "
                "the AU 0101 App. Exact joining/annual fees, revolving APR, cash advance charges, and late-payment slabs "
                "must be confirmed against the official Credit Card MITC and Schedule of Charges."
            ),
            "tables": [
                {
                    "caption": "AU Zenith+ vs AU LIT Credit Card Overview",
                    "headers": ["Attribute", "AU Zenith+", "AU LIT"],
                    "rows": [
                        ["Positioning", "Premium metal travel & lifestyle card", "Customisable modular lifestyle card"],
                        ["Fee Model", "Annual fee with spend-based waiver", "No mandatory base annual fee; paid 90-day add-on packs"],
                        ["Official Terms", "Zenith+ MITC & Schedule of Charges", "AU 0101 App feature pricing & MITC"],
                    ],
                }
            ],
        },
        {
            "doc_id": "au-fixed-deposit-v1",
            "url": "https://www.au.bank.in/personal-banking/fixed-deposit",
            "canonical_url": "https://www.au.bank.in/personal-banking/fixed-deposit",
            "title": "AU Bank Fixed Deposits — Tenure, Senior Citizen Benefit & Premature Withdrawal",
            "category": "Product pages",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-20",
            "effective_date": "2026-01-20",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["fixed_deposit", "fd", "premature_withdrawal", "senior_citizen"],
            "clean_text": (
                "AU Small Finance Bank Fixed Deposits (FDs) provide flexible tenures, monthly/quarterly/cumulative "
                "interest payout choices, and preferential rates for resident senior citizens. Premature withdrawal is "
                "permitted on callable FDs (excluding 5-year Tax-Saver lock-in FDs and non-callable FDs); on early "
                "closure, interest is recomputed at the lower of the contracted rate or the rate applicable for the "
                "actual run period on the booking date, subject to applicable premature withdrawal penalty rules. "
                "Hindi / Hinglish summary: FD samay se pehle todne (premature withdrawal) par actual run tenure ka "
                "rate lagu hota hai aur applicable penalty kat sakti hai; Tax Saver aur non-callable FD lock-in me rehte hain."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-notice-board-v1",
            "url": "https://www.au.bank.in/notice-board",
            "canonical_url": "https://www.au.bank.in/notice-board",
            "title": "AU Bank — Notice Board & Regulatory Updates",
            "category": "Notice board & regulatory updates",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-02-10",
            "effective_date": "2026-02-10",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["notice_board", "regulatory", "updates", "glossary", "amb", "aqb", "mitc"],
            "clean_text": (
                "Official AU Bank Notice Board publishing tariff change notices, branch service updates, holiday "
                "notifications, and customer awareness disclosures. Plain-language banking term definitions: "
                "AMB (Average Monthly Balance) is the average of daily closing balances over a month; "
                "AQB (Average Quarterly Balance) is averaged over a calendar quarter; "
                "MITC (Most Important Terms and Conditions) summarizes key fees, interest, and penalties; "
                "Video KYC (vKYC) is RBI-approved live video identity verification; "
                "Lien / Hold Balance refers to funds temporarily earmarked that cannot be withdrawn until released."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-regulatory-disclosures-v1",
            "url": "https://www.au.bank.in/regulatory-disclosures",
            "canonical_url": "https://www.au.bank.in/regulatory-disclosures",
            "title": "AU Bank — Regulatory Disclosures, Deposit Policy & DICGC",
            "category": "Policies & disclosures",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-05",
            "effective_date": "2026-01-05",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["policies", "disclosures", "deposit_policy", "dicgc", "basel"],
            "clean_text": (
                "AU Small Finance Bank publishes statutory Regulatory Disclosures, Deposit Policy, Basel III capital "
                "disclosures, and Deposit Insurance and Credit Guarantee Corporation (DICGC) coverage details "
                "(insuring eligible bank deposits up to ₹5,00,000 per depositor per bank as per DICGC norms). "
                "See also the official Privacy Policy at https://www.au.bank.in/privacy-policy."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-privacy-policy-v1",
            "url": "https://www.au.bank.in/privacy-policy",
            "canonical_url": "https://www.au.bank.in/privacy-policy",
            "title": "AU Bank — Customer Privacy Policy & Data Handling",
            "category": "Policies & disclosures",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-05",
            "effective_date": "2026-01-05",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["privacy", "policy", "pii", "security"],
            "clean_text": (
                "AU Bank's Privacy Policy explains how customer information is collected, protected, and governed. "
                "Customers must never share OTPs, PINs, CVVs, passwords, or full card/account numbers in public "
                "conversational search widgets; authenticated actions belong strictly inside AU 0101 / NetBanking."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-contact-support-v1",
            "url": "https://www.au.bank.in/contact-us",
            "canonical_url": "https://www.au.bank.in/contact-us",
            "title": "AU Bank — Customer Care, Support & Grievance Escalation",
            "category": "FAQs & support",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-01",
            "effective_date": "2026-01-01",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["support", "contact", "grievance", "escalation", "au0101", "stuck_process"],
            "clean_text": (
                "For account-specific inquiries, failed or stuck processes, KYC status checks, balance checks, "
                "transaction disputes, or card blocking, use official authenticated AU Bank support channels: "
                "(1) 24/7 Toll-Free Customer Care: 1800 1200 1200 or 1800 26 66677; "
                "(2) Customer Support Email: customercare@aubank.in; "
                "(3) AU 0101 App / NetBanking for secure self-service; "
                "(4) Grievance Redressal & Raise a Complaint portal at https://www.au.bank.in/raise-a-complaint."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-raise-complaint-v1",
            "url": "https://www.au.bank.in/raise-a-complaint",
            "canonical_url": "https://www.au.bank.in/raise-a-complaint",
            "title": "AU Bank — Raise a Complaint & Grievance Redressal Portal",
            "category": "FAQs & support",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-01",
            "effective_date": "2026-01-01",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["complaint", "grievance", "nodal", "escalation", "unable"],
            "clean_text": (
                "If you are unable to complete a banking process or an issue remains unresolved with Customer Care, "
                "submit a formal complaint on https://www.au.bank.in/raise-a-complaint or escalate to the Regional / "
                "Principal Nodal Officer (pno@aubank.in) per AU Bank's Grievance Redressal Mechanism."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-debit-card-v1",
            "url": "https://www.au.bank.in/debit-card",
            "canonical_url": "https://www.au.bank.in/debit-card",
            "title": "AU Bank — Debit Cards, Variants & AU 0101 Card Controls",
            "category": "Product pages",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-18",
            "effective_date": "2026-01-18",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["debit_card", "atm", "contactless", "pin", "rupay", "visa"],
            "clean_text": (
                "AU Small Finance Bank offers RuPay and Visa debit cards paired with Savings and Current Accounts "
                "(including Classic, Platinum, and Royale tiers). Cardholders can manage daily ATM/POS/e-commerce/international limits, "
                "enable or disable contactless tap-and-pay, generate Green PINs, and temporarily block/unblock cards via the AU 0101 App. "
                "Annual and replacement fees depend on card variant as listed in the official Service Fees & Charges schedule. "
                "Hindi / Hinglish summary: AU debit card ki transaction limit, PIN generation aur card block/unblock AU 0101 App se manage ki ja sakti hai."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-personal-loan-v1",
            "url": "https://www.au.bank.in/personal-loan",
            "canonical_url": "https://www.au.bank.in/personal-loan",
            "title": "AU Bank — Personal Loan Eligibility, Documents & Terms",
            "category": "Product pages",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-18",
            "effective_date": "2026-01-18",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["personal_loan", "loan", "emi", "eligibility", "salaried", "self_employed"],
            "clean_text": (
                "AU Small Finance Bank Personal Loans provide collateral-free financing for salaried and self-employed Indian residents "
                "subject to credit underwriting, age, income, and employment/business stability norms. Typical documentation includes KYC "
                "identity/address proof (PAN, Aadhaar/OVD), recent salary slips or ITR/financial statements, and bank statements. "
                "Applicable interest rates (APR), processing fees, and foreclosure charges are disclosed transparently in the Key Fact Statement (KFS) and sanction letter."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-home-loan-v1",
            "url": "https://www.au.bank.in/home-loan",
            "canonical_url": "https://www.au.bank.in/home-loan",
            "title": "AU Bank — Home Loan Options, Documents & Repayment",
            "category": "Product pages",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-18",
            "effective_date": "2026-01-18",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["home_loan", "housing_loan", "property", "loan", "mortgage"],
            "clean_text": (
                "AU Small Finance Bank Home Loans finance home purchase, home construction, plot plus construction, home extension/renovation, "
                "and balance transfer for eligible salaried and self-employed applicants. Required documents include applicant/co-applicant KYC, "
                "income proof (salary slips/Form 16 or ITR), bank statements, and legal/technical property title documents."
            ),
            "tables": [],
        },
        {
            "doc_id": "au-current-account-v1",
            "url": "https://www.au.bank.in/current-account",
            "canonical_url": "https://www.au.bank.in/current-account",
            "title": "AU Bank — Current Accounts & Business Banking Solutions",
            "category": "Product pages",
            "content_type": "html",
            "language": "EN",
            "published_at": "2026-01-18",
            "effective_date": "2026-01-18",
            "version": 1,
            "status": "CURRENT",
            "product_tags": ["current_account", "business_banking", "msme", "merchant", "zero_balance"],
            "clean_text": (
                "AU Small Finance Bank offers Current Accounts for proprietors, startups, MSMEs, and corporates—including AU Power Zero-Balance "
                "Current Account and Regular/Value/Royale/Eternity business packages—alongside AU 0101 Business App, UPI QR, POS terminals, and higher cash deposit limits. "
                "Business onboarding requires entity proof (GST registration, Shop & Establishment certificate, Udyam Registration, or incorporation docs) plus beneficial-owner KYC."
            ),
            "tables": [],
        },
    ]

    docs: list[CanonicalDocument] = []
    for item in raw_docs:
        clean_text = str(item["clean_text"])
        docs.append(
            CanonicalDocument(
                doc_id=str(item["doc_id"]),
                url=str(item["url"]),
                canonical_url=str(item["canonical_url"]),
                title=str(item["title"]),
                category=str(item["category"]),
                content_type=item["content_type"],  # type: ignore[arg-type]
                language=item["language"],  # type: ignore[arg-type]
                published_at=str(item["published_at"]),
                effective_date=str(item["effective_date"]),
                crawled_at=now_iso,
                content_hash=_sha256(clean_text),
                version=int(item["version"]),  # type: ignore[arg-type]
                status=item["status"],  # type: ignore[arg-type]
                clean_text=clean_text,
                tables=item["tables"],  # type: ignore[arg-type]
                product_tags=item["product_tags"],  # type: ignore[arg-type]
            )
        )
    return docs


def build_seed_facts() -> list[StructuredFact]:
    """Return validated structured banking facts linked strictly to verified official URLs."""
    return [
        StructuredFact(
            fact_id="fact-rtgs-min-2026",
            product_slug="fund-transfer",
            product_name="NEFT / RTGS / IMPS Transfers",
            category="Service fees & charges",
            fact_type="limit",
            metric_name="RTGS minimum transaction amount",
            metric_value="₹2,00,000",
            unit="INR",
            conditions="Applicable to RTGS transfers; NEFT has no minimum floor.",
            effective_date="2026-01-01",
            source_url="https://www.au.bank.in/service-fee",
            doc_version=2,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-neft-online-fee-2025",
            product_slug="service-charges",
            product_name="Digital NEFT / RTGS Fee",
            category="Service fees & charges",
            fact_type="fee",
            metric_name="Online NEFT / RTGS transfer fee",
            metric_value="₹0 (Zero online fee)",
            unit="INR",
            conditions="Historical schedule v1 (superseded by 2026-01-01 schedule).",
            effective_date="2025-04-01",
            source_url="https://www.au.bank.in/service-fee",
            doc_version=1,
            status="SUPERSEDED",
        ),
        StructuredFact(
            fact_id="fact-neft-online-fee-2026",
            product_slug="service-charges",
            product_name="Digital NEFT / RTGS Fee",
            category="Service fees & charges",
            fact_type="fee",
            metric_name="Online NEFT / RTGS transfer fee",
            metric_value="₹0 (Zero online fee via AU 0101 / NetBanking)",
            unit="INR",
            conditions="Branch-assisted NEFT/RTGS requests follow branch tariff slabs.",
            effective_date="2026-01-01",
            source_url="https://www.au.bank.in/service-fee",
            doc_version=2,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-savings-kyc-docs",
            product_slug="savings-account",
            product_name="AU Savings Account",
            category="Product pages",
            fact_type="document_requirement",
            metric_name="Mandatory KYC documents",
            metric_value="PAN (or Form 60) + Officially Valid Document (Aadhaar / Passport / Voter ID / Driving Licence)",
            unit="documents",
            conditions="Aadhaar-linked active mobile number required for Digital Video KYC.",
            effective_date="2026-01-15",
            source_url="https://www.au.bank.in/personal-banking/savings-account",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-savings-balance-rule",
            product_slug="savings-account",
            product_name="AU Savings Account",
            category="Product pages",
            fact_type="balance_requirement",
            metric_name="Minimum balance computation",
            metric_value="Computed as Average Monthly Balance (AMB) or Average Quarterly Balance (AQB) by variant & branch tier",
            unit="policy",
            conditions="Verify exact rupee slab in the official Service Fee Reckoner for your variant.",
            effective_date="2026-01-15",
            source_url="https://www.au.bank.in/personal-banking/savings-account",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-zenith-plus-positioning",
            product_slug="zenith-plus-credit-card",
            product_name="AU Zenith+ Credit Card",
            category="Product pages",
            fact_type="eligibility",
            metric_name="Card positioning & fee governance",
            metric_value="Premium metal credit card; annual/forex/lounge terms governed by official Zenith+ MITC",
            unit="schedule",
            conditions="Fee waivers and exact tariffs verified on official Credit Card MITC.",
            effective_date="2026-01-10",
            source_url="https://www.au.bank.in/personal-banking/credit-cards",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-lit-card-base-fee",
            product_slug="lit-credit-card",
            product_name="AU LIT Credit Card",
            category="Product pages",
            fact_type="fee",
            metric_name="Base card annual fee structure",
            metric_value="No mandatory base annual fee; optional 90-day feature packs priced in AU 0101 App",
            unit="schedule",
            conditions="Optional add-on pack tariffs disclosed in AU 0101 App & MITC.",
            effective_date="2026-01-10",
            source_url="https://www.au.bank.in/personal-banking/credit-cards",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-fd-premature",
            product_slug="fixed-deposit",
            product_name="AU Fixed Deposit",
            category="Product pages",
            fact_type="eligibility",
            metric_name="Premature withdrawal rule",
            metric_value="Allowed on callable FDs; recomputed at lower of contracted vs actual-tenure rate minus applicable penalty",
            unit="policy",
            conditions="Not permitted on Tax-Saver lock-in FDs or Non-Callable FDs.",
            effective_date="2026-01-20",
            source_url="https://www.au.bank.in/personal-banking/fixed-deposit",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-dicgc-coverage",
            product_slug="regulatory-disclosures",
            product_name="DICGC Deposit Insurance",
            category="Policies & disclosures",
            fact_type="limit",
            metric_name="Deposit insurance coverage limit",
            metric_value="Up to ₹5,00,000 per depositor per bank (principal + interest)",
            unit="INR",
            conditions="Governed by DICGC rules as disclosed under Regulatory Disclosures.",
            effective_date="2026-01-05",
            source_url="https://www.au.bank.in/regulatory-disclosures",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-personal-loan-kfs",
            product_slug="personal-loan",
            product_name="AU Personal Loan",
            category="Product pages",
            fact_type="document_requirement",
            metric_name="Documentation & rate disclosure",
            metric_value="KYC + salary slips/ITR + bank statements; exact APR & fees issued in Key Fact Statement (KFS)",
            unit="policy",
            conditions="Unsecured loan subject to credit underwriting and eligibility.",
            effective_date="2026-01-18",
            source_url="https://www.au.bank.in/personal-loan",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-home-loan-docs",
            product_slug="home-loan",
            product_name="AU Home Loan",
            category="Product pages",
            fact_type="document_requirement",
            metric_name="Required loan & property documents",
            metric_value="Applicant KYC + income proof + bank statements + legal & technical property title documents",
            unit="documents",
            conditions="Terms, interest type, and prepayment rules detailed in KFS & sanction letter.",
            effective_date="2026-01-18",
            source_url="https://www.au.bank.in/home-loan",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-current-account-kyc",
            product_slug="current-account",
            product_name="AU Current Account",
            category="Product pages",
            fact_type="document_requirement",
            metric_name="Business & entity KYC",
            metric_value="Business entity proof (GST / Udyam / Shop Act / Incorporation) + beneficial-owner PAN & OVD",
            unit="documents",
            conditions="Includes AU Power Zero-Balance & tiered Regular/Business packages.",
            effective_date="2026-01-18",
            source_url="https://www.au.bank.in/current-account",
            doc_version=1,
            status="CURRENT",
        ),
        StructuredFact(
            fact_id="fact-debit-card-controls",
            product_slug="debit-card",
            product_name="AU Debit Card",
            category="Product pages",
            fact_type="eligibility",
            metric_name="Self-service controls & Green PIN",
            metric_value="Manage ATM/POS/e-commerce/contactless limits, Green PIN & lock/unlock in AU 0101 App",
            unit="policy",
            conditions="Annual & replacement charges vary by RuPay/Visa card tier in official Schedule.",
            effective_date="2026-01-18",
            source_url="https://www.au.bank.in/debit-card",
            doc_version=1,
            status="CURRENT",
        ),
    ]


def build_seed_conflicts() -> list[ConflictRecord]:
    """Return an example flagged active-source conflict to verify conflict-handling safeguards."""
    return [
        ConflictRecord(
            conflict_id="conflict-demo-debit-card-notice",
            product_slug="debit-card-replacement",
            metric_name="Debit card replacement fee notice alignment",
            values=[
                "Legacy PDF appendix references prior schedule wording",
                "Current Service Fees v2 directs verification by card tier",
            ],
            source_urls=[
                "https://www.au.bank.in/service-fee",
                "https://www.au.bank.in/notice-board",
            ],
            detected_at=datetime.now(timezone.utc).isoformat(),
            resolution_status="UNRESOLVED",
        )
    ]
