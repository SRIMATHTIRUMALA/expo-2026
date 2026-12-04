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


def _fetch_lead_records(
    db: Session,
    category: Optional[str] = None,
    priority: Optional[str] = None,
) -> List[Dict[str, Any]]:
    participants = db.scalars(
        select(Participant)
        .options(joinedload(Participant.refined_lead), joinedload(Participant.follow_up))
        .order_by(Participant.submitted_at.desc())
    ).all()

    rows: List[Dict[str, Any]] = []
    for p in participants:
        rl = p.refined_lead
        fu = p.follow_up
        lead_priority = fu.lead_priority if fu else "Low"
        if category and category != "All" and p.category != category:
            continue
        if priority and priority != "All" and lead_priority != priority:
            continue
        rows.append(
            {
                "Participant Code": p.participant_code,
                "Submitted At (UTC)": p.submitted_at.strftime("%Y-%m-%d %H:%M:%S") if p.submitted_at else "",
                "Segment": rl.standardized_category if rl else p.category,
                "Selected Category": p.category,
                "Standardized Name": rl.standardized_name if rl else p.full_name,
                "Standardized Company": (rl.standardized_company if rl else p.company_name) or "",
                "Standardized Business": (rl.standardized_business if rl else p.business) or "",
                "Normalized Mobile": rl.normalized_mobile if rl else p.mobile_number,
                "Normalized Email": (rl.normalized_email if rl else p.email) or "",
                "Standardized Location": rl.standardized_location if rl else p.location,
                "Duplicate Status": rl.duplicate_status if rl else "unique",
                "Duplicate Group": (rl.duplicate_group_id if rl else "") or "",
                "Similarity Score (%)": float(rl.similarity_score) if (rl and rl.similarity_score is not None) else "",
                "Data Quality": rl.data_quality_status if rl else "clean",
                "Lead Priority": fu.lead_priority if fu else "Low",
                "Follow-up Status": fu.follow_up_status if fu else "New",
                "Office Visit Status": fu.office_visit_status if fu else "Not Confirmed",
                "Registration Status": fu.registration_status if fu else "Pending Verification",
                "Notes": (fu.notes if fu else "") or "",
                "Original Name": p.full_name,
                "Original Company": p.company_name or "",
                "Original Business": p.business or "",
                "Original Mobile": p.mobile_number,
                "Original Email": p.email or "",
                "Original Location": p.location,
                "Campaign Source": p.campaign_source,
            }
        )
    return rows


def generate_csv_export(
    db: Session,
    category: Optional[str] = None,
    priority: Optional[str] = None,
) -> str:
    rows = _fetch_lead_records(db, category=category, priority=priority)
    df = pd.DataFrame(rows)
    if df.empty:
        df = pd.DataFrame(
            columns=pd.Index(
                [
                    "Participant Code",
                    "Submitted At (UTC)",
                    "Segment",
                    "Selected Category",
                    "Standardized Name",
                    "Standardized Company",
                    "Standardized Business",
                    "Normalized Mobile",
                    "Normalized Email",
                    "Standardized Location",
                    "Duplicate Status",
                    "Data Quality",
                    "Lead Priority",
                    "Follow-up Status",
                    "Office Visit Status",
                    "Registration Status",
                    "Notes",
                ]
            )
        )
    buf = StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue()


def _style_worksheet(ws, header_fill_hex: str = "064E3B") -> None:
    header_fill = PatternFill(start_color=header_fill_hex, end_color=header_fill_hex, fill_type="solid")
    header_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    alt_fill = PatternFill(start_color="F0FDF4", end_color="F0FDF4", fill_type="solid")
    body_font = Font(name="Calibri", size=10, color="0F172A")

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions

    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
    ws.row_dimensions[1].height = 26

    for row_idx in range(2, ws.max_row + 1):
        for cell in ws[row_idx]:
            cell.font = body_font
            cell.alignment = Alignment(horizontal="left", vertical="top", wrap_text=True)
            if row_idx % 2 == 0:
                cell.fill = alt_fill

    for col_idx in range(1, ws.max_column + 1):
        col_letter = get_column_letter(col_idx)
        max_len = 12
        for row_idx in range(1, min(ws.max_row + 1, 250)):
            val = ws.cell(row=row_idx, column=col_idx).value
            if val is not None:
                max_len = max(max_len, min(len(str(val)) + 3, 42))
        ws.column_dimensions[col_letter].width = max_len


def _write_df_sheet(wb: Workbook, title: str, df: pd.DataFrame, header_hex: str = "064E3B") -> None:
    ws = wb.create_sheet(title=title)
    if df.empty:
        ws.append(list(df.columns) if len(df.columns) > 0 else ["No Data Available"])
    else:
        ws.append(list(df.columns))
        for record in df.itertuples(index=False, name=None):
            ws.append(list(record))
    _style_worksheet(ws, header_fill_hex=header_hex)


