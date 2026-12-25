# Phase 12 — Security Regression

All Phase 11 fixes re-verified on the final tree (full suite 358/358 incl. `phase11Integration`, `discoverPhase10C`, harness 45/45):

| Control | Result |
|---|---|
| Chat/search/models authentication (P11-D1) | ✅ anon 401 ×3, authed 400/200 (live + tests) |
| Teacher assigned-class scoping (P11-D2) | ✅ list/detail/comment boundaries (tests + live ECE-student probe) |
| Invalid ObjectId handling (DEF-1) | ✅ Malformed IDs rejected safely: 404 for teacher/admin/notifications; peer sessions use 400 for malformed IDs and 404 for valid-but-missing session IDs; server survives barrage (tests + live) + tiered rejection guard |
| Peer participation (DEF-2) | ✅ non-participant 403 end/rate; participant 200 |
| Refresh rotation / reuse / logout | ✅ harness + live matrix (reuse 401, post-logout 401) |
| Role gates (student→teacher/admin, teacher→admin) | ✅ 403s (live API matrix) |
| CORS production allow-list | ✅ evil origin denied, allowed granted (live) |
| Rate limiting | ✅ headers present; auth limiter 429 (harness history) |
| Cookie attributes | ✅ HttpOnly/Secure(prod)/SameSite=Lax/Path=/api/auth |
| Frontend key exposure | ✅ scan test: no key material in frontend assets |
| Log secret scan | ✅ harness clean; new rejection logs are message-only, capped |
| Strict feed eligibility | ✅ unverified excluded (suites) |
| No download/proxy/scraping code | ✅ grep clean |

No security control was weakened in Phase 12; new surface is limited to the rejection handler (log-only, no request data) and player test-introspection hooks (same-origin only). Carried risks (localStorage token, TLS ownership, retention policy) unchanged — see Phase 11 security report. This is a regression review, not a penetration test or certification.
