"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Building2, Cpu, FilePlus2, Map, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import MobileMenu from "@/components/mobile-menu";
import { api, securityApi, type Alert, type AuthSession, type Building, type Device, type Detail, type Evaluation, type EvaluationMethod, type Incident, type Model, type Prediction, type Report, type Status, type Summary } from "@/lib/api-client";

const statuses: Status[] = ["open", "acknowledged", "investigating", "resolved", "closed"];
const categories = { slow_network: "Slow network", cannot_connect: "Cannot connect", weak_signal: "Weak signal", disconnects: "Frequent disconnects" };
const PAGE_SIZE = 25;
const dashboardLinks = [["Home", "/"], ["Overview", "/dashboard#overview"], ["Alerts", "/dashboard#alerts"],
  ["Incidents", "/dashboard#incident-centre"], ["Devices", "/dashboard#devices"], ["Analytics", "/dashboard#model"],
  ["User administration", "/dashboard#users"], ["New report", "/dashboard#new-report"]] as const;
const methods: readonly (readonly [EvaluationMethod, string])[] = [["constant", "Constant"],
  ["isolation_forest", "Isolation Forest"], ["standard", "Standard AE"], ["dropout", "Dropout AE"]];
const errorText = (error: unknown) => error instanceof Error ? error.message : "Unable to complete request";
const timestamp = (value: string) => new Date(value).toISOString().replace("T", " ").slice(0, 16) + " UTC";