def generate_excel_export(
    db: Session,
    category: Optional[str] = None,
    priority: Optional[str] = None,
) -> bytes:
    analytics = compute_analytics(db)
    rows = _fetch_lead_records(db, category=category, priority=priority)
    all_df = pd.DataFrame(rows)

    wb = Workbook()
    default_ws = wb.active
    assert default_ws is not None
    default_ws.title = "Executive Summary"

    # Sheet 1: Executive Summary
    summary = analytics["summary"]
    summary_rows = [
        ("Report Title", "MB Solar Discover 2026 - RE-NXT Expo Lead & Engagement Report"),
        ("Company", "MB Solar Hub (India's #1 Solar Aggregator Platform)"),
        ("Total Unique Visitors (Sessions)", summary["total_unique_visitors"]),
        ("Total Interaction Events", summary["total_interaction_events"]),
        ("Total Leads Submitted", summary["total_leads_submitted"]),
        ("Lead Conversion Rate (%)", summary["lead_conversion_rate"]),
        ("Total Outbound Website Clicks (First-Party)", summary["total_outbound_website_clicks"]),
        ("Unique Visitors Clicking Website Link", summary["unique_outbound_website_visitors"]),
        ("Average Unique Flashcards Unlocked", summary["avg_unique_cards_unlocked"]),
        ("Clean Leads", summary["clean_leads"]),
        ("Exact Duplicates Flagged", summary["exact_duplicates"]),
        ("Potential Fuzzy Duplicates Flagged", summary["potential_duplicates"]),
        ("High Priority Leads", summary["high_priority_leads"]),
        ("Tracking Note", analytics["tracking_disclaimer"]),
    ]
    default_ws.append(["Metric", "Value"])
    for k, v in summary_rows:
        default_ws.append([k, v])
    _style_worksheet(default_ws, header_fill_hex="0F172A")

    # Sheet 2: Refined Leads
    refined_cols = [
        "Participant Code",
        "Submitted At (UTC)",
        "Segment",
        "Standardized Name",
        "Standardized Company",
        "Standardized Business",
        "Normalized Mobile",
        "Normalized Email",
        "Standardized Location",
        "Duplicate Status",
        "Data Quality",
        "Lead Priority",
        "Follow-up Status",
        "Office Visit Status",
        "Registration Status",
        "Notes",
    ]
    refined_df = (
        pd.DataFrame(all_df.loc[:, refined_cols])
        if not all_df.empty
        else pd.DataFrame(columns=pd.Index(refined_cols))
    )
    _write_df_sheet(wb, "Refined Leads", refined_df, header_hex="064E3B")

    # Sheet 3: Duplicate Review
    dup_cols = [
        "Participant Code",
        "Duplicate Status",
        "Duplicate Group",
        "Similarity Score (%)",
        "Standardized Name",
        "Standardized Company",
        "Normalized Mobile",
        "Normalized Email",
        "Standardized Location",
        "Submitted At (UTC)",
    ]
    if not all_df.empty:
        dup_mask = all_df["Duplicate Status"].isin(["exact_duplicate", "potential_duplicate"])
        dup_df = pd.DataFrame(all_df.loc[dup_mask, dup_cols])
    else:
        dup_df = pd.DataFrame(columns=pd.Index(dup_cols))
    _write_df_sheet(wb, "Duplicate Review", dup_df, header_hex="B45309")

    # Sheet 4: Category & Funnel Analytics
    cat_df = pd.DataFrame(analytics["category_breakdown"])
    if cat_df.empty:
        cat_df = pd.DataFrame(columns=pd.Index(["category", "segment", "sessions", "leads", "conversion_rate"]))
    cat_df = pd.DataFrame(
        cat_df.rename(
            columns={
                "category": "Selected Category",
                "segment": "Business Segment",
                "sessions": "Visitor Sessions",
                "leads": "Submitted Leads",
                "conversion_rate": "Conversion Rate (%)",
            }
        )
    )
    _write_df_sheet(wb, "Category Analytics", cat_df, header_hex="0F172A")

    # Sheet 5: Funnel & Outbound Clicks
    funnel_df = pd.DataFrame(analytics["funnel"])
    if not funnel_df.empty:
        funnel_df = pd.DataFrame(
            funnel_df.rename(
                columns={
                    "stage": "Event Key",
                    "label": "Funnel Stage",
                    "unique_visitors": "Unique Visitors",
                    "total_events": "Total Events",
                }
            )
        )
    _write_df_sheet(wb, "Funnel & Clickstream", funnel_df, header_hex="064E3B")

    # Sheet 6: Raw Submissions (Untouched Audit Trail)
    raw_cols = [
        "Participant Code",
        "Submitted At (UTC)",
        "Selected Category",
        "Original Name",
        "Original Company",
        "Original Business",
        "Original Mobile",
        "Original Email",
        "Original Location",
        "Campaign Source",
    ]
    raw_df = (
        pd.DataFrame(all_df.loc[:, raw_cols])
        if not all_df.empty
        else pd.DataFrame(columns=pd.Index(raw_cols))
    )
    _write_df_sheet(wb, "Raw Submissions", raw_df, header_hex="334155")

    out = BytesIO()
    wb.save(out)
    return out.getvalue()
