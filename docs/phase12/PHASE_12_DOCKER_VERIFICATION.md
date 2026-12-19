# Phase 12 — Docker Verification: NOT TESTED (runtime unavailable)

## Environment check
`docker --version` → command not found on this host (re-checked Phase 12). Per instructions, Docker was **not** auto-installed. No image build or container runtime claim is made.

## Static review (performed)
- `backend/Dockerfile`: `node:22-alpine` (pinned in Phase 10 audit), `npm ci --omit=dev`, non-root `USER node`, exec-form `CMD ["node","server.js"]` (PID 1 receives SIGTERM → gracefulShutdown path), `HEALTHCHECK` → `/api/readiness`, `EXPOSE 5000`. Build context is repo root; `.dockerignore` excludes `node_modules`, `.env*` (except example), `.git` — preventing host modules/secrets from entering the image (Phase 10 fix).
- `docker-compose.yml`: `mongo:7` (internal network only, named volume `mongo_data`, mongosh healthcheck), `backend` (build from root context, `MONGO_URI=mongodb://mongo:27017/lingrow_ai` override, `NODE_ENV=production`, depends_on healthy mongo), `ollama` (GPU deploy resources — may block `up` on GPU-less hosts; make it opt-in/profiled if deploying without GPU), `seed` one-off profile service.
- Startup order: depends_on healthy mongo → backend `connectDB` fail-fast in production (Phase 9) → scheduler starts after listen.
- Known static issues: compose DB name `lingrow_ai` is the local-dev name (override per environment); mongo has no auth (acceptable only because unpublished — never publish 27017); ollama GPU constraint noted above.

## Exact owner commands (Docker-enabled environment)
```
docker compose build
docker compose up -d mongo backend
docker compose ps                      # both healthy
curl -fs http://localhost:5000/api/readiness
docker compose exec backend node -e "console.log('ok')"
docker compose logs backend            # scan: no secrets, clean startup
docker compose stop                    # backend SIGTERM -> graceful exit 0 in logs
docker compose up -d backend           # restart -> readiness 200 again
docker compose down                    # (keep volumes unless intentionally testing wipe)
```
Also run the Phase 9 staging harness against the container port if desired (it targets its own ephemeral stack by default).
