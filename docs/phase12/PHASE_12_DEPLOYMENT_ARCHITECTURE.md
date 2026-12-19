# Phase 12 — Production Deployment Architecture (recommendation)

## Recommended topology (single-node first, then split)
```
Internet ──HTTPS──► Reverse proxy (Caddy/nginx/Traefik, TLS termination)
                        │  trust proxy = proxy IPs only; rate-limit keys by real IP
                        ▼
                   Backend (Node 22, 1–2 processes behind LB or PM2/systemd)
                        ├─▶ MongoDB (private network only; Atlas or local mongod replica set)
                        ├─▶ Ollama (localhost/private only; GPU strongly preferred)
                        └─▶ Static frontend served by backend (same origin, no CDN needed initially)
```
- **Public exposure:** only the proxy's 443 (and 80→HTTPS redirect). Backend, MongoDB (27017), and Ollama (11434) stay on private networks — never publish them.
- **TLS:** proxy terminates TLS with a real certificate; backend stays HTTP internally. This makes the `Secure` refresh cookie effective, enables HSTS at the proxy, and lets you set `trust proxy` precisely (required for correct rate-limit keying and client IPs).
- **Cookies/CORS/security headers:** keep `CORS_ORIGIN` as the exact public origin(s); add proxy-level HSTS and baseline headers (CSP can be introduced carefully — the frontend uses inline handlers via `onclick` attributes, so a strict CSP needs a nonce/hashpass; do not bolt one on blindly).
- **Processes:** backend is singleton-scheduler-safe (distributed locks verified), so 2 replicas behind a load balancer are safe for scheduler jobs; in-memory peer queue is per-process (documented in code) — session stickiness or a single replica is required for matchmaking correctness until that queue externalizes.
- **MongoDB hosting options:** (a) Atlas (managed backups/PITR; SRV URI supported incl. direct-replica fallback in `db.js`); (b) self-hosted mongod/replica set (you own backup drills — Phase 9 EJSON drill is the starting procedure; mongodump/snapshots preferred at scale). Either way: private networking or IP allow-list, strong auth, TLS in transit.
- **Ollama hosting:** same host as backend (loopback) with GPU, or a private GPU node on the same network. CPU-only inference will miss interactive latency budgets (measured reasoning model 42s; fast 3B ~1–3s on RTX 4060).
- **Secrets:** deployment env only (never in repo/image — `.dockerignore` enforced); rotate JWT secret per environment; YouTube key (optional) server-side only.
- **Google-free path:** the product runs fully without Google Cloud (RSS discovery, owned content, local Ollama). The Data API is an optional verification upgrade (1 key, quota-based, no per-call cost beyond quota limits). Domains/certificates are the only mandatory external purchases for a public HTTPS deployment.
- **Monitoring:** external uptime check on `/api/readiness`, log shipping, alert on 5xx/unhandled-rejection log lines and scheduler lock age. Backups: scheduled logical/snapshot + periodic restore drills (Phase 9 procedure), retention per owner policy (see retention inventory).
- **No WebSocket requirement** exists today (peer voice is modelled, not transported, in this codebase) — no sticky WS infrastructure needed beyond the peer-queue caveat above.
