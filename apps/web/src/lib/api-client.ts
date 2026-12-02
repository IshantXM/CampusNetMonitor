export type Status = "open" | "acknowledged" | "investigating" | "resolved" | "closed";
export type Location = { id: string; building: string; floor: string };
export type Incident = { id: string; title: string; building: string; floor: string; category: string; severity: string;
  status: Status; next_status: Status | null; reports: number; created_at: string; is_demo: true };
export type AuthSession = { email: string; role: "SUPER_ADMIN" | "NETWORK_ENGINEER" | "VIEWER" };
export type Device = { id: string; name: string; status: string; building: { id: string; name: string };
  ipAddress?: string; macAddress?: string; firmwareVersion?: string };
export type Building = { id: string; name: string };
export type Alert = { id: string; title: string; createdAt: string; resolvedAt: string | null; device: Device };
export type Report = { id: string; incident_id: string; location_id: string; category: string; description: string; created_at: string; is_demo?: true };
export type TimelineEvent = { id: string; kind: string; note: string; created_at: string };
export type Sample = { id: string; captured_at: string; documented_event: boolean };
export type Model = { name: string; version: string; sha256?: string; task: string; dataset: string; source_doi: string;
  seed?: number; modalities: string[]; samples: Sample[]; limitations: string[] };
export type EvaluationMethod = "constant" | "isolation_forest" | "standard" | "dropout";
export type Evaluation = { model_version: string; model_sha256?: string; dataset?: string; evaluation?: string;
  test_captures: number; event_captures: number; deployed_seed: number;
  paired_seeds: number[]; conditions: { views: string[]; methods: Record<EvaluationMethod, { mean_ap: number; sd_ap: number | null }>;
    event_alerts: number; outside_alerts: number }[] };
export type Prediction = { prediction_id: string; created_at: string; model: { name: string; version: string; sha256?: string };
  task?: string; outcome: string; score: number; threshold: number; available_modalities: string[]; missing_modalities: string[];
  evidence: Record<string, number>; limitations: string[];
  provenance: { dataset: string; sample_id: string; captured_at: string; source_doi: string; documented_event: boolean } };
export type Detail = Incident & { report_examples: Report[]; events: TimelineEvent[]; predictions: Prediction[] };
export type Summary = { demo_mode?: true; active_incidents: number; total_reports: number;
  topology: { root: string; locations: Location[]; is_demo: true } };

let pendingRefresh: Promise<boolean> | undefined;

async function refreshSession() {
  if (!pendingRefresh) pendingRefresh = fetch("/api/auth/refresh", { method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/json" }, body: "{}" }).then(response => response.ok).catch(() => false)
      .finally(() => { pendingRefresh = undefined; });
  return pendingRefresh;
}

async function request<T>(url: string, payload?: object, signal?: AbortSignal, method?: string, mayRefresh = true): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal,
    ...(payload !== undefined ? { method: method ?? "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) } : {}) });
  if (response.status === 401 && mayRefresh && await refreshSession()) return request<T>(url, payload, signal, method, false);
  if (!response.ok) {
    const value = await response.json().catch(() => null);
    const id = response.headers.get("x-request-id");
    throw new Error(`${value?.detail ?? "Unable to complete request"}${id ? ` (request ${id})` : ""}`);
  }
  return response.json();
}

export async function api<T>(path: string, payload?: object, signal?: AbortSignal): Promise<T> {
  return request<T>(`/api/v1/${path}`, payload, signal, payload ? "POST" : undefined);
}

export async function securityApi<T>(path: string, payload?: object, signal?: AbortSignal, method = "POST"): Promise<T> {
  return request<T>(`/api/${path}`, payload, signal, method,
    !["auth/login", "auth/logout", "auth/refresh"].includes(path));
}
