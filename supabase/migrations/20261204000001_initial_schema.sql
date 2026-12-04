-- MB Solar Discover 2026 - Supabase PostgreSQL Initial Schema
-- Event: RE-NXT Solar & Renewable Energy Expo 2026, Vijayawada
-- Follows Supabase & PostgreSQL security and indexing best practices.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Visitor Sessions
CREATE TABLE IF NOT EXISTS public.visitor_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    selected_category TEXT,
    campaign_source TEXT NOT NULL DEFAULT 'renxt_expo_2026',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_visitor_sessions_category CHECK (
        selected_category IS NULL OR selected_category IN (
            'Manufacturer', 'Vendor', 'Customer', 'Installer & AMC', 'Distributor', 'Other'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_visitor_sessions_created_at ON public.visitor_sessions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitor_sessions_selected_category ON public.visitor_sessions (selected_category);

-- 2. Participants (Raw Submitted Lead & Visitor Contact Data)
CREATE TABLE IF NOT EXISTS public.participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_code TEXT NOT NULL UNIQUE,
    session_id UUID REFERENCES public.visitor_sessions(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    company_name TEXT,
    category TEXT NOT NULL,
    business TEXT,
    mobile_number TEXT NOT NULL,
    email TEXT,
    location TEXT NOT NULL,
    campaign_source TEXT NOT NULL DEFAULT 'renxt_expo_2026',
    privacy_notice_version TEXT NOT NULL DEFAULT 'v1.0-renxt-2026',
    idempotency_key TEXT UNIQUE,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_participants_category CHECK (
        category IN ('Manufacturer', 'Vendor', 'Customer', 'Installer & AMC', 'Distributor', 'Other')
    )
);

CREATE INDEX IF NOT EXISTS idx_participants_session_id ON public.participants (session_id);
CREATE INDEX IF NOT EXISTS idx_participants_submitted_at ON public.participants (submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_participants_category ON public.participants (category);
CREATE INDEX IF NOT EXISTS idx_participants_mobile_number ON public.participants (mobile_number);

-- 3. Interaction Events (First-Party Clickstream & Funnel Tracking)
CREATE TABLE IF NOT EXISTS public.interaction_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES public.visitor_sessions(id) ON DELETE CASCADE,
    participant_id UUID REFERENCES public.participants(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    category TEXT,
    card_id TEXT,
    source_page TEXT NOT NULL,
    campaign_source TEXT NOT NULL DEFAULT 'renxt_expo_2026',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_interaction_events_type CHECK (
        event_type IN (
            'landing_view',
            'category_selected',
            'flashcard_opened',
            'flashcard_completed',
            'contact_form_opened',
            'contact_form_submitted',
            'website_clicked',
            'website_redirected'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_interaction_events_session_id ON public.interaction_events (session_id);
CREATE INDEX IF NOT EXISTS idx_interaction_events_participant_id ON public.interaction_events (participant_id);
CREATE INDEX IF NOT EXISTS idx_interaction_events_type_created ON public.interaction_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_interaction_events_session_card ON public.interaction_events (session_id, event_type, card_id);

-- 4. Refined Leads (Cleaned, Standardized & Deduplicated Output)
CREATE TABLE IF NOT EXISTS public.refined_leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id UUID NOT NULL UNIQUE REFERENCES public.participants(id) ON DELETE CASCADE,
    standardized_name TEXT NOT NULL,
    standardized_company TEXT,
    standardized_category TEXT NOT NULL,
    standardized_business TEXT,
    normalized_mobile TEXT NOT NULL,
    normalized_email TEXT,
    standardized_location TEXT NOT NULL,
    duplicate_status TEXT NOT NULL DEFAULT 'unique',
    duplicate_group_id TEXT,
    matched_participant_id UUID REFERENCES public.participants(id) ON DELETE SET NULL,
    similarity_score NUMERIC(5,2),
    data_quality_status TEXT NOT NULL DEFAULT 'clean',
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_refined_leads_category CHECK (
        standardized_category IN ('Manufacturers', 'Vendors', 'Customers', 'Installers & AMC', 'Distributors', 'Others')
    ),
    CONSTRAINT chk_refined_leads_duplicate_status CHECK (
        duplicate_status IN ('unique', 'exact_duplicate', 'potential_duplicate', 'verified_distinct')
    ),
    CONSTRAINT chk_refined_leads_quality_status CHECK (
        data_quality_status IN ('clean', 'needs_review', 'incomplete')
    )
);

CREATE INDEX IF NOT EXISTS idx_refined_leads_participant_id ON public.refined_leads (participant_id);
CREATE INDEX IF NOT EXISTS idx_refined_leads_matched_participant_id ON public.refined_leads (matched_participant_id);
CREATE INDEX IF NOT EXISTS idx_refined_leads_normalized_mobile ON public.refined_leads (normalized_mobile);
CREATE INDEX IF NOT EXISTS idx_refined_leads_duplicate_status ON public.refined_leads (duplicate_status);
CREATE INDEX IF NOT EXISTS idx_refined_leads_standardized_category ON public.refined_leads (standardized_category);

-- 5. Follow-Ups (Post-Expo Sales & Onboarding Pipeline)
CREATE TABLE IF NOT EXISTS public.follow_ups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_id UUID NOT NULL UNIQUE REFERENCES public.participants(id) ON DELETE CASCADE,
    follow_up_status TEXT NOT NULL DEFAULT 'New',
    office_visit_status TEXT NOT NULL DEFAULT 'Not Confirmed',
    registration_status TEXT NOT NULL DEFAULT 'Pending Verification',
    lead_priority TEXT NOT NULL DEFAULT 'Low',
    notes TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_follow_ups_status CHECK (
        follow_up_status IN ('New', 'Contacted', 'Discussion Ongoing', 'Follow-up Scheduled', 'Closed')
    ),
    CONSTRAINT chk_follow_ups_office_visit CHECK (
        office_visit_status IN ('Not Confirmed', 'Invited', 'Scheduled', 'Completed')
    ),
    CONSTRAINT chk_follow_ups_registration CHECK (
        registration_status IN ('Pending Verification', 'Unknown', 'Interested', 'Registered', 'Not Applicable')
    ),
    CONSTRAINT chk_follow_ups_priority CHECK (
        lead_priority IN ('High', 'Medium', 'Low')
    )
);

CREATE INDEX IF NOT EXISTS idx_follow_ups_participant_id ON public.follow_ups (participant_id);
CREATE INDEX IF NOT EXISTS idx_follow_ups_priority ON public.follow_ups (lead_priority);
CREATE INDEX IF NOT EXISTS idx_follow_ups_status ON public.follow_ups (follow_up_status);

-- 6. Admin Users (Secured Backend Authentication)
CREATE TABLE IF NOT EXISTS public.admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_login_at TIMESTAMPTZ,
    CONSTRAINT chk_admin_users_role CHECK (role IN ('admin', 'manager', 'viewer'))
);

-- Enable Row-Level Security (RLS) on all tables in public schema
ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interaction_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refined_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Restrict public Data API access: deny anon/authenticated direct reads & writes
-- All application traffic routes through the FastAPI backend using server-side credentials.
REVOKE ALL ON TABLE public.visitor_sessions FROM anon, authenticated;
REVOKE ALL ON TABLE public.participants FROM anon, authenticated;
REVOKE ALL ON TABLE public.interaction_events FROM anon, authenticated;
REVOKE ALL ON TABLE public.refined_leads FROM anon, authenticated;
REVOKE ALL ON TABLE public.follow_ups FROM anon, authenticated;
REVOKE ALL ON TABLE public.admin_users FROM anon, authenticated;

-- Updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_participants_updated_at ON public.participants;
CREATE TRIGGER trg_participants_updated_at
    BEFORE UPDATE ON public.participants
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_follow_ups_updated_at ON public.follow_ups;
CREATE TRIGGER trg_follow_ups_updated_at
    BEFORE UPDATE ON public.follow_ups
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();
