import re
import uuid
from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from rapidfuzz import fuzz
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import FollowUp, InteractionEvent, Participant, RefinedLead, VisitorSession

CATEGORY_SEGMENT_MAP: Dict[str, str] = {
    "Manufacturer": "Manufacturers",
    "Vendor": "Vendors",
    "Customer": "Customers",
    "Installer & AMC": "Installers & AMC",
    "Distributor": "Distributors",
    "Other": "Others",
}

PRESERVED_ACRONYMS = {
    "AMC",
    "PV",
    "EPC",
    "LLP",
    "PVT",
    "LTD",
    "DC",
    "AC",
    "KW",
    "MW",
    "GW",
    "EV",
    "LED",
    "UPS",
    "ISO",
    "MNRE",
    "AP",
    "TS",
    "MB",
    "B2B",
    "B2C",
    "M/S",
}

COMPANY_SUFFIX_NOISE = {"pvt", "private", "ltd", "limited", "llp", "co", "company", "inc", "m/s", "ms"}

STOPWORDS = {
    "and",
    "the",
    "for",
    "with",
    "of",
    "in",
    "to",
    "all",
    "solar",
    "services",
    "service",
    "solutions",
    "systems",
    "products",
}


def clean_whitespace(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = " ".join(str(value).strip().split())
    return cleaned if cleaned else None


def normalize_indian_mobile(mobile: Optional[str]) -> str:
    if not mobile:
        return ""
    digits = re.sub(r"\D+", "", str(mobile))
    if len(digits) == 10 and digits[0] in "6789":
        return f"+91{digits}"
    if len(digits) == 11 and digits.startswith("0") and digits[1] in "6789":
        return f"+91{digits[1:]}"
    if len(digits) == 12 and digits.startswith("91") and digits[2] in "6789":
        return f"+{digits}"
    return digits


def normalize_email(email: Optional[str]) -> Optional[str]:
    cleaned = clean_whitespace(email)
    return cleaned.lower() if cleaned else None


def conservative_title_case(value: Optional[str]) -> Optional[str]:
    """Conservatively standardize casing while preserving acronyms and uncertain tokens."""
    cleaned = clean_whitespace(value)
    if not cleaned:
        return None

    # Only adjust casing if string is all-lowercase or all-uppercase or clearly inconsistent
    words = cleaned.split(" ")
    normalized_words: List[str] = []
    for word in words:
        stripped_punct = word.strip(".,()[]{}/-")
        upper_token = stripped_punct.upper()
        if upper_token in PRESERVED_ACRONYMS:
            # Preserve acronym in uppercase while keeping surrounding punctuation
            idx = word.upper().find(upper_token)
            if idx != -1:
                rebuilt = word[:idx] + upper_token + word[idx + len(upper_token) :]
                normalized_words.append(rebuilt)
            else:
                normalized_words.append(upper_token)
        elif word.isupper() or word.islower():
            # Conservative title-casing for uniform-case inputs
            normalized_words.append(word[:1].upper() + word[1:].lower() if len(word) > 1 else word.upper())
        else:
            # Mixed-case (e.g., McSolar, iPower, SunPower) preserved conservatively
            normalized_words.append(word)
    return " ".join(normalized_words)


def map_business_segment(category: Optional[str]) -> str:
    if not category:
        return "Others"
    return CATEGORY_SEGMENT_MAP.get(category.strip(), "Others")


def _company_comparison_key(company: Optional[str]) -> str:
    if not company:
        return ""
    tokens = re.findall(r"[a-z0-9]+", company.lower())
    filtered = [t for t in tokens if t not in COMPANY_SUFFIX_NOISE]
    return " ".join(filtered) if filtered else " ".join(tokens)


def _company_similarity(key_a: str, key_b: str) -> float:
    if not key_a or not key_b:
        return 0.0
    token_score = float(fuzz.token_sort_ratio(key_a, key_b))
    compact_a = key_a.replace(" ", "")
    compact_b = key_b.replace(" ", "")
    compact_score = float(fuzz.ratio(compact_a, compact_b)) * (0.98 if compact_a == compact_b else 0.95)
    return round(max(token_score, compact_score), 2)


def refine_single_participant(participant: Participant) -> Dict[str, Any]:
    std_name = conservative_title_case(participant.full_name) or participant.full_name.strip()
    std_company = conservative_title_case(participant.company_name)
    std_category = map_business_segment(participant.category)
    std_business = clean_whitespace(participant.business)
    norm_mobile = normalize_indian_mobile(participant.mobile_number)
    norm_email = normalize_email(participant.email)
    std_location = conservative_title_case(participant.location) or participant.location.strip()

    quality_status = "clean"
    if participant.category != "Customer" and (not std_company or not std_business):
        quality_status = "incomplete"
    elif not norm_mobile or len(re.sub(r"\D+", "", norm_mobile)) < 10:
        quality_status = "needs_review"

    return {
        "standardized_name": std_name,
        "standardized_company": std_company,
        "standardized_category": std_category,
        "standardized_business": std_business,
        "normalized_mobile": norm_mobile,
        "normalized_email": norm_email,
        "standardized_location": std_location,
        "data_quality_status": quality_status,
    }


def upsert_initial_refined_lead(db: Session, participant: Participant) -> RefinedLead:
    """Immediately create or refresh a single refined lead on submission, checking duplicates."""
    refined_fields = refine_single_participant(participant)

    # Check existing leads for exact mobile/email or fuzzy company match
    existing_leads = db.scalars(
        select(RefinedLead).where(RefinedLead.participant_id != participant.id)
    ).all()

    dup_status = "unique"
    dup_group_id: Optional[str] = None
    matched_id: Optional[uuid.UUID] = None
    best_score: Optional[float] = None

    new_comp_key = _company_comparison_key(refined_fields["standardized_company"])

    for other in existing_leads:
        # 1. Exact duplicate check by normalized mobile or normalized email
        same_mobile = bool(
            refined_fields["normalized_mobile"]
            and other.normalized_mobile == refined_fields["normalized_mobile"]
        )
        same_email = bool(
            refined_fields["normalized_email"]
            and other.normalized_email
            and other.normalized_email == refined_fields["normalized_email"]
        )
        if same_mobile or same_email:
            dup_status = "exact_duplicate"
            matched_id = other.participant_id
            dup_group_id = other.duplicate_group_id or f"DUP-{str(other.participant_id)[:8].upper()}"
            best_score = 100.0
            if not other.duplicate_group_id:
                other.duplicate_group_id = dup_group_id
            break

        # 2. Fuzzy company name check using RapidFuzz (different representatives of same company flagged, never deleted)
        if new_comp_key and other.standardized_company:
            other_comp_key = _company_comparison_key(other.standardized_company)
            if other_comp_key:
                score = _company_similarity(new_comp_key, other_comp_key)
                if score >= 84.0 and (best_score is None or score > best_score):
                    dup_status = "potential_duplicate"
                    matched_id = other.participant_id
                    dup_group_id = other.duplicate_group_id or f"FUZ-{str(other.participant_id)[:8].upper()}"
                    best_score = round(score, 2)
                    if not other.duplicate_group_id:
                        other.duplicate_group_id = dup_group_id

    quality_status = refined_fields["data_quality_status"]
    if dup_status in ("exact_duplicate", "potential_duplicate") and quality_status == "clean":
        quality_status = "needs_review"

    existing_self = db.scalar(select(RefinedLead).where(RefinedLead.participant_id == participant.id))
    if existing_self:
        for k, v in refined_fields.items():
            setattr(existing_self, k, v)
        existing_self.data_quality_status = quality_status
        if existing_self.duplicate_status != "verified_distinct":
            existing_self.duplicate_status = dup_status
            existing_self.duplicate_group_id = dup_group_id
            existing_self.matched_participant_id = matched_id
            existing_self.similarity_score = best_score
        existing_self.processed_at = datetime.now(timezone.utc)
        return existing_self

    lead = RefinedLead(
        participant_id=participant.id,
        standardized_name=refined_fields["standardized_name"],
        standardized_company=refined_fields["standardized_company"],
        standardized_category=refined_fields["standardized_category"],
        standardized_business=refined_fields["standardized_business"],
        normalized_mobile=refined_fields["normalized_mobile"],
        normalized_email=refined_fields["normalized_email"],
        standardized_location=refined_fields["standardized_location"],
        duplicate_status=dup_status,
        duplicate_group_id=dup_group_id,
        matched_participant_id=matched_id,
        similarity_score=best_score,
        data_quality_status=quality_status,
        processed_at=datetime.now(timezone.utc),
    )
    db.add(lead)
    return lead


def run_refinement_pipeline(db: Session) -> Dict[str, Any]:
    """
    Full Pandas + RapidFuzz batch refinement pipeline over all participants.
    Preserves original submitted records, standardizes fields conservatively,
    detects exact and fuzzy duplicates without deleting or auto-merging uncertain records.
    """
    participants = db.scalars(select(Participant).order_by(Participant.submitted_at.asc())).all()
    if not participants:
        return {
            "total_processed": 0,
            "clean_count": 0,
            "exact_duplicates": 0,
            "potential_duplicates": 0,
            "verified_distinct": 0,
            "incomplete_count": 0,
            "processed_at": datetime.now(timezone.utc).isoformat(),
        }

    existing_refined_map: Dict[uuid.UUID, RefinedLead] = {
        rl.participant_id: rl for rl in db.scalars(select(RefinedLead)).all()
    }

    rows = []
    for p in participants:
        cleaned = refine_single_participant(p)
        rows.append(
            {
                "participant_id": p.id,
                "submitted_at": p.submitted_at,
                "category": p.category,
                **cleaned,
                "company_key": _company_comparison_key(cleaned["standardized_company"]),
            }
        )

    # Normalize and index rows via Pandas DataFrame, then iterate over typed records
    df = pd.DataFrame(rows)
    records: List[Dict[str, Any]] = df.to_dict(orient="records")  # type: ignore[assignment]

    # Track canonical first-seen record per normalized_mobile, normalized_email, and fuzzy company
    seen_mobiles: Dict[str, Tuple[uuid.UUID, str]] = {}
    seen_emails: Dict[str, Tuple[uuid.UUID, str]] = {}
    seen_companies: List[Tuple[uuid.UUID, str, str]] = []  # (participant_id, company_key, group_id)

    now = datetime.now(timezone.utc)
    counts = {"clean": 0, "exact": 0, "potential": 0, "verified_distinct": 0, "incomplete": 0}

    for row in records:
        pid: uuid.UUID = row["participant_id"]
        existing_rl = existing_refined_map.get(pid)
        was_verified_distinct = bool(existing_rl and existing_rl.duplicate_status == "verified_distinct")

        norm_mobile = str(row["normalized_mobile"] or "")
        raw_email = row["normalized_email"]
        norm_email: Optional[str] = str(raw_email) if raw_email else None
        comp_key = str(row["company_key"] or "")
        quality_status = str(row["data_quality_status"])
        std_name = str(row["standardized_name"])
        std_company: Optional[str] = str(row["standardized_company"]) if row["standardized_company"] else None
        std_category = str(row["standardized_category"])
        std_business: Optional[str] = str(row["standardized_business"]) if row["standardized_business"] else None
        std_location = str(row["standardized_location"])

        dup_status = "unique"
        dup_group_id: Optional[str] = None
        matched_pid: Optional[uuid.UUID] = None
        similarity: Optional[float] = None

        if was_verified_distinct:
            dup_status = "verified_distinct"
            counts["verified_distinct"] += 1
        else:
            if norm_mobile and norm_mobile in seen_mobiles:
                anchor_id, grp = seen_mobiles[norm_mobile]
                dup_status = "exact_duplicate"
                matched_pid = anchor_id
                dup_group_id = grp
                similarity = 100.0
                counts["exact"] += 1
            elif norm_email and norm_email in seen_emails:
                anchor_id, grp = seen_emails[norm_email]
                dup_status = "exact_duplicate"
                matched_pid = anchor_id
                dup_group_id = grp
                similarity = 100.0
                counts["exact"] += 1
            elif comp_key:
                best_match: Optional[Tuple[uuid.UUID, str, float]] = None
                for anchor_id, anchor_key, anchor_grp in seen_companies:
                    score = _company_similarity(comp_key, anchor_key)
                    if score >= 84.0 and (best_match is None or score > best_match[2]):
                        best_match = (anchor_id, anchor_grp, score)
                if best_match is not None:
                    dup_status = "potential_duplicate"
                    matched_pid, dup_group_id, similarity = best_match
                    counts["potential"] += 1

        if dup_status in ("exact_duplicate", "potential_duplicate") and quality_status == "clean":
            quality_status = "needs_review"

        if quality_status == "clean":
            counts["clean"] += 1
        elif quality_status == "incomplete":
            counts["incomplete"] += 1

        # Register first-seen anchors
        if norm_mobile and norm_mobile not in seen_mobiles:
            seen_mobiles[norm_mobile] = (pid, f"DUP-{str(pid)[:8].upper()}")
        if norm_email and norm_email not in seen_emails:
            seen_emails[norm_email] = (pid, f"DUP-{str(pid)[:8].upper()}")
        if comp_key and not any(c[0] == pid for c in seen_companies):
            seen_companies.append((pid, comp_key, dup_group_id or f"FUZ-{str(pid)[:8].upper()}"))

        if existing_rl:
            existing_rl.standardized_name = std_name
            existing_rl.standardized_company = std_company
            existing_rl.standardized_category = std_category
            existing_rl.standardized_business = std_business
            existing_rl.normalized_mobile = norm_mobile
            existing_rl.normalized_email = norm_email
            existing_rl.standardized_location = std_location
            existing_rl.duplicate_status = dup_status
            existing_rl.duplicate_group_id = dup_group_id
            existing_rl.matched_participant_id = matched_pid
            existing_rl.similarity_score = similarity
            existing_rl.data_quality_status = quality_status
            existing_rl.processed_at = now
        else:
            db.add(
                RefinedLead(
                    participant_id=pid,
                    standardized_name=std_name,
                    standardized_company=std_company,
                    standardized_category=std_category,
                    standardized_business=std_business,
                    normalized_mobile=norm_mobile,
                    normalized_email=norm_email,
                    standardized_location=std_location,
                    duplicate_status=dup_status,
                    duplicate_group_id=dup_group_id,
                    matched_participant_id=matched_pid,
                    similarity_score=similarity,
                    data_quality_status=quality_status,
                    processed_at=now,
                )
            )

    db.commit()
    return {
        "total_processed": int(len(df)),
        "clean_count": counts["clean"],
        "exact_duplicates": counts["exact"],
        "potential_duplicates": counts["potential"],
        "verified_distinct": counts["verified_distinct"],
        "incomplete_count": counts["incomplete"],
        "processed_at": now.isoformat(),
    }


def compute_analytics(db: Session) -> Dict[str, Any]:
    """Compute exploratory data analysis, clickstream funnel, and segmentation analytics using Pandas & NumPy."""
    sessions = db.scalars(select(VisitorSession)).all()
    events = db.scalars(select(InteractionEvent)).all()
    participants = db.scalars(select(Participant)).all()
    refined_leads = db.scalars(select(RefinedLead)).all()
    follow_ups = db.scalars(select(FollowUp)).all()

    total_unique_visitors = len(sessions)
    total_events = len(events)
    total_submissions = len(participants)

    # Event DataFrame
    if events:
        ev_df = pd.DataFrame(
            [
                {
                    "id": str(e.id),
                    "session_id": str(e.session_id),
                    "participant_id": str(e.participant_id) if e.participant_id else None,
                    "event_type": e.event_type,
                    "category": e.category,
                    "card_id": e.card_id,
                    "source_page": e.source_page,
                    "created_at": e.created_at,
                }
                for e in events
            ]
        )
    else:
        ev_df = pd.DataFrame(
            columns=pd.Index(
                ["id", "session_id", "participant_id", "event_type", "category", "card_id", "source_page", "created_at"]
            )
        )

    # Funnel metrics (unique sessions per stage + total counts)
    funnel_stages = [
        ("landing_view", "Landing Views"),
        ("category_selected", "Category Selected"),
        ("flashcard_opened", "Flashcard Opened"),
        ("flashcard_completed", "All 4 Cards Unlocked"),
        ("contact_form_opened", "Contact Form Opened"),
        ("contact_form_submitted", "Lead Submitted"),
        ("website_clicked", "Website Clicked"),
        ("website_redirected", "Post-Submit Redirected"),
    ]

    funnel = []
    for key, label in funnel_stages:
        subset = ev_df.loc[ev_df["event_type"] == key] if not ev_df.empty else ev_df
        unique_sessions = int(pd.Series(subset["session_id"]).nunique()) if not subset.empty else 0
        total_count = int(len(subset))
        funnel.append(
            {
                "stage": key,
                "label": label,
                "unique_visitors": unique_sessions,
                "total_events": total_count,
            }
        )

    # Outbound website clicks by source page (first-party click tracking only)
    website_events = (
        ev_df.loc[ev_df["event_type"].isin(["website_clicked", "website_redirected"])]
        if not ev_df.empty
        else ev_df
    )
    outbound_by_source: List[Dict[str, Any]] = []
    if not website_events.empty:
        grouped = website_events.groupby("source_page").agg(
            total_clicks=("id", "count"),
            unique_visitors=("session_id", "nunique"),
        )
        for src, row in grouped.iterrows():
            outbound_by_source.append(
                {
                    "source_page": str(src),
                    "total_clicks": int(row["total_clicks"]),
                    "unique_visitors": int(row["unique_visitors"]),
                }
            )

    total_outbound_clicks = int(len(website_events))
    unique_outbound_visitors = (
        int(pd.Series(website_events["session_id"]).nunique()) if not website_events.empty else 0
    )

    # Unique flashcards unlocked per session
    card_opens = ev_df.loc[ev_df["event_type"] == "flashcard_opened"] if not ev_df.empty else ev_df
    card_opens_valid = card_opens.loc[card_opens["card_id"].notna()] if not card_opens.empty else card_opens
    if not card_opens_valid.empty:
        unique_card_pairs = card_opens_valid.drop_duplicates(subset=["session_id", "card_id"])
        cards_per_session = unique_card_pairs.groupby("session_id")["card_id"].count()
        avg_cards_unlocked = float(np.round(cards_per_session.mean(), 2)) if len(cards_per_session) > 0 else 0.0

        card_stats_df = (
            card_opens_valid
            .groupby(["category", "card_id"], dropna=False)
            .agg(unique_visitors=("session_id", "nunique"), total_taps=("id", "count"))
            .reset_index()
        )
        flashcard_engagement = [
            {
                "category": str(r["category"] or "Unspecified"),
                "card_id": str(r["card_id"]),
                "unique_visitors": int(r["unique_visitors"]),
                "total_taps": int(r["total_taps"]),
            }
            for _, r in card_stats_df.sort_values(["category", "card_id"]).iterrows()
        ]
    else:
        avg_cards_unlocked = 0.0
        flashcard_engagement = []

    # Category segmentation (sessions vs submissions)
    session_cat_counts = Counter(s.selected_category or "Unselected" for s in sessions)
    lead_cat_counts = Counter(p.category for p in participants)
    segment_counts = Counter(rl.standardized_category for rl in refined_leads)

    all_categories = ["Manufacturer", "Vendor", "Customer", "Installer & AMC", "Distributor", "Other"]
    category_breakdown = []
    for cat in all_categories:
        sess_cnt = int(session_cat_counts.get(cat, 0))
        lead_cnt = int(lead_cat_counts.get(cat, 0))
        conv_rate = round((lead_cnt / sess_cnt) * 100.0, 1) if sess_cnt > 0 else 0.0
        category_breakdown.append(
            {
                "category": cat,
                "segment": map_business_segment(cat),
                "sessions": sess_cnt,
                "leads": lead_cnt,
                "conversion_rate": conv_rate,
            }
        )

    # Top locations & business keyword frequencies (non-AI descriptive analysis)
    location_counts = Counter(
        (rl.standardized_location or "").strip() for rl in refined_leads if (rl.standardized_location or "").strip()
    )
    top_locations = [{"location": loc, "count": cnt} for loc, cnt in location_counts.most_common(10)]

    keyword_counter: Counter[str] = Counter()
    for p in participants:
        if p.business:
            tokens = re.findall(r"[a-zA-Z]{3,}", p.business.lower())
            for tok in tokens:
                if tok not in STOPWORDS:
                    keyword_counter[tok] += 1
    top_business_themes = [{"keyword": kw.title(), "count": cnt} for kw, cnt in keyword_counter.most_common(12)]

    # Duplicate & quality breakdown
    dup_counts = Counter(rl.duplicate_status for rl in refined_leads)
    quality_counts = Counter(rl.data_quality_status for rl in refined_leads)
    priority_counts = Counter(fu.lead_priority for fu in follow_ups)
    followup_status_counts = Counter(fu.follow_up_status for fu in follow_ups)
    registration_counts = Counter(fu.registration_status for fu in follow_ups)

    # Hourly activity timeline
    timeline: List[Dict[str, Any]] = []
    if sessions or participants:
        sess_hours = pd.Series([s.created_at.strftime("%Y-%m-%d %H:00") for s in sessions]).value_counts() if sessions else pd.Series(dtype=int)
        lead_hours = pd.Series([p.submitted_at.strftime("%Y-%m-%d %H:00") for p in participants]).value_counts() if participants else pd.Series(dtype=int)
        all_hours = sorted(set(sess_hours.index.tolist()) | set(lead_hours.index.tolist()))
        for hr in all_hours[-24:]:
            v_val = sess_hours.get(hr, 0)
            l_val = lead_hours.get(hr, 0)
            timeline.append(
                {
                    "hour": hr,
                    "visitors": int(v_val) if v_val is not None else 0,
                    "leads": int(l_val) if l_val is not None else 0,
                }
            )

    overall_conversion = round((total_submissions / total_unique_visitors) * 100.0, 1) if total_unique_visitors > 0 else 0.0

    return {
        "summary": {
            "total_unique_visitors": total_unique_visitors,
            "total_interaction_events": total_events,
            "total_leads_submitted": total_submissions,
            "lead_conversion_rate": overall_conversion,
            "total_outbound_website_clicks": total_outbound_clicks,
            "unique_outbound_website_visitors": unique_outbound_visitors,
            "avg_unique_cards_unlocked": avg_cards_unlocked,
            "exact_duplicates": int(dup_counts.get("exact_duplicate", 0)),
            "potential_duplicates": int(dup_counts.get("potential_duplicate", 0)),
            "clean_leads": int(quality_counts.get("clean", 0)),
            "high_priority_leads": int(priority_counts.get("High", 0)),
        },
        "funnel": funnel,
        "category_breakdown": category_breakdown,
        "segment_distribution": [
            {"segment": seg, "count": cnt} for seg, cnt in segment_counts.most_common()
        ],
        "outbound_by_source": outbound_by_source,
        "flashcard_engagement": flashcard_engagement,
        "top_locations": top_locations,
        "top_business_themes": top_business_themes,
        "data_quality": {
            "duplicates": dict(dup_counts),
            "quality": dict(quality_counts),
        },
        "follow_up_breakdown": {
            "priority": dict(priority_counts),
            "status": dict(followup_status_counts),
            "registration_status": dict(registration_counts),
        },
        "timeline": timeline,
        "tracking_disclaimer": (
            "Outbound website clicks reflect first-party referral clicks recorded inside MB Solar Discover 2026. "
            "Confirmed website sessions and completed registrations on mbsolarhub.com require external website analytics."
        ),
    }
