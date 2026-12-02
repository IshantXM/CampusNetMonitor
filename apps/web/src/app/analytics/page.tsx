"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cpu, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import MobileMenu from "@/components/mobile-menu";
import ModelEvaluation from "@/components/model-evaluation";
import { api, securityApi, type AuthSession, type Model } from "@/lib/api-client";

const analyticsLinks = [
  ["Home", "/"],
  ["Dashboard", "/dashboard"],
  ["Incidents", "/dashboard#incident-centre"],
  ["Analytics", "/analytics"],
] as const;

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Unable to complete request");

/** Dedicated held-out model analytics page behind staff authentication. */
export default function AnalyticsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<AuthSession>();
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const [model, setModel] = useState<Model>();
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const session = await securityApi<AuthSession>("auth/session", undefined, signal);
        if (signal.aborted) return;
        setAccount(session);
        setAuthReady(true);
        setAuthError("");
        const active = await api<Model>("models/active", undefined, signal);
        if (signal.aborted) return;
        setModel(active);
        setError("");
      } catch (e) {
        if (signal.aborted) return;
        const message = errorText(e);
        if (/401|sign in|unauthorized/i.test(message)) {
          router.replace("/login?next=%2Fanalytics");
          return;
        }
        setAuthReady(true);
        setAuthError(message);
        setError(message);
      }
    }
    void load();
    return () => controller.abort();
  }, [refresh, router]);

  if (!authReady || !account) {
    return (
      <main className="auth-screen">
        <section className="auth-card">
          <h1>Model analytics</h1>
          <p role={authError ? "alert" : "status"}>{authError || "Verifying your staff session…"}</p>
          {authError && (
            <Button variant="outline" onClick={() => setRefresh((x) => x + 1)}>
              Retry
            </Button>
          )}
          <p>
            <Link className="text-button" href="/login?next=%2Fanalytics">
              Sign in to continue
            </Link>
          </p>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#analytics-main">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Campus Net Monitor home">
          <div className="brand-mark">
            <Wifi size={19} />
          </div>
          <div>
            <strong>CampusNetMirror</strong>
            <span>INCIDENT INTELLIGENCE</span>
          </div>
        </Link>
        <div className="nav-label">RESEARCH</div>
        <nav aria-label="Analytics navigation">
          <Link className="nav-item" href="/dashboard">
            Dashboard
          </Link>
          <Link className="nav-item active" href="/analytics" aria-current="page">
            <Cpu size={17} />
            Analytics
          </Link>
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-note">
            <div className="demo-dot" />
            <div>
              <b>Archived dataset study</b>
              <span>Held-out GuifiSants evaluation</span>
            </div>
          </div>
        </div>
      </aside>
      <main id="analytics-main" className="main-area" tabIndex={-1}>
        <header className="topbar">
          <div className="breadcrumb">
            Research study <span>/</span> <b>Analytics</b>
          </div>
          <MobileMenu links={analyticsLinks} className="dashboard-menu" />
        </header>
        <div className="page-content release-page">
          <section className="page-heading">
            <div>
              <div className="eyebrow">HELD-OUT MODEL EVALUATION</div>
              <h1>Research model analytics</h1>
              <p>Held-out results for the active unsupervised anomaly-detection model across all seven missing-modality conditions.</p>
            </div>
          </section>
          <div className="demo-banner">
            <div>
              <b>Dataset provenance separation</b>
              <span>
                These metrics come from archived GuifiSants mesh telemetry, not from the synthetic campus fixtures or
                fictional student complaints in the operations dashboard.
              </span>
            </div>
          </div>
          {error && (
            <p role="alert" className="error-text">
              {error}{" "}
              <button className="text-button" onClick={() => setRefresh((x) => x + 1)}>
                Retry
              </button>
            </p>
          )}
          <section className="release-panel" id="model">
            <h2>Research model</h2>
            {model && (
              <>
                <h3>
                  {model.name} · v{model.version}
                </h3>
                <p>
                  Unsupervised anomaly detection ·{" "}
                  <a className="text-button" href={`https://doi.org/${model.source_doi}`}>
                    {model.dataset}
                  </a>
                </p>
                <ul>
                  {model.limitations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <ModelEvaluation key={model.version} />
              </>
            )}
          </section>
          <footer className="footer">CampusNetMirror · Applied ML research prototype · no automated network actions</footer>
        </div>
      </main>
    </div>
  );
}
