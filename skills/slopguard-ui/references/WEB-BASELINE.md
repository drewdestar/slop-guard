# Web Baseline

Page basics and security defaults, written for slop guard. This is an optional checklist, not a Hard Gate rule. Run it when the task asks for a production-ready page or a web-quality review. None of it shows in a screenshot, which is why it is easy to skip.

## Document basics

- `<!doctype html>` on the first line, so the browser renders in standards mode.
- `<meta charset="utf-8">` as the first element inside `<head>`.
- `<meta name="viewport" content="width=device-width, initial-scale=1">`, and leave pinch zoom working (R-39).
- Semantic HTML that validates, with each `id` used once.

## Runtime

Console errors are already R-35.

- Stay off retired APIs: `document.write`, synchronous XHR, `unload` listeners.
- Mark scroll and touch listeners `{ passive: true }` wherever they never call `preventDefault`.

## Security defaults

- Serve every resource over HTTPS, with no `http://` stragglers mixed in.
- Links that open a new tab carry `rel="noopener noreferrer"`.
- Keep secrets, API keys, and tokens on the server, never in client code.
- Put untrusted input through `textContent` or a sanitizer, not `innerHTML` or `eval`.
- Pin third-party scripts and styles from a CDN outside your control with Subresource Integrity.
- Ask for permissions (location, notifications, camera) only after a user action, never on page load.
