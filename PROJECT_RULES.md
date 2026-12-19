# Project Rules

Every later step must follow this project rulebook:

- JavaScript with ES modules.
- Routes → controllers → services → models.
  Business logic lives only in services.
- Validate every request with Zod before it reaches a controller.
- Every error response looks like:
  `{ "error": { "code", "message", "details" }, "requestId" }`
- Never log or return secrets. Never commit `.env`.
- No unused code, no extra features, no new library without a clear reason.
