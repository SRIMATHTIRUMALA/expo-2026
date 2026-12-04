import { FormCategory } from "../data/solarContent";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const SESSION_STORAGE_KEY = "mb_solar_discover_session_id";
const ADMIN_TOKEN_KEY = "mb_solar_discover_admin_token";

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export async function ensureVisitorSession(selectedCategory?: FormCategory): Promise<string> {
  const existing = sessionStorage.getItem(SESSION_STORAGE_KEY);
  if (existing) {
    return existing;
  }

  const res = await fetch(apiUrl("/api/sessions"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      selected_category: selectedCategory ?? null,
      campaign_source: "renxt_expo_2026",
    }),
  });

  if (!res.ok) {
    throw new Error("Could not initialize visitor session.");
  }

  const data = await res.json();
  sessionStorage.setItem(SESSION_STORAGE_KEY, data.session_id);
  return data.session_id as string;
}

export function getStoredSessionId(): string | null {
  return sessionStorage.getItem(SESSION_STORAGE_KEY);
}

export async function trackEvent(params: {
  event_type:
    | "landing_view"
    | "category_selected"
    | "flashcard_opened"
    | "flashcard_completed"
    | "contact_form_opened"
    | "contact_form_submitted"
    | "website_clicked"
    | "website_redirected";
  source_page: string;
  category?: FormCategory | null;
  card_id?: string | null;
  participant_id?: string | null;
}): Promise<void> {
  try {
    const sessionId = await ensureVisitorSession(params.category ?? undefined);
    await fetch(apiUrl("/api/events"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        session_id: sessionId,
        participant_id: params.participant_id ?? null,
        event_type: params.event_type,
        category: params.category ?? null,
        card_id: params.card_id ?? null,
        source_page: params.source_page,
        campaign_source: "renxt_expo_2026",
      }),
      keepalive: true,
    });
  } catch {
    // Non-blocking telemetry: never interrupt visitor journey
  }
}

export function getWebsiteRedirectHref(params: {
  sourcePage: string;
  utmContent: string;
  category?: FormCategory | null;
}): string {
  const query = new URLSearchParams({
    source_page: params.sourcePage,
    utm_content: params.utmContent,
  });
  const sid = getStoredSessionId();
  if (sid) query.set("session_id", sid);
  if (params.category) query.set("category", params.category);
  return apiUrl(`/api/website-redirect?${query.toString()}`);
}

export interface SubmitParticipantPayload {
  session_id?: string | null;
  full_name: string;
  category: FormCategory;
  company_name?: string | null;
  business?: string | null;
  mobile_number: string;
  email?: string | null;
  location: string;
  idempotency_key: string;
}

export interface SubmitParticipantResult {
  participant_id: string;
  participant_code: string;
  session_id: string;
  redirect_url: string;
  already_submitted: boolean;
  message: string;
}

export async function submitParticipant(
  payload: SubmitParticipantPayload
): Promise<SubmitParticipantResult> {
  const sid = payload.session_id || (await ensureVisitorSession(payload.category).catch(() => null));

  const res = await fetch(apiUrl("/api/participants"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...payload,
      session_id: sid,
      campaign_source: "renxt_expo_2026",
    }),
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (Array.isArray(body?.detail)) {
      const firstMsg = body.detail[0]?.msg || "Please check your details and try again.";
      throw new Error(firstMsg.replace(/^Value error,\s*/i, ""));
    }
    throw new Error(body?.detail || "Unable to save your details. Please try again.");
  }

  return body as SubmitParticipantResult;
}

// --- Admin Auth & API ---

export function getAdminToken(): string | null {
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string | null): void {
  if (token) {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

export async function adminFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(apiUrl(path), { ...options, headers });
  if (res.status === 401) {
    setAdminToken(null);
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.detail || "Request failed.");
  }
  return (await res.json()) as T;
}

export async function downloadAdminFile(path: string, fallbackFilename: string): Promise<void> {
  const token = getAdminToken();
  const res = await fetch(apiUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (res.status === 401) {
    setAdminToken(null);
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    throw new Error("Failed to download report.");
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
