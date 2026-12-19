# Security Threat Model — Discover Realm

- **Authentication & RBAC:** Reuses `requireAuth`, `requireRole`, `requireOnboarded`, and `requireModuleAccess('discover')`. Non-admins receive `403` on `/admin/*`.
- **BOLA / Ownership:** Student preferences, saved videos, interactions, and progress are always scoped to `req.user._id`. Teachers are scoped to `req.user.assignedClasses`.
- **Input & NoSQL Injection:** `ObjectId` format validated via `mongoose.Types.ObjectId.isValid` (including pagination `cursor`); query filters (`status`, `classFilter`) coerced to strings and validated against allow-listed enums; arrays and numbers strictly validated.
- **SSRF & Media URL Validation:** `urlSafety.js` (`isSafeMediaRef`) and client-side checks in `discover-player.js` block private/loopback/link-local IPs (`127.*`, `10.*`, `192.168.*`, `169.254.*`, `172.16-31.*`, `localhost`, `.local`, `.internal`), protocol-relative `//`, and `javascript:`/`data:` schemes.
- **Internal Field Stripping:** Student-facing `/feed`, `/videos/:id`, and `/saved` responses strip `approvedBy`, `createdBy`, `rejectionReason`, and `reportCount`.
- **Atomic XP Idempotency:** `englishBoosterService.js` uses atomic `findOneAndUpdate` with `completedActivityKeys: { $ne: activityKey }` and `$addToSet` to prevent concurrent duplicate XP awards.
- **XSS Prevention:** Frontend uses `textContent` and `esc()` for all untrusted video metadata.
- **Secret Protection:** `YOUTUBE_API_KEY` is read from `process.env` only, never stored in MongoDB, and redacted from error logs.
- **Rate Limiting:** Write/interaction/report endpoints use `express-rate-limit` (`90 req/min`).
- **Auditability:** All admin approvals, rejections, source updates, interest changes, and report resolutions write to `ContentAuditLog`.
