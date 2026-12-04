import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  Loader2,
  Lock,
  LogOut,
  MousePointerClick,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  adminFetch,
  apiUrl,
  downloadAdminFile,
  getAdminToken,
  setAdminToken,
} from "../services/api";

interface LeadItem {
  participant_id: string;
  participant_code: string;
  full_name: string;
  company_name: string | null;
  category: string;
  business: string | null;
  mobile_number: string;
  email: string | null;
  location: string;
  submitted_at: string;
  standardized_name: string | null;
  standardized_company: string | null;
  standardized_category: string | null;
  standardized_business: string | null;
  normalized_mobile: string | null;
  normalized_email: string | null;
  standardized_location: string | null;
  duplicate_status: string;
  duplicate_group_id: string | null;
  matched_participant_id: string | null;
  similarity_score: number | null;
  data_quality_status: string;
  follow_up_status: string;
  office_visit_status: string;
  registration_status: string;
  lead_priority: string;
  notes: string | null;
}

interface AnalyticsResponse {
  summary: {
    total_unique_visitors: number;
    total_interaction_events: number;
    total_leads_submitted: number;
    lead_conversion_rate: number;
    total_outbound_website_clicks: number;
    unique_outbound_website_visitors: number;
    avg_unique_cards_unlocked: number;
    exact_duplicates: number;
    potential_duplicates: number;
    clean_leads: number;
    high_priority_leads: number;
  };
  funnel: Array<{ stage: string; label: string; unique_visitors: number; total_events: number }>;
  category_breakdown: Array<{
    category: string;
    segment: string;
    sessions: number;
    leads: number;
    conversion_rate: number;
  }>;
  outbound_by_source: Array<{ source_page: string; total_clicks: number; unique_visitors: number }>;
  flashcard_engagement: Array<{
    category: string;
    card_id: string;
    unique_visitors: number;
    total_taps: number;
  }>;
  top_locations: Array<{ location: string; count: number }>;
  top_business_themes: Array<{ keyword: string; count: number }>;
  tracking_disclaimer: string;
}

interface DuplicateGroupItem {
  lead: LeadItem;
  matched_lead: LeadItem | null;
  similarity_score: number | null;
  duplicate_status: string;
  duplicate_group_id: string | null;
}

const CHART_COLORS = ["#10B981", "#F59E0B", "#38BDF8", "#FDE047", "#34D399", "#A78BFA"];

