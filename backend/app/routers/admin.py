import os
import sqlite3
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.database import get_db
from app.limiter import limiter
from app.models import AdminUser, FollowUp, Participant, RefinedLead
from app.schemas import (
    AdminLeadUpdateRequest,
    AdminLoginRequest,
    AdminLoginResponse,
    AdminUserInfo,
    FollowUpUpdateRequest,
    LeadListItem,
)
from app.security import create_access_token, get_current_admin, verify_password
from app.services.data_pipeline import (
    compute_analytics,
    refine_single_participant,
    run_refinement_pipeline,
)
from app.services.export_service import generate_csv_export, generate_excel_export

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _serialize_lead(p: Participant) -> LeadListItem:
    rl = p.refined_lead
    fu = p.follow_up
    return LeadListItem(
        participant_id=p.id,
        participant_code=p.participant_code,
        full_name=p.full_name,
        company_name=p.company_name,
        category=p.category,
        business=p.business,
        mobile_number=p.mobile_number,
        email=p.email,
        location=p.location,
        submitted_at=p.submitted_at,
        standardized_name=rl.standardized_name if rl else None,
        standardized_company=rl.standardized_company if rl else None,
        standardized_category=rl.standardized_category if rl else None,
        standardized_business=rl.standardized_business if rl else None,
        normalized_mobile=rl.normalized_mobile if rl else None,
        normalized_email=rl.normalized_email if rl else None,
        standardized_location=rl.standardized_location if rl else None,
        duplicate_status=rl.duplicate_status if rl else "unique",
        duplicate_group_id=rl.duplicate_group_id if rl else None,
        matched_participant_id=rl.matched_participant_id if rl else None,
        similarity_score=float(rl.similarity_score) if (rl and rl.similarity_score is not None) else None,
        data_quality_status=rl.data_quality_status if rl else "clean",
        follow_up_status=fu.follow_up_status if fu else "New",
        office_visit_status=fu.office_visit_status if fu else "Not Confirmed",
        registration_status=fu.registration_status if fu else "Pending Verification",
        lead_priority=fu.lead_priority if fu else "Low",
        notes=fu.notes if fu else None,
        follow_up_updated_at=fu.updated_at if fu else None,
    )


