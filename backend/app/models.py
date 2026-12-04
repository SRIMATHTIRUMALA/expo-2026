import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Numeric, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class VisitorSession(Base):
    __tablename__ = "visitor_sessions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    selected_category: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    campaign_source: Mapped[str] = mapped_column(String(80), nullable=False, default="renxt_expo_2026")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    last_activity_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    participants: Mapped[list["Participant"]] = relationship("Participant", back_populates="session")
    events: Mapped[list["InteractionEvent"]] = relationship(
        "InteractionEvent", back_populates="session", cascade="all, delete-orphan"
    )


class Participant(Base):
    __tablename__ = "participants"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_code: Mapped[str] = mapped_column(String(32), nullable=False, unique=True)
    session_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("visitor_sessions.id", ondelete="SET NULL"), nullable=True, index=True
    )
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    company_name: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    category: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    business: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    mobile_number: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    email: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    location: Mapped[str] = mapped_column(String(140), nullable=False)
    campaign_source: Mapped[str] = mapped_column(String(80), nullable=False, default="renxt_expo_2026")
    privacy_notice_version: Mapped[str] = mapped_column(String(40), nullable=False, default="v1.0-renxt-2026")
    idempotency_key: Mapped[Optional[str]] = mapped_column(String(80), nullable=True, unique=True)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    session: Mapped[Optional["VisitorSession"]] = relationship("VisitorSession", back_populates="participants")
    refined_lead: Mapped[Optional["RefinedLead"]] = relationship(
        "RefinedLead",
        back_populates="participant",
        foreign_keys="RefinedLead.participant_id",
        uselist=False,
        cascade="all, delete-orphan",
    )
    follow_up: Mapped[Optional["FollowUp"]] = relationship(
        "FollowUp", back_populates="participant", uselist=False, cascade="all, delete-orphan"
    )
    events: Mapped[list["InteractionEvent"]] = relationship("InteractionEvent", back_populates="participant")


class InteractionEvent(Base):
    __tablename__ = "interaction_events"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("visitor_sessions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    participant_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("participants.id", ondelete="SET NULL"), nullable=True, index=True
    )
    event_type: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    category: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    card_id: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    source_page: Mapped[str] = mapped_column(String(60), nullable=False)
    campaign_source: Mapped[str] = mapped_column(String(80), nullable=False, default="renxt_expo_2026")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    session: Mapped["VisitorSession"] = relationship("VisitorSession", back_populates="events")
    participant: Mapped[Optional["Participant"]] = relationship("Participant", back_populates="events")

    __table_args__ = (
        Index("idx_events_session_type_card", "session_id", "event_type", "card_id"),
    )


class RefinedLead(Base):
    __tablename__ = "refined_leads"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    standardized_name: Mapped[str] = mapped_column(String(120), nullable=False)
    standardized_company: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    standardized_category: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    standardized_business: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    normalized_mobile: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    normalized_email: Mapped[Optional[str]] = mapped_column(String(180), nullable=True)
    standardized_location: Mapped[str] = mapped_column(String(140), nullable=False)
    duplicate_status: Mapped[str] = mapped_column(String(30), nullable=False, default="unique", index=True)
    duplicate_group_id: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    matched_participant_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid, ForeignKey("participants.id", ondelete="SET NULL"), nullable=True, index=True
    )
    similarity_score: Mapped[Optional[float]] = mapped_column(Numeric(5, 2), nullable=True)
    data_quality_status: Mapped[str] = mapped_column(String(30), nullable=False, default="clean")
    processed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)

    participant: Mapped["Participant"] = relationship(
        "Participant", back_populates="refined_lead", foreign_keys=[participant_id]
    )


class FollowUp(Base):
    __tablename__ = "follow_ups"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    participant_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("participants.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    follow_up_status: Mapped[str] = mapped_column(String(40), nullable=False, default="New", index=True)
    office_visit_status: Mapped[str] = mapped_column(String(40), nullable=False, default="Not Confirmed")
    registration_status: Mapped[str] = mapped_column(String(40), nullable=False, default="Pending Verification")
    lead_priority: Mapped[str] = mapped_column(String(20), nullable=False, default="Low", index=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    participant: Mapped["Participant"] = relationship("Participant", back_populates="follow_up")


class AdminUser(Base):
    __tablename__ = "admin_users"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(180), nullable=False, unique=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(30), nullable=False, default="admin")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    last_login_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
