# API Documentation

Status: draft | Owner: [name]

If there is no API, mark this document `not applicable` with a reason. For REST, maintain an OpenAPI contract when practical; for other protocols, document equivalent schemas and behavior.

## Global contract

- Protocol, base URLs, and versioning: [details].
- Authentication mechanism: [details or public API].
- Authorization/ownership policy: [details].
- Content types, timestamps, IDs, and units: [conventions].
- Pagination, filtering, sorting, and limits: [conventions].
- Rate limits and payload/file size limits: [values and behavior].
- CORS and cookie/CSRF requirements: [details if applicable].
- Request correlation: [header/field convention].

## Endpoint inventory

| Method / operation | Path / name | Purpose | Access | Requirement |
| --- | --- | --- | --- | --- |
| [method] | [path] | [purpose] | [role/ownership] | [REQ ID] |

## Endpoint template

### [METHOD] [path]

- Purpose and related acceptance IDs: [details].
- Authorization: [role AND resource ownership checks].
- Parameters: [path/query/header fields, types, constraints].
- Request body: [schema, required fields, examples with fictional values].
- Success response: [status, schema, example].
- Side effects/transaction behavior: [details].
- Idempotency, concurrency, timeout, and retry behavior: [details].
- Errors: [statuses/codes and client recovery behavior].
- Contract/integration tests: [TEST IDs].

## Error contract

Choose one consistent error format. This is a proposed example, not an implemented endpoint:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Check the highlighted fields.",
    "details": [{ "field": "title", "code": "REQUIRED" }],
    "requestId": "example-request-id"
  }
}
```

| Situation | REST status if applicable | Client behavior |
| --- | --- | --- |
| Malformed input / validation failure | [400 or 422; choose consistently] | [show actionable feedback] |
| Missing/invalid authentication | 401 | [request sign-in] |
| Authenticated but forbidden | 403, or documented 404 concealment | [safe message] |
| Resource absent | 404 | [recover/navigation] |
| Conflict / duplicate operation | 409 | [resolve conflict] |
| Rate limit | 429 | [respect documented retry guidance] |
| Internal / dependency failure | [500/502/503/504 as appropriate] | [safe recovery] |

Never return stack traces, credentials, internal queries, or other users' data.

## Contract maintenance

- Machine-readable specification path: [path or reason not used].
- Compatibility policy and breaking changes: [details].
- Example requests / API collection: [path].
- Verify implementation against the contract in CI; update both in the same change.