@router.post("/login", response_model=AdminLoginResponse)
@limiter.limit("10/minute")
def admin_login(
    request: Request,
    payload: AdminLoginRequest,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    email = payload.email.strip().lower()
    admin = db.scalar(select(AdminUser).where(AdminUser.email == email, AdminUser.is_active.is_(True)))
    if not admin or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    admin.last_login_at = datetime.now(timezone.utc)
    db.commit()

    token = create_access_token(admin)
    return AdminLoginResponse(
        access_token=token,
        expires_in_minutes=settings.jwt_expire_minutes,
        user=AdminUserInfo(
            id=admin.id,
            email=admin.email,
            full_name=admin.full_name,
            role=admin.role,
        ),
    )


@router.get("/me", response_model=AdminUserInfo)
def admin_me(current_admin: AdminUser = Depends(get_current_admin)):
    return AdminUserInfo(
        id=current_admin.id,
        email=current_admin.email,
        full_name=current_admin.full_name,
        role=current_admin.role,
    )


@router.get("/overview")
def admin_overview(
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    analytics = compute_analytics(db)
    recent = db.scalars(
        select(Participant)
        .options(joinedload(Participant.refined_lead), joinedload(Participant.follow_up))
        .order_by(Participant.submitted_at.desc())
        .limit(8)
    ).all()
    return {
        "summary": analytics["summary"],
        "category_breakdown": analytics["category_breakdown"],
        "funnel": analytics["funnel"],
        "recent_leads": [_serialize_lead(p) for p in recent],
        "tracking_disclaimer": analytics["tracking_disclaimer"],
    }


@router.get("/leads", response_model=List[LeadListItem])
def admin_list_leads(
    category: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    duplicate_status: Optional[str] = Query(default=None),
    follow_up_status: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    participants = db.scalars(
        select(Participant)
        .options(joinedload(Participant.refined_lead), joinedload(Participant.follow_up))
        .order_by(Participant.submitted_at.desc())
    ).all()

    items = [_serialize_lead(p) for p in participants]
    if category and category != "All":
        items = [i for i in items if i.category == category]
    if priority and priority != "All":
        items = [i for i in items if i.lead_priority == priority]
    if duplicate_status and duplicate_status != "All":
        items = [i for i in items if i.duplicate_status == duplicate_status]
    if follow_up_status and follow_up_status != "All":
        items = [i for i in items if i.follow_up_status == follow_up_status]
    if search and search.strip():
        q = search.strip().lower()
        items = [
            i
            for i in items
            if q in (i.full_name or "").lower()
            or q in (i.company_name or "").lower()
            or q in (i.business or "").lower()
            or q in (i.location or "").lower()
            or q in (i.mobile_number or "").lower()
            or q in (i.participant_code or "").lower()
        ]
    return items


@router.get("/analytics")
def admin_analytics(
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    return compute_analytics(db)


@router.get("/duplicates")
def admin_duplicates(
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    participants = db.scalars(
        select(Participant)
        .options(joinedload(Participant.refined_lead), joinedload(Participant.follow_up))
        .order_by(Participant.submitted_at.desc())
    ).all()

    by_id = {p.id: _serialize_lead(p) for p in participants}
    flagged = [
        item
        for item in by_id.values()
        if item.duplicate_status in ("exact_duplicate", "potential_duplicate")
    ]
    groups = []
    for item in flagged:
        matched = by_id.get(item.matched_participant_id) if item.matched_participant_id else None
        groups.append(
            {
                "lead": item,
                "matched_lead": matched,
                "similarity_score": item.similarity_score,
                "duplicate_status": item.duplicate_status,
                "duplicate_group_id": item.duplicate_group_id,
            }
        )
    return {"total_flagged": len(groups), "items": groups}


@router.patch("/leads/{participant_id}", response_model=LeadListItem)
def admin_update_lead(
    participant_id: uuid.UUID,
    payload: AdminLeadUpdateRequest,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    participant = db.scalar(
        select(Participant)
        .options(joinedload(Participant.refined_lead), joinedload(Participant.follow_up))
        .where(Participant.id == participant_id)
    )
    if not participant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")

    if payload.full_name is not None:
        participant.full_name = payload.full_name.strip()
    if payload.company_name is not None:
        participant.company_name = payload.company_name.strip() or None
    if payload.category is not None:
        participant.category = payload.category
    if payload.business is not None:
        participant.business = payload.business.strip() or None
    if payload.location is not None:
        participant.location = payload.location.strip()

    recomputed = refine_single_participant(participant)
    refined = participant.refined_lead
    if not refined:
        refined = RefinedLead(participant_id=participant.id, **recomputed)
        db.add(refined)
    else:
        for k, v in recomputed.items():
            setattr(refined, k, v)
    if payload.duplicate_status is not None:
        refined.duplicate_status = payload.duplicate_status
        if payload.duplicate_status == "verified_distinct" and refined.data_quality_status == "needs_review":
            refined.data_quality_status = "clean"
    refined.processed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(participant)
    return _serialize_lead(participant)


@router.patch("/follow-ups/{participant_id}", response_model=LeadListItem)
def admin_update_follow_up(
    participant_id: uuid.UUID,
    payload: FollowUpUpdateRequest,
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    participant = db.scalar(
        select(Participant)
        .options(joinedload(Participant.refined_lead), joinedload(Participant.follow_up))
        .where(Participant.id == participant_id)
    )
    if not participant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lead not found.")

    follow_up = participant.follow_up
    if not follow_up:
        follow_up = FollowUp(participant_id=participant.id)
        db.add(follow_up)

    if payload.follow_up_status is not None:
        follow_up.follow_up_status = payload.follow_up_status
    if payload.office_visit_status is not None:
        follow_up.office_visit_status = payload.office_visit_status
    if payload.registration_status is not None:
        follow_up.registration_status = payload.registration_status
    if payload.lead_priority is not None:
        follow_up.lead_priority = payload.lead_priority
    if payload.notes is not None:
        follow_up.notes = payload.notes.strip() or None
    follow_up.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(participant)
    return _serialize_lead(participant)


@router.post("/process-data")
def admin_process_data(
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    result = run_refinement_pipeline(db)
    return {"status": "completed", **result}


@router.get("/export/excel")
def admin_export_excel(
    auto_refine: bool = Query(default=True),
    category: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if auto_refine:
        run_refinement_pipeline(db)
    workbook_bytes = generate_excel_export(db, category=category, priority=priority)
    filename = f"mb_solar_discover_renxt_2026_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M')}.xlsx"
    return Response(
        content=workbook_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/csv")
def admin_export_csv(
    auto_refine: bool = Query(default=True),
    category: Optional[str] = Query(default=None),
    priority: Optional[str] = Query(default=None),
    current_admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if auto_refine:
        run_refinement_pipeline(db)
    csv_text = generate_csv_export(db, category=category, priority=priority)
    filename = f"mb_solar_discover_leads_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M')}.csv"
    return Response(
        content=csv_text,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/sqlite-backup")
def admin_export_sqlite_backup(
    current_admin: AdminUser = Depends(get_current_admin),
):
    settings = get_settings()
    db_url = settings.effective_database_url
    if not db_url.startswith("sqlite:///"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SQLite backup download is only available when running with a local SQLite database.",
        )

    raw_path = db_url.replace("sqlite:///", "", 1)
    source_path = Path(raw_path).resolve()
    if not source_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="SQLite database file not found.",
        )

    tmp_fd, tmp_path = tempfile.mkstemp(suffix=".db")
    os.close(tmp_fd)
    try:
        src_conn = sqlite3.connect(str(source_path))
        dst_conn = sqlite3.connect(tmp_path)
        try:
            src_conn.backup(dst_conn)
        finally:
            dst_conn.close()
            src_conn.close()
        db_bytes = Path(tmp_path).read_bytes()
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    filename = f"mb_solar_discover_expo_backup_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M')}.db"
    return Response(
        content=db_bytes,
        media_type="application/octet-stream",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
