# Demo walkthrough

1. Open the public landing page and click **View Dashboard**, then sign in with a provisioned staff account. Point out the synthetic campus and separate archived research data. The topology is illustrative, not a network monitoring feed.
2. Submit a fictional library complaint, then open the resulting incident. A matching report during the configured UTC bucket shares the incident. Review its report example and timeline.
3. Acknowledge or advance the incident and add a fictional technician note. Explain that the actions are manual, not model-driven.
4. Select the documented-event sample. Turn off traffic and run inference. Inspect present/missing views, reconstruction error, threshold, release version and dataset capture time. Reveal saved prediction history. If the result is below threshold, explain what the threshold missed rather than choosing a different sample to make it look better.
5. Explain evidence: dropout improved AP on four of seven masks, but full-view AP declined and the fixed model flagged only 16 of 122 event-window captures under full telemetry. One outage is not a deployment evaluation.

See the [recorded browser walkthrough](deliverables/demo-walkthrough.mp4). To capture it again, set `RECORD_DEMO=1` and run the Playwright workflow test. Smoke tests write fictional data; use an isolated demo database if the displayed incident history matters.
