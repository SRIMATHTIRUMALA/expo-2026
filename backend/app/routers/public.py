import logging
import secrets
import uuid
from datetime import datetime, timezone
from typing import Optional
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import JSONResponse, RedirectResponse
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.limiter import limiter
from app.models import FollowUp, InteractionEvent, Participant, VisitorSession
from app.schemas import (
    EventCreateRequest,
    EventResponse,
    ParticipantCreateRequest,
    ParticipantCreateResponse,
    SessionCreateRequest,
    SessionResponse,
)
from app.security import mask_email, mask_mobile
from app.services.data_pipeline import normalize_indian_mobile, upsert_initial_refined_lead

logger = logging.getLogger("mb_solar_discover")
router = APIRouter(prefix="/api", tags=["public"])


def _generate_participant_code(db: Session) -> str:
    count = db.scalar(select(func.count(Participant.id))) or 0
    suffix = secrets.token_hex(2).upper()
    return f"MBS-2026-{count + 1:04d}-{suffix}"


def _build_official_url(utm_content: str) -> str:
    settings = get_settings()
    base = settings.official_website_base_url.rstrip("/")
    safe_content = "".join(ch for ch in utm_content if ch.isalnum() or ch in ("_", "-")) or "website_link"
    params = urlencode(
        {
            "utm_source": "renxt_expo",
            "utm_medium": "qr",
            "utm_campaign": "solar_discover",
            "utm_content": safe_content,
        }
    )
    return f"{base}/?{params}"


