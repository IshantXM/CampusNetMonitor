# Security and Privacy

Status: draft | Owner: [name]

Security requirements depend on the actual project. This checklist is a starting point, not a security certification.

## Assets, actors, and threats

| Asset / trust boundary | Threat | Control | Verification | Owner |
| --- | --- | --- | --- | --- |
| [user records / API] | [cross-user access] | [server-side ownership checks] | [test] | [name] |
| [provider credentials] | [leak through bundle/log/git] | [server-only secrets] | [scan/review] | [name] |
| [AI/tools, if used] | [prompt injection / unintended action] | [least privilege and approval boundaries] | [evaluation] | [name] |

## Implementation checklist

- [ ] Validate and bound all untrusted inputs on the server where applicable.
- [ ] Use parameterized queries and safe output rendering; avoid unsafe HTML execution.
- [ ] Enforce both authentication and per-resource authorization where required.
- [ ] Use established authentication/password-handling libraries; never plaintext passwords.
- [ ] Configure HTTPS, cookies, CSRF protection, CORS, and relevant headers for the chosen architecture.
- [ ] Restrict upload types/sizes and storage access; protect URL-fetching features from SSRF if applicable.
- [ ] Rate-limit costly/abusable operations; bound external calls and spending.
- [ ] Redact credentials, tokens, personal data, and sensitive prompts from logs.
- [ ] Review dependency and secret-scan findings and record remediation.

## Secrets and environment

- `.env.example` contains names and placeholders only.
- Place local secrets in the application's expected local env file; explicitly ignore that file in the repository.
- Allowlist a sanitized `.env.example` if using broad environment-file ignore patterns.
- Store deployment secrets in the hosting/CI secret manager; rotate any exposed secret immediately.
- Never expose a secret by adding a framework's public/client-visible prefix.
- Validate required configuration at startup and fail with a safe, actionable error.
- Public configuration must be listed and reviewed separately from secrets.

## Privacy and data lifecycle

- Data collected and justification: [minimum necessary fields].
- Consent/disclosure requirements: [details].
- External processors, data residency, and provider training/retention settings: [verified policy references].
- Retention, user deletion/export, and backup implications: [details].
- Demo and test data: fictional or appropriately consented and anonymized.

## AI-specific controls, if applicable

- Treat user input, retrieved documents, and model output as untrusted data.
- Validate structured output before use; do not directly execute generated code/queries/actions.
- Give tools least privilege; require confirmation for sensitive or irreversible actions.
- Do not send unnecessary secrets or personal data to providers.
- Disclose AI usage, uncertainty, limitations, and meaningful user controls.

## Incident and release risk record

| Finding | Severity / impact | Mitigation | Owner | Status / evidence |
| --- | --- | --- | --- | --- |
| [finding] | [risk] | [action] | [name] | [status] |

Incident owner/contact: [details]. Containment and credential rotation procedure: [details]. Never claim security verification that has not been performed.