export default function Dashboard() {
  const router = useRouter();
  const [account, setAccount] = useState<AuthSession>();
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [summary, setSummary] = useState<Summary>();
  const [model, setModel] = useState<Model>();
  const [devices, setDevices] = useState<Device[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [rows, setRows] = useState<Incident[]>();
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reportError, setReportError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [selected, setSelected] = useState<string>();
  const [detail, setDetail] = useState<Detail>();
  const [detailError, setDetailError] = useState("");
  const detailTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const session = await securityApi<AuthSession>("auth/session", undefined, signal);
        if (signal.aborted) return;
        setAccount(session); setAuthReady(true); setAuthError("");
        const params = new URLSearchParams({ sort, limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
        if (filter) params.set("status", filter);
        const calls: Promise<unknown>[] = [api<Summary>("dashboard/summary", undefined, signal),
          api<Model>("models/active", undefined, signal), api<Incident[]>(`incidents?${params}`, undefined, signal),
          securityApi<Device[]>("devices?limit=50", undefined, signal), securityApi<Alert[]>("alerts?limit=25", undefined, signal),
          securityApi<Building[]>("buildings", undefined, signal)];
        const [a, b, c, d, e, f] = await Promise.all(calls) as [Summary, Model, Incident[], Device[], Alert[], Building[]];
        if (signal.aborted) return;
        setSummary(a); setModel(b); setRows(c); setDevices(d); setAlerts(e); setBuildings(f); setError("");
      } catch (e) {
        if (signal.aborted) return;
        const message = errorText(e);
        if (/401|sign in|unauthorized/i.test(message)) {
          router.replace(`/login?next=${encodeURIComponent(`/dashboard${window.location.hash}`)}`); return;
        }
        setAuthReady(true); setAuthError(message); setError(message);
      }
    }
    void load();
    return () => controller.abort();
  }, [filter, sort, page, refresh, router]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    api<Detail>(`incidents/${selected}`, undefined, controller.signal).then(result => {
      if (!controller.signal.aborted) { setDetail(result); setDetailError(""); }
    }).catch(e => { if (!controller.signal.aborted) setDetailError(errorText(e)); });
    return () => controller.abort();
  }, [selected, refresh]);

  function openIncident(id: string) {
    if (id !== selected) setDetail(undefined);
    setSelected(id); setDetailError("");
    detailTitle.current?.focus();
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitting(true); setReportError(""); setNotice("");
    try {
      const report = await api<Report>("reports", Object.fromEntries(new FormData(form)));
      form.reset(); openIncident(report.incident_id);
      setFilter(""); setPage(0); setRefresh(x => x + 1); setNotice("Synthetic report saved and linked to the incident.");
    } catch (e) { setReportError(errorText(e)); }
    finally { setSubmitting(false); }
  }

  async function signOut() {
    try { await securityApi<void>("auth/logout", {}); router.replace("/"); router.refresh(); }
    catch (e) { setNotice(errorText(e)); }
  }

  async function resolveAlert(alertId: string) {
    try { await securityApi(`alerts/${alertId}/resolve`, {}); setNotice("Alert resolved and recorded in the security audit trail."); setRefresh(x => x + 1); }
    catch (e) { setNotice(errorText(e)); }
  }

  if (!authReady || !account) return <main className="auth-screen"><section className="auth-card"><h1>Campus network workspace</h1>
    <p role={authError ? "alert" : "status"}>{authError || "Verifying your staff session…"}</p>
    {authError && <Button variant="outline" onClick={() => setRefresh(x => x + 1)}>Retry</Button>}
    <p><Link className="text-button" href="/login?next=%2Fdashboard">Sign in to continue</Link></p>
  </section></main>;

  const filtered = rows?.filter(row => `${row.title} ${row.building} ${row.id}`.toLowerCase().includes(query.trim().toLowerCase()));
  const availableLinks = dashboardLinks.filter(([label]) => (label !== "User administration" || account.role === "SUPER_ADMIN")
    && (label !== "New report" || account.role !== "VIEWER"));
  return <div className="app-shell">
    <a className="skip-link" href="#overview">Skip to content</a>
    <aside className="sidebar">
      <Link className="brand" href="/" aria-label="Campus Net Monitor home"><div className="brand-mark"><Wifi size={19}/></div><div><strong>CampusNetMirror</strong><span>INCIDENT INTELLIGENCE</span></div></Link>
      <div className="nav-label">OPERATIONS</div>
      <nav aria-label="Workspace">
        <a className="nav-item active" href="#overview" aria-label="Overview"><Activity size={17}/>Overview</a>
        <a className="nav-item" href="#incident-centre" aria-label="Incident centre"><Activity size={17}/>Incidents</a>
        <a className="nav-item" href="#alerts" aria-label="Alerts"><Activity size={17}/>Alerts</a>
        <a className="nav-item" href="#devices" aria-label="Devices"><Map size={17}/>Devices</a>
        <a className="nav-item" href="#topology" aria-label="Campus topology"><Map size={17}/>Campus topology</a>
        <a className="nav-item" href="#model" aria-label="Research model"><Cpu size={17}/>Analytics</a>
        {account?.role === "SUPER_ADMIN" && <a className="nav-item" href="#users" aria-label="User administration"><Activity size={17}/>User administration</a>}
        {account && account.role !== "VIEWER" && <a className="nav-item" href="#new-report" aria-label="New demo report"><FilePlus2 size={17}/>New report</a>}
      </nav>
      <div className="sidebar-bottom"><div className="demo-note"><div className="demo-dot"/><div><b>Demo environment</b><span>No live campus connection</span></div></div></div>
    </aside>
    <main id="overview" className="main-area" tabIndex={-1}>
      <header className="topbar"><div className="breadcrumb">Synthetic campus <span>/</span> <b>Operations</b></div><MobileMenu links={availableLinks} className="dashboard-menu"/></header>
      <div className="page-content release-page">
        <section className="page-heading"><div><div className="eyebrow">NETWORK OPERATIONS WORKSPACE</div><h1>Campus incident review</h1><p>Review synthetic reports and test an advisory model with archived research telemetry.</p></div></section>
        <div className="demo-banner"><div><b>Two separate data sources</b><span>The campus, topology and reports are synthetic. The approved GuifiSants telemetry samples were measured elsewhere and are not evidence about these campus incidents.</span></div></div>
        {!authReady && <p role="status">Verifying secure session…</p>}
        {authReady && account && <div className="session-bar"><span>Signed in as <strong>{account.email}</strong> · {account.role.replaceAll("_", " ")}</span><Button variant="outline" size="sm" onClick={() => void signOut()}>Sign out</Button></div>}
        {authError && <p role="alert" className="error-text">{authError} <button className="text-button" onClick={() => setRefresh(x => x + 1)}>Retry workspace</button></p>}
        {error && !authError && <p role="alert" className="error-text">{error} <button className="text-button" onClick={() => setRefresh(x => x + 1)}>Retry workspace</button></p>}
        <section className="release-metrics" aria-label="Workspace summary">
          <div className="release-panel"><p>Active demo incidents</p><strong>{summary?.active_incidents ?? "—"}</strong></div>
          <div className="release-panel"><p>Stored synthetic reports</p><strong>{summary?.total_reports ?? "—"}</strong></div>
          <div className="release-panel"><p>Approved research samples</p><strong>{model?.samples.length ?? "—"}</strong></div>
        </section>
        <section className="release-panel" id="incident-centre">
          <h2>Incident centre</h2>
          <div className="release-controls">
            <label>Search this page<Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Title, building or ID"/></label>
            <label>Status filter<select value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}><option value="">All statuses</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></label>
            <label>Sort<select value={sort} onChange={e => { setSort(e.target.value); setPage(0); }}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
          </div>
          {!rows && !error && <p role="status">Loading incidents…</p>}
          {filtered?.length === 0 && <p>No matching incidents on this page.</p>}
          {!!filtered?.length && <div className="table-wrap" tabIndex={0} role="region" aria-label="Incident list"><table><thead><tr><th scope="col">Incident</th><th scope="col">Location</th><th scope="col">Severity</th><th scope="col">Reports</th><th scope="col">Status</th></tr></thead><tbody>
            {filtered.map(row => <tr key={row.id}><td><button className="text-button" onClick={() => openIncident(row.id)}>{row.title}</button></td><td>{row.building} · {row.floor}</td><td>{row.severity}</td><td>{row.reports}</td><td className="capitalize">{row.status}</td></tr>)}
          </tbody></table></div>}
          {rows && <div className="release-actions"><Button variant="outline" disabled={page === 0} onClick={() => setPage(x => x - 1)}>Previous</Button><span>Page {page + 1}</span><Button variant="outline" disabled={rows.length < PAGE_SIZE} onClick={() => setPage(x => x + 1)}>Next</Button></div>}
        </section>
        <section className="release-panel" aria-labelledby="detail-heading">
          <h2 id="detail-heading" ref={detailTitle} tabIndex={-1}>Incident detail</h2>
          {!selected && <p>Select an incident to review its history or run a research sample.</p>}
          {selected && detail?.id !== selected && !detailError && <p role="status">Loading incident detail…</p>}
          {detailError && <p role="alert" className="error-text">{detailError} <button className="text-button" onClick={() => setRefresh(x => x + 1)}>Retry incident</button></p>}
          {detail?.id === selected && detail && <Inspector key={detail.id} detail={detail} model={model} canWrite={account.role !== "VIEWER"} refresh={() => setRefresh(x => x + 1)}/>}
        </section>
        <section className="release-panel" id="alerts"><h2>Alerts</h2><p>Alert resolution requires the <code>alerts:resolve</code> permission and is recorded atomically.</p>
          {alerts.length === 0 ? <p>No unresolved alerts.</p> : <ul className="release-list">{alerts.map(alert => <li key={alert.id}><strong>{alert.title}</strong><small>{alert.device.name} · {alert.device.building.name} · {timestamp(alert.createdAt)} · {alert.resolvedAt ? "Resolved" : "Open"}</small>
            {!alert.resolvedAt && account && account.role !== "VIEWER" && <Button variant="outline" size="sm" onClick={() => void resolveAlert(alert.id)}>Resolve alert</Button>}</li>)}</ul>}
        </section>
        <div className="release-two">
          {account && account.role !== "VIEWER" && <section className="release-panel" id="new-report"><h2>New demo report</h2><p>Use a fictional complaint. Do not enter personal or sensitive information.</p>
            <form className="release-form" onSubmit={submitReport}>
              <label>Location<select name="location_id" required defaultValue=""><option value="" disabled>Select synthetic location</option>{summary?.topology.locations.map(x => <option key={x.id} value={x.id}>{x.building} · {x.floor}</option>)}</select></label>
              <label>Issue type<select name="category" required>{Object.entries(categories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
              <label>Fictional complaint<Textarea name="description" required minLength={8} maxLength={500} placeholder="Example: Wi-Fi was slow during a fictional class."/></label>
              {reportError && <p role="alert" className="error-text">{reportError}</p>}
              <Button type="submit" disabled={!summary || submitting}>{submitting ? "Submitting…" : "Submit report"}</Button>
            </form>
          </section>}
          <section className="release-panel" id="topology"><h2>Campus topology</h2><p>Synthetic layout only; there is no live campus equipment connection.</p>
            <div className="topology"><div className="topo-node router"><div><Wifi size={18}/></div><b>{summary?.topology.root ?? "Synthetic campus core"}</b></div>
              <div className="release-topology">{summary?.topology.locations.map(x => <div key={x.id} className="topo-node"><div><Building2 size={17}/></div><b>{x.building}</b><span>{x.floor}</span></div>)}</div>
            </div>
          </section>
        </div>
        <section className="release-panel" id="devices"><h2>Managed access points</h2><p>Network addresses and firmware are only returned to roles with <code>devices:read_full</code>.</p>
          {devices.length === 0 ? <p>No provisioned access points.</p> : <div className="table-wrap" tabIndex={0} role="region" aria-label="Access point inventory"><table><thead><tr><th scope="col">Device</th><th scope="col">Building</th><th scope="col">State</th>{account?.role !== "VIEWER" && <><th scope="col">IP address</th><th scope="col">MAC address</th><th scope="col">Firmware</th></>}</tr></thead><tbody>{devices.map(device => <tr key={device.id}><th scope="row">{device.name}</th><td>{device.building.name}</td><td>{device.status}</td>{account?.role !== "VIEWER" && <><td>{device.ipAddress}</td><td>{device.macAddress}</td><td>{device.firmwareVersion}</td></>}</tr>)}</tbody></table></div>}
          {account.role === "SUPER_ADMIN" && <form className="release-form" onSubmit={async event => { event.preventDefault(); const form = event.currentTarget; const data = new FormData(form); try { await securityApi("devices", Object.fromEntries(data)); setNotice("Access point created and audited."); form.reset(); setRefresh(x => x + 1); } catch (e) { setNotice(errorText(e)); } }}><h3>Provision access point</h3><label>Name<Input name="name" required minLength={2} maxLength={80}/></label><label>Building<select name="buildingId" required>{buildings.map(building => <option key={building.id} value={building.id}>{building.name}</option>)}</select></label><label>IP address<Input name="ipAddress" required inputMode="url" placeholder="192.0.2.10"/></label><label>MAC address<Input name="macAddress" required placeholder="02:00:5e:00:00:10"/></label><label>Firmware version<Input name="firmwareVersion" required maxLength={80}/></label><Button type="submit">Add device</Button></form>}
          {devices.length > 0 && account?.role !== "VIEWER" && <div className="device-actions">{devices.map(device => <Button key={device.id} variant="outline" size="sm" onClick={async () => { try { await securityApi(`devices/${device.id}/reboot`, {}); setNotice("Simulated reboot queued and audited; no physical network command was sent."); } catch (e) { setNotice(errorText(e)); } }}>Queue simulated reboot · {device.name}</Button>)}</div>}
        </section>
        {account?.role === "SUPER_ADMIN" && <AdminUsers refresh={() => setRefresh(x => x + 1)}/>}
        <section className="release-panel" id="model"><h2>Research model</h2>{model && <><h3>{model.name} · v{model.version}</h3><p>Unsupervised anomaly detection · <a className="text-button" href={`https://doi.org/${model.source_doi}`}>{model.dataset}</a></p><ul>{model.limitations.map(item => <li key={item}>{item}</li>)}</ul><ModelEvaluation key={model.version}/></>}</section>
        <footer className="footer">CampusNetMirror · Applied ML research prototype · no automated network actions</footer>
      </div>
    </main>
    {notice && <div className="toast" role="status">{notice}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}
  </div>;
}

function ModelEvaluation() {
  const [evaluation, setEvaluation] = useState<Evaluation>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api<Evaluation>("models/active/evaluation", undefined, controller.signal).then(result => {
      if (!controller.signal.aborted) setEvaluation(result);
    }).catch(e => { if (!controller.signal.aborted) setError(errorText(e)); });
    return () => controller.abort();
  }, [retry]);
  if (error) return <p role="alert" className="error-text">{error} <button className="text-button" onClick={() => { setError(""); setRetry(x => x + 1); }}>Retry evaluation</button></p>;
  if (!evaluation) return <p role="status">Loading held-out evaluation…</p>;
  return <details className="evaluation-details" open>
    <summary>Held-out model evaluation</summary>
    <p>{evaluation.test_captures.toLocaleString()} archived test captures; {evaluation.event_captures} during the documented event. All rows reuse that same held-out set.</p>
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Held-out average precision by telemetry condition">
      <table>
        <caption>Mean average precision (standard deviation where applicable)</caption>
        <thead><tr><th scope="col">Telemetry available</th>{methods.map(([id, label]) => <th scope="col" key={id}>{label}</th>)}<th scope="col">Event alerts</th><th scope="col">Outside-window alerts</th></tr></thead>
        <tbody>{evaluation.conditions.map(row => <tr key={row.views.join("+")}>
          <th scope="row">{row.views.join(" + ")}</th>
          {methods.map(([id]) => <td key={id}>{row.methods[id].mean_ap.toFixed(3)}{row.methods[id].sd_ap !== null && ` ± ${row.methods[id].sd_ap.toFixed(3)}`}</td>)}
          <td>{row.event_alerts} / {evaluation.event_captures}</td><td>{row.outside_alerts} / {evaluation.test_captures - evaluation.event_captures}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>Alerts use the validation threshold for deployed seed {evaluation.deployed_seed}. Outside-window alerts are not verified false positives; one event does not establish operational reliability.</p>
  </details>;
}

function AdminUsers({ refresh }: { refresh: () => void }) {
  const [users, setUsers] = useState<Array<{ id: string; email: string; role: AuthSession["role"]; isActive: boolean }>>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    securityApi<typeof users>("admin/users?limit=100", undefined, controller.signal).then(data => {
      if (!controller.signal.aborted) { setUsers(data); setError(""); }
    }).catch(e => { if (!controller.signal.aborted) setError(errorText(e)); });
    return () => controller.abort();
  }, [generation]);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; setBusy(true); setError("");
    try {
      await securityApi("admin/users", Object.fromEntries(new FormData(form)));
      form.reset(); setNotice("Staff account created and audited."); setGeneration(x => x + 1); refresh();
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function update(userId: string, path: "role" | "active", body: object) {
    setError(""); setNotice("");
    try {
      await securityApi(`admin/users/${userId}/${path}`, body, undefined, "PATCH");
      setNotice("Account updated. Existing sessions were revoked and the action audited.");
      setGeneration(x => x + 1); refresh();
    } catch (e) { setError(errorText(e)); }
  }
  return <section className="release-panel" id="users"><h2>Staff administration</h2>
    <p>Role changes and account suspensions revoke active sessions in the same transaction. The final active Super Admin cannot be removed.</p>
    {users.length > 0 && <div className="table-wrap" tabIndex={0} role="region" aria-label="Staff accounts"><table><thead><tr><th scope="col">Account</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>{users.map(user => <tr key={user.id}>
      <th scope="row">{user.email}</th><td><select aria-label={`Role for ${user.email}`} value={user.role} onChange={event => void update(user.id, "role", { role: event.target.value })}><option value="SUPER_ADMIN">Super Admin</option><option value="NETWORK_ENGINEER">Network Engineer</option><option value="VIEWER">Viewer</option></select></td>
      <td>{user.isActive ? "Active" : "Suspended"}</td><td><Button variant="outline" size="sm" onClick={() => void update(user.id, "active", { isActive: !user.isActive })}>{user.isActive ? "Suspend sessions" : "Reactivate"}</Button></td>
    </tr>)}</tbody></table></div>}
    <form className="release-form" onSubmit={create}><h3>Create staff account</h3><label>Email address<Input type="email" name="email" required maxLength={254}/></label>
      <label>Temporary password<Input type="password" name="password" required minLength={14} maxLength={128} autoComplete="new-password"/></label>
      <label>Role<select name="role" defaultValue="VIEWER"><option value="VIEWER">Viewer</option><option value="NETWORK_ENGINEER">Network Engineer</option><option value="SUPER_ADMIN">Super Admin</option></select></label>
      <Button type="submit" disabled={busy}>{busy ? "Creating…" : "Create account"}</Button></form>
    {error && <p role="alert" className="error-text">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}

function Inspector({ detail, model, canWrite, refresh }: { detail: Detail; model?: Model; canWrite: boolean; refresh: () => void }) {
  const [views, setViews] = useState<string[] | undefined>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [prediction, setPrediction] = useState<Prediction>();
  const present = views ?? model?.modalities ?? [];
  async function action<T>(path: string, body: object, success: string): Promise<T | undefined> {
    setBusy(true); setError(""); setResult("");
    try { const data = await api<T>(path, body); setResult(success); refresh(); return data; }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }
  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = await action<Prediction>("diagnoses", { incident_id: detail.id, sample_id: form.get("sample_id"), available_modalities: present }, "Research prediction saved.");
    if (data) setPrediction(data);
  }
  async function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (await action(`incidents/${detail.id}/notes`, Object.fromEntries(new FormData(form)), "Technician note saved.")) form.reset();
  }
  const current = prediction ?? detail.predictions[0];
  return <div className="release-detail">
    <h3>{detail.title}</h3><p>{detail.building} · {detail.floor} · <strong className="capitalize">{detail.status}</strong> · Synthetic incident</p>
    <div className="release-two">
      <div><h4>Technician actions</h4>
        {canWrite && detail.next_status && <Button disabled={busy} variant="outline" onClick={() => void action(`incidents/${detail.id}/status`, { status: detail.next_status }, "Incident status updated.")}>Move to {detail.next_status}</Button>}
        {canWrite ? <form className="release-form" onSubmit={addNote}><label>Technician note<Input name="note" required maxLength={500} placeholder="Fictional actions only"/></label><Button variant="outline" type="submit" disabled={busy}>Add note</Button></form> : <p>Viewer access is read-only.</p>}
        <h4>Timeline</h4>{detail.events.length ? <ul className="release-list">{detail.events.map(e => <li key={e.id}><strong>{e.note || e.kind}</strong><small>{timestamp(e.created_at)}</small></li>)}</ul> : <p>No events yet.</p>}
        <h4>Synthetic complaints</h4>{detail.report_examples.length ? <ul className="release-list">{detail.report_examples.map(r => <li key={r.id}>{r.description}<small>{timestamp(r.created_at)}</small></li>)}</ul> : <p>No stored report examples.</p>}
      </div>
      <div><h4>Archived telemetry inference</h4><p>This research sample is not linked to the synthetic complaint.</p>
        {model && canWrite && <form className="release-form" onSubmit={run}>
          <label>Approved research sample<select name="sample_id" required>{model.samples.map(sample => <option value={sample.id} key={sample.id}>{sample.documented_event ? "Documented event window" : "Outside documented window"} · {timestamp(sample.captured_at)}</option>)}</select></label>
          <fieldset><legend>Available telemetry views</legend>{model.modalities.map(view => <label className="release-check" key={view}><input type="checkbox" checked={present.includes(view)} onChange={e => setViews(e.target.checked ? [...present, view] : present.filter(x => x !== view))}/>{view}</label>)}</fieldset>
          {!present.length && <p>Select at least one view to run inference.</p>}
          <Button type="submit" disabled={busy || !present.length}>{busy ? "Working…" : "Run inference"}</Button>
        </form>}
        {current && <article className="research-result" aria-label="Latest research prediction"><h4>{current.outcome === "anomaly_flagged" ? "Anomaly flagged" : "Below threshold"}</h4><p>Reconstruction error: <strong>{current.score.toFixed(4)}</strong> · Threshold: {current.threshold.toFixed(4)}</p>
          <p>{current.model.name} v{current.model.version} · Dataset sample {current.provenance.sample_id} · {timestamp(current.provenance.captured_at)}</p>
          <p>Present: {current.available_modalities.join(", ")} · Missing: {current.missing_modalities.join(", ") || "none"}</p>
          <p>Observed-view reconstruction error: {Object.entries(current.evidence).map(([k, v]) => `${k} ${v.toFixed(4)}`).join(" · ")}</p>
          <p>Not a probability or root-cause conclusion. Below threshold does not mean healthy.</p>
        </article>}
        {detail.predictions.length > 0 && <details><summary>Saved prediction history ({detail.predictions.length})</summary><ul className="release-list">{detail.predictions.map(p => <li key={p.prediction_id}>{p.provenance.sample_id} · {p.outcome.replaceAll("_", " ")} · {p.score.toFixed(4)} · {p.available_modalities.join(", ")}<small>{timestamp(p.created_at)}</small></li>)}</ul></details>}
      </div>
    </div>
    {error && <p role="alert" className="error-text">{error}</p>}
    {result && <p role="status">{result}</p>}
  </div>;
}
