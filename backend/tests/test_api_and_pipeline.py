import os
import tempfile
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# Configure test DB before importing app
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-mb-solar-discover-2026"
os.environ["ADMIN_BOOTSTRAP_EMAIL"] = "admin@mbsolarhub.com"
os.environ["ADMIN_BOOTSTRAP_PASSWORD"] = "TestPass@2026"

from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.security import ensure_bootstrap_admin  # noqa: E402

engine = create_engine(f"sqlite:///{_tmp_db.name}", connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    ensure_bootstrap_admin(db)
    db.close()
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(bind=engine)


def _get_admin_headers(client: TestClient) -> dict:
    resp = client.post(
        "/api/admin/login",
        json={"email": "admin@mbsolarhub.com", "password": "TestPass@2026"},
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_healthcheck(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_session_event_and_participant_flow(client: TestClient):
    # 1. Create visitor session
    s_res = client.post("/api/sessions", json={"campaign_source": "renxt_expo_2026"})
    assert s_res.status_code == 201
    session_id = s_res.json()["session_id"]

    # 2. Record landing, category_selected, and flashcard_opened events
    for ev_type, card_id, src in [
        ("landing_view", None, "welcome"),
        ("category_selected", None, "welcome"),
        ("flashcard_opened", "mfr_1", "flashcards"),
        ("flashcard_opened", "mfr_1", "flashcards"),  # repeat tap should not break unique metrics
        ("flashcard_opened", "mfr_2", "flashcards"),
        ("contact_form_opened", None, "flashcards"),
    ]:
        ev_res = client.post(
            "/api/events",
            json={
                "session_id": session_id,
                "event_type": ev_type,
                "category": "Manufacturer" if ev_type != "landing_view" else None,
                "card_id": card_id,
                "source_page": src,
            },
        )
        assert ev_res.status_code == 201

    # 3. Website redirect endpoint logs click and redirects safely without PII
    redir = client.get(
        f"/api/website-redirect?session_id={session_id}&source_page=welcome&utm_content=header_link",
        follow_redirects=False,
    )
    assert redir.status_code == 307
    assert "https://www.mbsolarhub.com/" in redir.headers["location"]
    assert "utm_source=renxt_expo" in redir.headers["location"]

    # 4. Submit manufacturer participant with idempotency key
    idem_key = str(uuid.uuid4())
    payload = {
        "session_id": session_id,
        "full_name": "  ravi   kumar  ",
        "category": "Manufacturer",
        "company_name": "sunpeak solar pvt ltd",
        "business": "Hybrid Inverters & Lithium Batteries",
        "mobile_number": "+91 98765 43210",
        "email": "Ravi@SunPeakSolar.IN",
        "location": "vijayawada, ap",
        "idempotency_key": idem_key,
    }
    p_res = client.post("/api/participants", json=payload)
    assert p_res.status_code == 201
    data = p_res.json()
    assert data["already_submitted"] is False
    assert "utm_content=lead_submission" in data["redirect_url"]
    assert "ravi" not in data["redirect_url"].lower()

    # 5. Repeat submission with same idempotency key returns idempotently
    p_res2 = client.post("/api/participants", json=payload)
    assert p_res2.status_code == 201
    assert p_res2.json()["already_submitted"] is True
    assert p_res2.json()["participant_id"] == data["participant_id"]


def test_customer_validation_and_hides_business_fields(client: TestClient):
    # Invalid mobile rejected
    bad_res = client.post(
        "/api/participants",
        json={
            "full_name": "Ananya Sharma",
            "category": "Customer",
            "mobile_number": "12345",
            "location": "Guntur",
        },
    )
    assert bad_res.status_code == 422

    # Valid Customer succeeds without company/business
    ok_res = client.post(
        "/api/participants",
        json={
            "full_name": "Ananya Sharma",
            "category": "Customer",
            "mobile_number": "9123456789",
            "email": "",
            "location": "Guntur",
        },
    )
    assert ok_res.status_code == 201

    # Business participant missing company_name fails
    missing_comp = client.post(
        "/api/participants",
        json={
            "full_name": "Karthik Reddy",
            "category": "Vendor",
            "business": "Solar Panels",
            "mobile_number": "9988776655",
            "location": "Hyderabad",
        },
    )
    assert missing_comp.status_code == 422


def test_fuzzy_duplicates_pipeline_and_exports(client: TestClient):
    # Add a second representative from a fuzzy-similar company name with a different mobile
    res_rep2 = client.post(
        "/api/participants",
        json={
            "full_name": "Suresh Babu",
            "category": "Manufacturer",
            "company_name": "Sun Peak Solar Private Limited",
            "business": "Solar Mounting Structures",
            "mobile_number": "9876500001",
            "location": "Vijayawada",
        },
    )
    assert res_rep2.status_code == 201

    # Protected routes require auth
    unauth = client.get("/api/admin/overview")
    assert unauth.status_code == 401

    headers = _get_admin_headers(client)

    # Run batch refinement pipeline
    proc = client.post("/api/admin/process-data", headers=headers)
    assert proc.status_code == 200
    assert proc.json()["potential_duplicates"] >= 1

    # Check duplicates endpoint preserves both representatives
    dups = client.get("/api/admin/duplicates", headers=headers)
    assert dups.status_code == 200
    assert dups.json()["total_flagged"] >= 1

    # Check analytics
    analytics = client.get("/api/admin/analytics", headers=headers)
    assert analytics.status_code == 200
    a_data = analytics.json()
    assert a_data["summary"]["total_leads_submitted"] >= 3
    assert a_data["summary"]["total_outbound_website_clicks"] >= 1

    # Update follow-up
    leads = client.get("/api/admin/leads", headers=headers).json()
    first_id = leads[0]["participant_id"]
    fu_res = client.patch(
        f"/api/admin/follow-ups/{first_id}",
        headers=headers,
        json={
            "lead_priority": "High",
            "follow_up_status": "Contacted",
            "registration_status": "Interested",
            "notes": "Requested vendor onboarding brochure.",
        },
    )
    assert fu_res.status_code == 200
    assert fu_res.json()["lead_priority"] == "High"

    # Excel and CSV exports (with auto_refine & category filtering)
    xl = client.get("/api/admin/export/excel?auto_refine=true", headers=headers)
    assert xl.status_code == 200
    assert "spreadsheetml" in xl.headers["content-type"]
    assert len(xl.content) > 2000

    xl_filtered = client.get("/api/admin/export/excel?category=Manufacturer&priority=High", headers=headers)
    assert xl_filtered.status_code == 200

    csv_res = client.get("/api/admin/export/csv?auto_refine=true", headers=headers)
    assert csv_res.status_code == 200
    assert "Full Name" in csv_res.text
    assert "Mobile / WhatsApp" in csv_res.text
    assert "91 9876543210" in csv_res.text

    # SQLite backup download
    db_bak = client.get("/api/admin/export/sqlite-backup", headers=headers)
    assert db_bak.status_code == 200
    assert db_bak.content.startswith(b"SQLite format 3")