export function AdminDashboardPage() {
  const [token, setToken] = useState<string | null>(() => getAdminToken());
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState<"analytics" | "leads" | "duplicates">("analytics");
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateGroupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [processingData, setProcessingData] = useState(false);
  const [extractingType, setExtractingType] = useState<"excel" | "csv" | "sqlite" | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [dupFilter, setDupFilter] = useState("All");

  // Follow-up Edit Drawer
  const [editingLead, setEditingLead] = useState<LeadItem | null>(null);
  const [editFollowUpStatus, setEditFollowUpStatus] = useState("New");
  const [editOfficeVisit, setEditOfficeVisit] = useState("Not Confirmed");
  const [editRegistration, setEditRegistration] = useState("Pending Verification");
  const [editPriority, setEditPriority] = useState("Low");
  const [editNotes, setEditNotes] = useState("");
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const loadDashboardData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [analyticsRes, leadsRes, dupsRes] = await Promise.all([
        adminFetch<AnalyticsResponse>("/api/admin/analytics"),
        adminFetch<LeadItem[]>("/api/admin/leads"),
        adminFetch<{ total_flagged: number; items: DuplicateGroupItem[] }>("/api/admin/duplicates"),
      ]);
      setAnalytics(analyticsRes);
      setLeads(leadsRes);
      setDuplicates(dupsRes.items);
    } catch (err) {
      if (err instanceof Error && err.message === "UNAUTHORIZED") {
        setToken(null);
      } else {
        showToast("Failed to refresh dashboard data.");
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch(apiUrl("/api/admin/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.detail || "Invalid credentials.");
      }
      setAdminToken(body.access_token);
      setToken(body.access_token);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setToken(null);
    setAnalytics(null);
    setLeads([]);
  };

  const handleProcessData = async () => {
    setProcessingData(true);
    try {
      const res = await adminFetch<{ total_processed: number; potential_duplicates: number }>(
        "/api/admin/process-data",
        { method: "POST" }
      );
      showToast(
        `Refined ${res.total_processed} records (${res.potential_duplicates} fuzzy matches flagged).`
      );
      await loadDashboardData();
    } catch {
      showToast("Failed to run data refinement pipeline.");
    } finally {
      setProcessingData(false);
    }
  };

  const openEditDrawer = (lead: LeadItem) => {
    setEditingLead(lead);
    setEditFollowUpStatus(lead.follow_up_status);
    setEditOfficeVisit(lead.office_visit_status);
    setEditRegistration(lead.registration_status);
    setEditPriority(lead.lead_priority);
    setEditNotes(lead.notes || "");
  };

  const handleSaveFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingLead) return;
    setSavingFollowUp(true);
    try {
      await adminFetch(`/api/admin/follow-ups/${editingLead.participant_id}`, {
        method: "PATCH",
        body: JSON.stringify({
          follow_up_status: editFollowUpStatus,
          office_visit_status: editOfficeVisit,
          registration_status: editRegistration,
          lead_priority: editPriority,
          notes: editNotes,
        }),
      });
      setEditingLead(null);
      showToast("Follow-up status updated.");
      await loadDashboardData();
    } catch {
      showToast("Could not update follow-up status.");
    } finally {
      setSavingFollowUp(false);
    }
  };

  const handleExtractDownload = async (format: "excel" | "csv" | "sqlite") => {
    setExtractingType(format);
    try {
      const params = new URLSearchParams({ auto_refine: "true" });
      if (categoryFilter !== "All") params.set("category", categoryFilter);
      if (priorityFilter !== "All") params.set("priority", priorityFilter);

      if (format === "excel") {
        await downloadAdminFile(
          `/api/admin/export/excel?${params.toString()}`,
          "mb_solar_discover_refined_leads.xlsx"
        );
        showToast("Cleaned & converted Excel report downloaded.");
        await loadDashboardData();
      } else if (format === "csv") {
        await downloadAdminFile(
          `/api/admin/export/csv?${params.toString()}`,
          "mb_solar_discover_refined_leads.csv"
        );
        showToast("Cleaned & converted CSV report downloaded.");
        await loadDashboardData();
      } else {
        await downloadAdminFile(
          "/api/admin/export/sqlite-backup",
          "mb_solar_discover_expo_backup.db"
        );
        showToast("SQLite database backup downloaded.");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to extract data.");
    } finally {
      setExtractingType(null);
    }
  };

  const handleMarkDistinct = async (participantId: string) => {
    try {
      await adminFetch(`/api/admin/leads/${participantId}`, {
        method: "PATCH",
        body: JSON.stringify({ duplicate_status: "verified_distinct" }),
      });
      showToast("Marked as verified distinct record.");
      await loadDashboardData();
    } catch {
      showToast("Failed to update duplicate status.");
    }
  };

  const filteredLeads = leads.filter((l) => {
    if (categoryFilter !== "All" && l.category !== categoryFilter) return false;
    if (priorityFilter !== "All" && l.lead_priority !== priorityFilter) return false;
    if (dupFilter !== "All" && l.duplicate_status !== dupFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${l.participant_code} ${l.full_name} ${l.company_name || ""} ${
        l.business || ""
      } ${l.location} ${l.mobile_number}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!token) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#071324] px-4 py-10 text-slate-50">
        <div className="solar-glass w-full max-w-md rounded-3xl p-6 shadow-2xl sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <img
              src="/images/mb-solar-hub-logo.svg"
              alt="MB Solar Hub"
              className="h-11 w-11 rounded-xl"
            />
            <div>
              <h1 className="font-display text-xl font-bold text-white">Management Portal</h1>
              <p className="text-xs text-amber-300">MB Solar Discover 2026 • Lead Intelligence</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {loginError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/15 p-3 text-xs text-rose-200">
                {loginError}
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@mbsolarhub.com"
                className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Password
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 px-5 py-3.5 font-display text-sm font-bold text-slate-950 transition hover:brightness-105 disabled:opacity-60"
            >
              {loggingIn ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              <span>{loggingIn ? "Signing In..." : "Sign In to Dashboard"}</span>
            </button>
          </form>

          <div className="mt-6 border-t border-white/10 pt-4 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Visitor Experience
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const summary = analytics?.summary;

  return (
    <div className="min-h-screen bg-[#071324] text-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#071324]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/images/mb-solar-hub-logo.svg"
              alt="MB Solar Hub"
              className="h-9 w-9 rounded-xl"
            />
            <div>
              <h1 className="font-display text-base font-bold text-white sm:text-lg">
                MB Solar Discover • Management Intelligence
              </h1>
              <p className="text-[11px] text-emerald-300">RE-NXT Expo 2026, Vijayawada</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleProcessData}
              disabled={processingData}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${processingData ? "animate-spin" : ""}`} />
              <span>Run Data Refinement</span>
            </button>

            <button
              type="button"
              onClick={() => handleExtractDownload("excel")}
              disabled={extractingType !== null}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:brightness-105 disabled:opacity-60"
            >
              {extractingType === "excel" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5" />
              )}
              <span>Extract &amp; Download Excel</span>
            </button>

            <button
              type="button"
              onClick={() => handleExtractDownload("csv")}
              disabled={extractingType !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10 disabled:opacity-60"
            >
              {extractingType === "csv" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-400/40 bg-[#064E3B] px-4 py-3 text-xs font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* KPI Grid */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 sm:gap-4">
          <div className="solar-glass rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Unique Visitors</span>
              <Users className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-white">
              {summary?.total_unique_visitors ?? 0}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {summary?.total_interaction_events ?? 0} total events
            </div>
          </div>

          <div className="solar-glass rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Leads Submitted</span>
              <CheckCircle2 className="h-4 w-4 text-amber-300" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-white">
              {summary?.total_leads_submitted ?? 0}
            </div>
            <div className="mt-0.5 text-[11px] text-emerald-300">
              {summary?.lead_conversion_rate ?? 0}% conversion
            </div>
          </div>

          <div className="solar-glass rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Outbound Clicks</span>
              <MousePointerClick className="h-4 w-4 text-sky-300" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-white">
              {summary?.total_outbound_website_clicks ?? 0}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {summary?.unique_outbound_website_visitors ?? 0} unique visitors
            </div>
          </div>

          <div className="solar-glass rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Avg Cards Unlocked</span>
              <Sparkles className="h-4 w-4 text-yellow-300" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-white">
              {summary?.avg_unique_cards_unlocked ?? 0} / 4
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">Unique per session</div>
          </div>

          <div className="solar-glass rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Flagged Duplicates</span>
              <AlertTriangle className="h-4 w-4 text-amber-400" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-amber-300">
              {(summary?.exact_duplicates ?? 0) + (summary?.potential_duplicates ?? 0)}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {summary?.exact_duplicates ?? 0} exact / {summary?.potential_duplicates ?? 0} fuzzy
            </div>
          </div>

          <div className="solar-glass rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>High Priority</span>
              <ExternalLink className="h-4 w-4 text-emerald-300" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-emerald-300">
              {summary?.high_priority_leads ?? 0}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              {summary?.clean_leads ?? 0} clean leads
            </div>
          </div>
        </div>

        {/* Data Extract & Convert Panel */}
        <div className="solar-emerald-glass mt-4 flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <h2 className="font-display text-sm font-bold text-white sm:text-base">
                Extract &amp; Convert Collected Data
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              Automatically cleans whitespace, normalizes +91 mobiles, flags RapidFuzz duplicates,
              and exports multi-sheet Excel, CSV, or a raw SQLite backup.
              {(categoryFilter !== "All" || priorityFilter !== "All") && (
                <span className="ml-1 font-semibold text-amber-200">
                  (Active filter: {categoryFilter} / {priorityFilter})
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleExtractDownload("excel")}
              disabled={extractingType !== null}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-60"
            >
              {extractingType === "excel" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-3.5 w-3.5" />
              )}
              <span>Extract Clean Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={() => handleExtractDownload("csv")}
              disabled={extractingType !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300/40 bg-emerald-500/20 px-3.5 py-2.5 text-xs font-semibold text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-60"
            >
              {extractingType === "csv" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>Extract Clean CSV</span>
            </button>

            <button
              type="button"
              onClick={() => handleExtractDownload("sqlite")}
              disabled={extractingType !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/15 disabled:opacity-60"
            >
              {extractingType === "sqlite" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Database className="h-3.5 w-3.5 text-amber-300" />
              )}
              <span>Backup SQLite (.db)</span>
            </button>
          </div>
        </div>

        {/* Tracking Disclaimer */}
        {analytics?.tracking_disclaimer && (
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs text-slate-300">
            <strong className="text-amber-300">Measurement Note:</strong>{" "}
            {analytics.tracking_disclaimer}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
          {[
            { id: "analytics", label: "Analytics & Funnel" },
            { id: "leads", label: `Refined Leads (${leads.length})` },
            { id: "duplicates", label: `Duplicate Review (${duplicates.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === tab.id
                  ? "bg-amber-400 text-slate-950 shadow-md"
                  : "bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {tab.label}
            </button>
          ))}

          {loading && <Loader2 className="ml-auto h-4 w-4 animate-spin text-amber-300" />}
        </div>

        {/* TAB 1: ANALYTICS */}
        {activeTab === "analytics" && analytics && (
          <div className="mt-6 space-y-6">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Funnel Chart */}
              <div className="solar-glass rounded-2xl p-5">
                <h2 className="mb-4 font-display text-base font-bold text-white">
                  Visitor Engagement &amp; Conversion Funnel (Unique Visitors)
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.funnel}
                      layout="vertical"
                      margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis type="number" stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={145}
                        stroke="#cbd5e1"
                        fontSize={11}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0B1D36",
                          borderColor: "rgba(255,255,255,0.15)",
                          borderRadius: 12,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="unique_visitors" name="Unique Visitors" fill="#10B981" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Category Breakdown */}
              <div className="solar-glass rounded-2xl p-5">
                <h2 className="mb-4 font-display text-base font-bold text-white">
                  Category Sessions vs. Submitted Leads
                </h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.category_breakdown}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                      <XAxis dataKey="category" stroke="#cbd5e1" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0B1D36",
                          borderColor: "rgba(255,255,255,0.15)",
                          borderRadius: 12,
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="sessions" name="Sessions" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="leads" name="Submitted Leads" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Outbound Website Clicks by Source */}
              <div className="solar-glass rounded-2xl p-5">
                <h3 className="mb-3 font-display text-sm font-bold text-white">
                  Outbound Website Clicks by Source
                </h3>
                {analytics.outbound_by_source.length === 0 ? (
                  <p className="text-xs text-slate-400">No outbound clicks recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {analytics.outbound_by_source.map((item, idx) => (
                      <div
                        key={item.source_page}
                        className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-xs"
                      >
                        <span className="font-medium capitalize text-slate-200">
                          {item.source_page.replace(/_/g, " ")}
                        </span>
                        <span
                          className="rounded-full px-2.5 py-0.5 font-bold"
                          style={{
                            backgroundColor: `${CHART_COLORS[idx % CHART_COLORS.length]}22`,
                            color: CHART_COLORS[idx % CHART_COLORS.length],
                          }}
                        >
                          {item.total_clicks} clicks ({item.unique_visitors} unique)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Locations */}
              <div className="solar-glass rounded-2xl p-5">
                <h3 className="mb-3 font-display text-sm font-bold text-white">
                  Top Participant Locations
                </h3>
                {analytics.top_locations.length === 0 ? (
                  <p className="text-xs text-slate-400">No location data yet.</p>
                ) : (
                  <div className="space-y-2">
                    {analytics.top_locations.map((loc) => (
                      <div
                        key={loc.location}
                        className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 text-xs"
                      >
                        <span className="text-slate-200">{loc.location}</span>
                        <span className="font-bold text-amber-300">{loc.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Business Themes from Free-text Field */}
              <div className="solar-glass rounded-2xl p-5">
                <h3 className="mb-3 font-display text-sm font-bold text-white">
                  Common Business Focus Keywords
                </h3>
                {analytics.top_business_themes.length === 0 ? (
                  <p className="text-xs text-slate-400">No business keywords collected yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {analytics.top_business_themes.map((kw) => (
                      <span
                        key={kw.keyword}
                        className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200"
                      >
                        {kw.keyword} ({kw.count})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: REFINED LEADS */}
        {activeTab === "leads" && (
          <div className="mt-6 space-y-4">
            {/* Filters */}
            <div className="solar-glass flex flex-wrap items-center gap-3 rounded-2xl p-4">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, company, business, location, mobile..."
                  className="w-full rounded-xl border border-white/15 bg-slate-900/75 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none sm:text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Filter className="h-4 w-4 text-slate-400" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-slate-900/75 px-3 py-2 text-xs text-white"
                >
                  <option value="All">All Categories</option>
                  <option value="Manufacturer">Manufacturer</option>
                  <option value="Vendor">Vendor</option>
                  <option value="Customer">Customer</option>
                  <option value="Installer & AMC">Installer &amp; AMC</option>
                  <option value="Distributor">Distributor</option>
                  <option value="Other">Other</option>
                </select>

                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-slate-900/75 px-3 py-2 text-xs text-white"
                >
                  <option value="All">All Priorities</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>

                <select
                  value={dupFilter}
                  onChange={(e) => setDupFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-slate-900/75 px-3 py-2 text-xs text-white"
                >
                  <option value="All">All Quality</option>
                  <option value="unique">Unique</option>
                  <option value="exact_duplicate">Exact Duplicate</option>
                  <option value="potential_duplicate">Potential Duplicate</option>
                  <option value="verified_distinct">Verified Distinct</option>
                </select>
              </div>
            </div>

            {/* Leads Table */}
            <div className="solar-glass overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[900px] text-left text-xs sm:text-sm">
                <thead className="border-b border-white/10 bg-white/5 text-xs uppercase text-slate-300">
                  <tr>
                    <th className="px-4 py-3">Code / Date</th>
                    <th className="px-4 py-3">Participant</th>
                    <th className="px-4 py-3">Segment &amp; Business</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Quality</th>
                    <th className="px-4 py-3">Priority &amp; Follow-up</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredLeads.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        No matching leads found.
                      </td>
                    </tr>
                  ) : (
                    filteredLeads.map((lead) => (
                      <tr key={lead.participant_id} className="hover:bg-white/[0.03]">
                        <td className="px-4 py-3 align-top">
                          <div className="font-mono text-xs font-semibold text-amber-300">
                            {lead.participant_code}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {new Date(lead.submitted_at).toLocaleString()}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-semibold text-white">
                            {lead.standardized_name || lead.full_name}
                          </div>
                          <div className="text-xs text-slate-300">
                            {lead.standardized_company || lead.company_name || "Individual"}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {lead.standardized_location || lead.location}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span className="inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                            {lead.standardized_category || lead.category}
                          </span>
                          <div className="mt-1 max-w-[220px] text-xs text-slate-300">
                            {lead.standardized_business || lead.business || "—"}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <div className="font-mono text-xs text-slate-100">
                            {lead.normalized_mobile || lead.mobile_number}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {lead.normalized_email || lead.email || "No email"}
                          </div>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              lead.duplicate_status === "unique" ||
                              lead.duplicate_status === "verified_distinct"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {lead.duplicate_status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3 align-top">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              lead.lead_priority === "High"
                                ? "bg-rose-500/25 text-rose-200"
                                : lead.lead_priority === "Medium"
                                ? "bg-amber-400/25 text-amber-200"
                                : "bg-slate-700 text-slate-200"
                            }`}
                          >
                            {lead.lead_priority}
                          </span>
                          <div className="mt-1 text-[11px] text-slate-300">
                            {lead.follow_up_status} • {lead.registration_status}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(lead)}
                            className="rounded-lg border border-amber-400/35 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/25"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: DUPLICATE REVIEW */}
        {activeTab === "duplicates" && (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-100">
              RapidFuzz fuzzy matching flags possible duplicate company names or matching contact
              numbers for human review. Different representatives belonging to the same company are
              preserved and never deleted automatically.
            </div>

            {duplicates.length === 0 ? (
              <div className="solar-glass rounded-2xl p-8 text-center text-sm text-slate-400">
                No exact or potential duplicates flagged right now.
              </div>
            ) : (
              <div className="space-y-3">
                {duplicates.map((item) => (
                  <div
                    key={item.lead.participant_id}
                    className="solar-glass flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center"
                  >
                    <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="rounded-xl bg-white/5 p-3.5">
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-mono text-amber-300">
                            {item.lead.participant_code}
                          </span>
                          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                            {item.duplicate_status.replace("_", " ")} (
                            {item.similarity_score ?? 100}%)
                          </span>
                        </div>
                        <div className="font-semibold text-white">{item.lead.full_name}</div>
                        <div className="text-xs text-slate-300">
                          {item.lead.company_name || "Individual"} • {item.lead.location}
                        </div>
                        <div className="mt-1 font-mono text-xs text-emerald-300">
                          {item.lead.mobile_number}
                        </div>
                      </div>

                      {item.matched_lead && (
                        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5">
                          <div className="mb-1 text-[11px] font-semibold uppercase text-slate-400">
                            Matched Existing Record ({item.matched_lead.participant_code})
                          </div>
                          <div className="font-semibold text-white">
                            {item.matched_lead.full_name}
                          </div>
                          <div className="text-xs text-slate-300">
                            {item.matched_lead.company_name || "Individual"} •{" "}
                            {item.matched_lead.location}
                          </div>
                          <div className="mt-1 font-mono text-xs text-slate-300">
                            {item.matched_lead.mobile_number}
                          </div>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleMarkDistinct(item.lead.participant_id)}
                      className="shrink-0 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Mark Verified Distinct
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Follow-up Modal */}
      {editingLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="solar-glass w-full max-w-lg rounded-3xl p-6 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <span className="font-mono text-xs text-amber-300">
                  {editingLead.participant_code}
                </span>
                <h3 className="font-display text-xl font-bold text-white">
                  {editingLead.standardized_name || editingLead.full_name}
                </h3>
                <p className="text-xs text-slate-300">
                  {editingLead.standardized_company || editingLead.company_name || "Customer"} •{" "}
                  {editingLead.normalized_mobile || editingLead.mobile_number}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingLead(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFollowUp} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Lead Priority</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">Follow-up Status</label>
                  <select
                    value={editFollowUpStatus}
                    onChange={(e) => setEditFollowUpStatus(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                  >
                    <option value="New">New</option>
                    <option value="Contacted">Contacted</option>
                    <option value="Discussion Ongoing">Discussion Ongoing</option>
                    <option value="Follow-up Scheduled">Follow-up Scheduled</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">Office Visit Status</label>
                  <select
                    value={editOfficeVisit}
                    onChange={(e) => setEditOfficeVisit(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                  >
                    <option value="Not Confirmed">Not Confirmed</option>
                    <option value="Invited">Invited</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">Registration Status</label>
                  <select
                    value={editRegistration}
                    onChange={(e) => setEditRegistration(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white"
                  >
                    <option value="Pending Verification">Pending Verification</option>
                    <option value="Unknown">Unknown</option>
                    <option value="Interested">Interested</option>
                    <option value="Registered">Registered</option>
                    <option value="Not Applicable">Not Applicable</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Follow-up Notes</label>
                <textarea
                  rows={3}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Record discussion summary or onboarding next steps..."
                  className="w-full rounded-xl border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingLead(null)}
                  className="rounded-xl border border-white/15 px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFollowUp}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:brightness-105 disabled:opacity-60"
                >
                  {savingFollowUp && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Save Follow-up
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
