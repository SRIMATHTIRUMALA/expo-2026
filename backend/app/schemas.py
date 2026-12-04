import re
import uuid
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

CATEGORY_LITERALS = Literal[
    "Manufacturer",
    "Vendor",
    "Customer",
    "Installer & AMC",
    "Distributor",
    "Other",
]

EVENT_TYPE_LITERALS = Literal[
    "landing_view",
    "category_selected",
    "flashcard_opened",
    "flashcard_completed",
    "contact_form_opened",
    "contact_form_submitted",
    "website_clicked",
    "website_redirected",
]

FOLLOW_UP_STATUS_LITERALS = Literal[
    "New",
    "Contacted",
    "Discussion Ongoing",
    "Follow-up Scheduled",
    "Closed",
]

OFFICE_VISIT_STATUS_LITERALS = Literal[
    "Not Confirmed",
    "Invited",
    "Scheduled",
    "Completed",
]

REGISTRATION_STATUS_LITERALS = Literal[
    "Pending Verification",
    "Unknown",
    "Interested",
    "Registered",
    "Not Applicable",
]

LEAD_PRIORITY_LITERALS = Literal["High", "Medium", "Low"]

DUPLICATE_STATUS_LITERALS = Literal[
    "unique",
    "exact_duplicate",
    "potential_duplicate",
    "verified_distinct",
]

INDIAN_MOBILE_REGEX = re.compile(r"^(?:\+91|91|0)?([6-9]\d{9})$")


def validate_indian_mobile(raw_value: str) -> str:
    cleaned = re.sub(r"[\s\-().]+", "", raw_value.strip())
    if not cleaned:
        raise ValueError("Mobile / WhatsApp number is required.")
    match = INDIAN_MOBILE_REGEX.match(cleaned)
    if not match:
        raise ValueError(
            "Please enter a valid 10-digit Indian mobile number (with optional +91 prefix)."
        )
    # Preserve the user's string format trimmed, after validating digits
    return raw_value.strip()


class SessionCreateRequest(BaseModel):
    selected_category: Optional[CATEGORY_LITERALS] = None
    campaign_source: str = Field(default="renxt_expo_2026", max_length=80)


class SessionResponse(BaseModel):
    session_id: uuid.UUID
    selected_category: Optional[str] = None
    campaign_source: str
    created_at: datetime


class EventCreateRequest(BaseModel):
    session_id: uuid.UUID
    participant_id: Optional[uuid.UUID] = None
    event_type: EVENT_TYPE_LITERALS
    category: Optional[CATEGORY_LITERALS] = None
    card_id: Optional[str] = Field(default=None, max_length=50)
    source_page: str = Field(..., min_length=1, max_length=60)
    campaign_source: str = Field(default="renxt_expo_2026", max_length=80)


class EventResponse(BaseModel):
    event_id: uuid.UUID
    session_id: uuid.UUID
    event_type: str
    created_at: datetime


class ParticipantCreateRequest(BaseModel):
    session_id: Optional[uuid.UUID] = None
    full_name: str = Field(..., min_length=2, max_length=120)
    category: CATEGORY_LITERALS
    company_name: Optional[str] = Field(default=None, max_length=180)
    business: Optional[str] = Field(default=None, max_length=180)
    mobile_number: str = Field(..., min_length=10, max_length=24)
    email: Optional[EmailStr] = None
    location: str = Field(..., min_length=2, max_length=140)
    campaign_source: str = Field(default="renxt_expo_2026", max_length=80)
    idempotency_key: Optional[str] = Field(default=None, max_length=80)

    @field_validator("full_name", "location", mode="before")
    @classmethod
    def strip_required_text(cls, v: object) -> str:
        if not isinstance(v, str) or not v.strip():
            raise ValueError("This field is required.")
        return " ".join(v.strip().split())

    @field_validator("company_name", "business", mode="before")
    @classmethod
    def strip_optional_text(cls, v: object) -> Optional[str]:
        if v is None:
            return None
        if isinstance(v, str):
            cleaned = " ".join(v.strip().split())
            return cleaned or None
        return None

    @field_validator("email", mode="before")
    @classmethod
    def blank_email_to_none(cls, v: object) -> Optional[str]:
        if v is None:
            return None
        if isinstance(v, str):
            cleaned = v.strip()
            return cleaned if cleaned else None
        return None

    @field_validator("mobile_number", mode="before")
    @classmethod
    def check_mobile(cls, v: object) -> str:
        if not isinstance(v, str):
            raise ValueError("Mobile / WhatsApp number must be text.")
        return validate_indian_mobile(v)

    @model_validator(mode="after")
    def validate_business_participant_fields(self) -> "ParticipantCreateRequest":
        if self.category == "Customer":
            self.company_name = None
            self.business = None
        else:
            if not self.company_name or len(self.company_name) < 2:
                raise ValueError("Company Name is required for business participants.")
            if not self.business or len(self.business) < 2:
                raise ValueError("Business is required for business participants.")
        return self


class ParticipantCreateResponse(BaseModel):
    participant_id: uuid.UUID
    participant_code: str
    session_id: uuid.UUID
    redirect_url: str
    already_submitted: bool = False
    message: str


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)


class AdminUserInfo(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: str


class AdminLoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int
    user: AdminUserInfo


class AdminLeadUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    company_name: Optional[str] = Field(default=None, max_length=180)
    category: Optional[CATEGORY_LITERALS] = None
    business: Optional[str] = Field(default=None, max_length=180)
    location: Optional[str] = Field(default=None, min_length=2, max_length=140)
    duplicate_status: Optional[DUPLICATE_STATUS_LITERALS] = None


class FollowUpUpdateRequest(BaseModel):
    follow_up_status: Optional[FOLLOW_UP_STATUS_LITERALS] = None
    office_visit_status: Optional[OFFICE_VISIT_STATUS_LITERALS] = None
    registration_status: Optional[REGISTRATION_STATUS_LITERALS] = None
    lead_priority: Optional[LEAD_PRIORITY_LITERALS] = None
    notes: Optional[str] = Field(default=None, max_length=2000)


class LeadListItem(BaseModel):
    participant_id: uuid.UUID
    participant_code: str
    full_name: str
    company_name: Optional[str]
    category: str
    business: Optional[str]
    mobile_number: str
    email: Optional[str]
    location: str
    submitted_at: datetime
    # Refined fields
    standardized_name: Optional[str] = None
    standardized_company: Optional[str] = None
    standardized_category: Optional[str] = None
    standardized_business: Optional[str] = None
    normalized_mobile: Optional[str] = None
    normalized_email: Optional[str] = None
    standardized_location: Optional[str] = None
    duplicate_status: str = "unique"
    duplicate_group_id: Optional[str] = None
    matched_participant_id: Optional[uuid.UUID] = None
    similarity_score: Optional[float] = None
    data_quality_status: str = "clean"
    # Follow-up fields
    follow_up_status: str = "New"
    office_visit_status: str = "Not Confirmed"
    registration_status: str = "Pending Verification"
    lead_priority: str = "Low"
    notes: Optional[str] = None
    follow_up_updated_at: Optional[datetime] = None