@router.post("/sessions", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("60/minute")
def create_or_touch_session(
    request: Request,
    payload: SessionCreateRequest,
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    session_obj = VisitorSession(
        selected_category=payload.selected_category,
        campaign_source=payload.campaign_source or "renxt_expo_2026",
        created_at=now,
        last_activity_at=now,
    )
    db.add(session_obj)
    db.commit()
    db.refresh(session_obj)
    return SessionResponse(
        session_id=session_obj.id,
        selected_category=session_obj.selected_category,
        campaign_source=session_obj.campaign_source,
        created_at=session_obj.created_at,
    )


@router.post("/events", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("120/minute")
def record_interaction_event(
    request: Request,
    payload: EventCreateRequest,
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    session_obj = db.scalar(select(VisitorSession).where(VisitorSession.id == payload.session_id))
    if not session_obj:
        # Gracefully create session if client regenerated/carried an unknown UUID
        session_obj = VisitorSession(
            id=payload.session_id,
            selected_category=payload.category,
            campaign_source=payload.campaign_source or "renxt_expo_2026",
            created_at=now,
            last_activity_at=now,
        )
        db.add(session_obj)
        db.flush()
    else:
        session_obj.last_activity_at = now
        if payload.event_type == "category_selected" and payload.category:
            session_obj.selected_category = payload.category

    event_obj = InteractionEvent(
        session_id=session_obj.id,
        participant_id=payload.participant_id,
        event_type=payload.event_type,
        category=payload.category or session_obj.selected_category,
        card_id=payload.card_id,
        source_page=payload.source_page,
        campaign_source=payload.campaign_source or session_obj.campaign_source,
        created_at=now,
    )
    db.add(event_obj)
    db.commit()
    db.refresh(event_obj)
    return EventResponse(
        event_id=event_obj.id,
        session_id=event_obj.session_id,
        event_type=event_obj.event_type,
        created_at=event_obj.created_at,
    )


@router.post("/participants", response_model=ParticipantCreateResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("20/minute")
def submit_participant(
    request: Request,
    payload: ParticipantCreateRequest,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    now = datetime.now(timezone.utc)
    redirect_url = settings.redirect_campaign_url

    # 1. Idempotency key check to prevent duplicate submissions on double-tap/retry
    if payload.idempotency_key:
        existing_idem = db.scalar(
            select(Participant).where(Participant.idempotency_key == payload.idempotency_key)
        )
        if existing_idem:
            return ParticipantCreateResponse(
                participant_id=existing_idem.id,
                participant_code=existing_idem.participant_code,
                session_id=existing_idem.session_id or uuid.uuid4(),
                redirect_url=redirect_url,
                already_submitted=True,
                message="Your details have already been saved. Redirecting to MB Solar Hub.",
            )

    # 2. Ensure visitor session exists or create one inside the transaction
    session_obj: Optional[VisitorSession] = None
    if payload.session_id:
        session_obj = db.scalar(select(VisitorSession).where(VisitorSession.id == payload.session_id))
    if not session_obj:
        session_obj = VisitorSession(
            id=payload.session_id or uuid.uuid4(),
            selected_category=payload.category,
            campaign_source=payload.campaign_source or settings.campaign_source_default,
            created_at=now,
            last_activity_at=now,
        )
        db.add(session_obj)
        db.flush()
    else:
        session_obj.last_activity_at = now
        if not session_obj.selected_category:
            session_obj.selected_category = payload.category

    # 3. Same-session duplicate mobile guard (prevents double click without idempotency key)
    norm_mobile = normalize_indian_mobile(payload.mobile_number)
    existing_same_session = db.scalars(
        select(Participant).where(Participant.session_id == session_obj.id)
    ).all()
    for prev in existing_same_session:
        if normalize_indian_mobile(prev.mobile_number) == norm_mobile:
            return ParticipantCreateResponse(
                participant_id=prev.id,
                participant_code=prev.participant_code,
                session_id=session_obj.id,
                redirect_url=redirect_url,
                already_submitted=True,
                message="Your details are already recorded for this session. Redirecting to MB Solar Hub.",
            )

    try:
        participant = Participant(
            participant_code=_generate_participant_code(db),
            session_id=session_obj.id,
            full_name=payload.full_name,
            company_name=payload.company_name,
            category=payload.category,
            business=payload.business,
            mobile_number=payload.mobile_number,
            email=str(payload.email) if payload.email else None,
            location=payload.location,
            campaign_source=payload.campaign_source or settings.campaign_source_default,
            privacy_notice_version=settings.privacy_notice_version,
            idempotency_key=payload.idempotency_key,
            submitted_at=now,
            updated_at=now,
        )
        db.add(participant)
        db.flush()

        # Default follow-up record — conservative defaults per specification
        follow_up = FollowUp(
            participant_id=participant.id,
            follow_up_status="New",
            office_visit_status="Not Confirmed",
            registration_status="Pending Verification",
            lead_priority="Low",
            notes=None,
            updated_at=now,
        )
        db.add(follow_up)

        # Immediately refine & check duplicates
        upsert_initial_refined_lead(db, participant)

        # Associate prior anonymous session events with this participant
        prior_events = db.scalars(
            select(InteractionEvent).where(
                InteractionEvent.session_id == session_obj.id,
                InteractionEvent.participant_id.is_(None),
            )
        ).all()
        for ev in prior_events:
            ev.participant_id = participant.id

        # Record submission and outbound redirect events
        db.add(
            InteractionEvent(
                session_id=session_obj.id,
                participant_id=participant.id,
                event_type="contact_form_submitted",
                category=participant.category,
                source_page="contact_form",
                campaign_source=participant.campaign_source,
                created_at=now,
            )
        )
        db.add(
            InteractionEvent(
                session_id=session_obj.id,
                participant_id=participant.id,
                event_type="website_redirected",
                category=participant.category,
                source_page="submission_redirect",
                campaign_source=participant.campaign_source,
                created_at=now,
            )
        )

        db.commit()
        db.refresh(participant)
    except IntegrityError:
        db.rollback()
        if payload.idempotency_key:
            existing_idem = db.scalar(
                select(Participant).where(Participant.idempotency_key == payload.idempotency_key)
            )
            if existing_idem:
                return ParticipantCreateResponse(
                    participant_id=existing_idem.id,
                    participant_code=existing_idem.participant_code,
                    session_id=existing_idem.session_id or session_obj.id,
                    redirect_url=redirect_url,
                    already_submitted=True,
                    message="Your details have already been saved.",
                )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not save submission due to a conflicting record. Please retry.",
        )
    except Exception:
        db.rollback()
        logger.exception("Unexpected error while saving participant submission")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to save your details right now. Please try again.",
        )

    logger.info(
        "Saved participant %s category=%s mobile=%s email=%s",
        participant.participant_code,
        participant.category,
        mask_mobile(participant.mobile_number),
        mask_email(participant.email),
    )

    return ParticipantCreateResponse(
        participant_id=participant.id,
        participant_code=participant.participant_code,
        session_id=session_obj.id,
        redirect_url=redirect_url,
        already_submitted=False,
        message="Thank you! Your details are saved. Connecting you to MB Solar Hub.",
    )


@router.get("/website-redirect")
@limiter.limit("90/minute")
def website_redirect(
    request: Request,
    session_id: Optional[uuid.UUID] = Query(default=None),
    participant_id: Optional[uuid.UUID] = Query(default=None),
    source_page: str = Query(default="welcome", max_length=60),
    category: Optional[str] = Query(default=None, max_length=50),
    utm_content: str = Query(default="official_link", max_length=60),
    mode: str = Query(default="redirect", pattern="^(redirect|json)$"),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    if session_id:
        session_obj = db.scalar(select(VisitorSession).where(VisitorSession.id == session_id))
        if session_obj:
            session_obj.last_activity_at = now
            db.add(
                InteractionEvent(
                    session_id=session_obj.id,
                    participant_id=participant_id,
                    event_type="website_clicked",
                    category=category or session_obj.selected_category,
                    source_page=source_page,
                    campaign_source=session_obj.campaign_source,
                    created_at=now,
                )
            )
            db.commit()

    target_url = _build_official_url(utm_content)
    if mode == "json":
        return JSONResponse({"redirect_url": target_url})
    return RedirectResponse(url=target_url, status_code=status.HTTP_307_TEMPORARY_REDIRECT)
