from datetime import timedelta, timezone
from io import BytesIO, StringIO
from typing import Any, Dict, List, Optional

import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models import Participant
from app.services.data_pipeline import compute_analytics

IST_TZ = timezone(timedelta(hours=5, minutes=30))


def _format_mobile_display(raw_or_norm: str, for_csv: bool = False) -> str:
    digits = "".join(ch for ch in (raw_or_norm or "") if ch.isdigit())
    if len(digits) == 12 and digits.startswith("91"):
        local_10 = digits[2:]
        return f"91 {local_10}" if for_csv else f"+91 {local_10}"
    if len(digits) == 10:
        return f"91 {digits}" if for_csv else f"+91 {digits}"
    return (raw_or_norm or "").strip()


def _format_ist_timestamp(dt) -> str:
    if not dt:
        return ""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST_TZ).strftime("%d-%m-%Y %I:%M %p")


def _fetch_clean_lead_rows(
    db: Session,
    category: Optional[str] = None,
    priority: Optional[str] = None,
    for_csv: bool = False,
) -> List[Dict[str, Any]]:
    participants = db.scalars(
        select(Participant)
        .options(joinedload(Participant.refined_lead), joinedload(Participant.follow_up))
        .order_by(Participant.submitted_at.desc())
    ).all()

    rows: List[Dict[str, Any]] = []
    idx = 1
    for p in participants:
        rl = p.refined_lead
        fu = p.follow_up
        lead_priority = fu.lead_priority if fu else "Low"
        if category and category != "All" and p.category != category:
            continue
        if priority and priority != "All" and lead_priority != priority:
            continue

        mobile_source = rl.normalized_mobile if rl else p.mobile_number
        rows.append(
            {
                "S.No": idx,
                "Submitted At (IST)": _format_ist_timestamp(p.submitted_at),
                "Full Name": rl.standardized_name if rl else p.full_name,
                "Category": p.category,
                "Company Name": (rl.standardized_company if rl else p.company_name) or "",
                "Business": (rl.standardized_business if rl else p.business) or "",
                "Mobile / WhatsApp": _format_mobile_display(mobile_source, for_csv=for_csv),
                "Email": (rl.normalized_email if rl else p.email) or "",
                "Location": rl.standardized_location if rl else p.location,
            }
        )
        idx += 1
    return rows


CLEAN_COLUMNS = [
    "S.No",
    "Submitted At (IST)",
    "Full Name",
    "Category",
    "Company Name",
    "Business",
    "Mobile / WhatsApp",
    "Email",
    "Location",
]


def generate_csv_export(
    db: Session,
    category: Optional[str] = None,
    priority: Optional[str] = None,
) -> str:
    rows = _fetch_clean_lead_rows(db, category=category, priority=priority, for_csv=True)
    df = pd.DataFrame(rows) if rows else pd.DataFrame(columns=pd.Index(CLEAN_COLUMNS))
    buf = StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue()


def _style_worksheet(ws, header_fill_hex: str = "064E3B") -> None:
    header_fill = PatternFill(start_color=header_fill_hex, end_color=header_fill_hex, fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    alt_fill = PatternFill(start_color="F0FDF4", end_color="F0FDF4", fill_type="solid")
    body_font = Font(name="Calibri", size=11, color="0F172A")

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
    ws.row_dimensions[1].height = 28

    # Identify Mobile column so Excel always renders it as plain text (never 9.2E+11)
    headers = [ws.cell(row=1, column=c).value for c in range(1, ws.max_column + 1)]
    mobile_col_idx = headers.index("Mobile / WhatsApp") + 1 if "Mobile / WhatsApp" in headers else None

    for row_idx in range(2, ws.max_row + 1):
        ws.row_dimensions[row_idx].height = 22
        for col_idx, cell in enumerate(ws[row_idx], start=1):
            cell.font = body_font
            cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
            if mobile_col_idx and col_idx == mobile_col_idx and cell.value is not None:
                cell.value = str(cell.value)
                cell.number_format = "@"
            if row_idx % 2 == 0:
                cell.fill = alt_fill

    for col_idx in range(1, ws.max_column + 1):
        col_letter = get_column_letter(col_idx)
        max_len = 10
        for row_idx in range(1, min(ws.max_row + 1, 500)):
            val = ws.cell(row=row_idx, column=col_idx).value
            if val is not None:
                max_len = max(max_len, min(len(str(val)) + 4, 44))
        ws.column_dimensions[col_letter].width = max_len


def generate_excel_export(
    db: Session,
    category: Optional[str] = None,
    priority: Optional[str] = None,
) -> bytes:
    rows = _fetch_clean_lead_rows(db, category=category, priority=priority, for_csv=False)
    leads_df = pd.DataFrame(rows) if rows else pd.DataFrame(columns=pd.Index(CLEAN_COLUMNS))

    wb = Workbook()

    # Sheet 1 (Primary): Clean Visitor Contact Sheet
    ws_leads = wb.active
    assert ws_leads is not None
    ws_leads.title = "Expo Leads"
    ws_leads.append(list(leads_df.columns))
    if not leads_df.empty:
        for record in leads_df.itertuples(index=False, name=None):
            ws_leads.append(list(record))
    _style_worksheet(ws_leads, header_fill_hex="064E3B")

    # Sheet 2: Summary Counts by Category
    analytics = compute_analytics(db)
    summary = analytics["summary"]
    ws_summary = wb.create_sheet(title="Expo Summary")
    ws_summary.append(["Metric", "Count"])
    ws_summary.append(["Total Unique Visitors", summary["total_unique_visitors"]])
    ws_summary.append(["Total Leads Submitted", summary["total_leads_submitted"]])
    ws_summary.append(["Outbound Website Clicks", summary["total_outbound_website_clicks"]])
    ws_summary.append(["", ""])
    ws_summary.append(["Category", "Leads Collected"])
    for item in analytics["category_breakdown"]:
        ws_summary.append([item["category"], item["leads"]])
    _style_worksheet(ws_summary, header_fill_hex="0F172A")

    out = BytesIO()
    wb.save(out)
    return out.getvalue()
