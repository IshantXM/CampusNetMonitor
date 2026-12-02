"use client";

import { useEffect, useState } from "react";
import { api, type Evaluation, type EvaluationMethod } from "@/lib/api-client";

const methods: readonly (readonly [EvaluationMethod, string])[] = [
  ["constant", "Constant"],
  ["isolation_forest", "Isolation Forest"],
  ["standard", "Standard AE"],
  ["dropout", "Dropout AE"],
];

const errorText = (error: unknown) => (error instanceof Error ? error.message : "Unable to complete request");

/** Held-out evaluation table for the active anomaly-detection model across all seven modality masks. */
export default function ModelEvaluation() {
  const [evaluation, setEvaluation] = useState<Evaluation>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<Evaluation>("models/active/evaluation", undefined, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setEvaluation(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorText(e));
      });
    return () => controller.abort();
  }, [retry]);

  if (error) {
    return (
      <p role="alert" className="error-text">
        {error}{" "}
        <button
          className="text-button"
          onClick={() => {
            setError("");
            setRetry((x) => x + 1);
          }}
        >
          Retry evaluation
        </button>
      </p>
    );
  }
  if (!evaluation) return <p role="status">Loading held-out evaluation…</p>;

  return (
    <details className="evaluation-details" open>
      <summary>Held-out model evaluation</summary>
      <p>
        {evaluation.test_captures.toLocaleString()} archived test captures; {evaluation.event_captures} during the
        documented event. All rows reuse that same held-out set.
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Held-out average precision by telemetry condition">
        <table>
          <caption>Mean average precision (standard deviation where applicable)</caption>
          <thead>
            <tr>
              <th scope="col">Telemetry available</th>
              {methods.map(([id, label]) => (
                <th scope="col" key={id}>
                  {label}
                </th>
              ))}
              <th scope="col">Event alerts</th>
              <th scope="col">Outside-window alerts</th>
            </tr>
          </thead>
          <tbody>
            {evaluation.conditions.map((row) => (
              <tr key={row.views.join("+")}>
                <th scope="row">{row.views.join(" + ")}</th>
                {methods.map(([id]) => (
                  <td key={id}>
                    {row.methods[id].mean_ap.toFixed(3)}
                    {row.methods[id].sd_ap !== null && ` ± ${row.methods[id].sd_ap.toFixed(3)}`}
                  </td>
                ))}
                <td>
                  {row.event_alerts} / {evaluation.event_captures}
                </td>
                <td>
                  {row.outside_alerts} / {evaluation.test_captures - evaluation.event_captures}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Alerts use the validation threshold for deployed seed {evaluation.deployed_seed}. Outside-window alerts are not
        verified false positives; one event does not establish operational reliability.
      </p>
    </details>
  );
}
