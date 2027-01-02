# Changelog

## 1.1.0 - 2027-01-02

- New `startResearch()` starts a research job and returns its ID without waiting.
- Research takes `webhook_url` and an optional `webhook_secret`. Webclaw sends one signed POST when the job ends. `startResearch()` returns the secret once, and `verifyWebhookSignature()` checks the POST.

## 1.0.0 - 2026-12-27

The first stable release, made for Webclaw 1.0.

- **Breaking:** `listExtractors()` and `scrapeVertical()` are removed, because the API no longer has site extractors. Scrape the page with `scrape()`, or ask for the fields you want with `extract()`.
- `scrape()` takes the formats `brand`, `summary`, `endpoints` and `diff` next to the existing ones, and a list of pages in `urls`.
- New `verifyWebhookSignature()` checks that a webhook really came from Webclaw.
- `search()` no longer sends the deprecated `topic` field. The API rejects unknown fields with a 400, so a call that passed `topic` failed. The parameter is still accepted and logs a warning.
- `crawl()` and `research()` start requests now use the client `timeout`. They ran without a deadline and could hang forever on a stalled connection.
- **Breaking:** The client throws when `baseUrl` is plain `http://` to a host other than localhost, `127.0.0.1` or `::1`, because the API key would be sent unencrypted. Requests no longer follow redirects (`redirect: "error"`); a redirect now fails with a `WebclawError`.

## 0.7.0 - 2026-11-23

- `WebclawError` (and every subclass) now has `requestId?: string`, read from the `x-request-id` response header or the error body's `request_id`. When present it is appended to the message as `(request id: <id>)`. This changes the error text: code that compares error messages exactly, or snapshot tests of them, needs updating.
- **Breaking (type):** `ScrapeResponse.actions_performed` is now `ActionResult[]` (`{ action, success, error? }`), matching what the API returns. It was typed as a number, which never matched a real response.
- **Breaking:** Lead enrichment retired. `lead`, `leadBatch`, `getLeadBatch`, `waitForLeadBatch` and the `Lead*` request/response types are removed. Use `extract` with your own schema for structured page extraction.
