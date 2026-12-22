require('dotenv').config();

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('FATAL: JWT_SECRET environment variable is required in production.');
}

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_TEST_REGISTRATION === '1') {
  throw new Error('FATAL: ALLOW_TEST_REGISTRATION cannot be enabled in production.');
}

const createApp = require('./src/app');
const connectDB = require('./src/config/db');
const { ensureDatabaseIndexes } = require('./src/config/db');
const { startExamScheduler } = require('./src/services/examScheduler');
const { startSpeakingVolcanoScheduler } = require('./src/services/speakingVolcanoScheduler');
const { preloadWhisperModel } = require('./src/services/localSttService');
const { startDiscoverScheduler, stopDiscoverScheduler } = require('./src/services/discover/ingestionPipeline');

const app = createApp();
const PORT = process.env.PORT || 5000;

let httpServer = null;
let shuttingDown = false;

// Controlled shutdown: stop scheduler timers, stop accepting connections,
// let in-flight requests drain (bounded by a 5s force-exit), then exit.
function gracefulShutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;
  try { stopDiscoverScheduler(); } catch (_) {}
  if (!httpServer) { process.exit(exitCode); return; }
  const force = setTimeout(() => process.exit(exitCode), 5000);
  if (force.unref) force.unref();
  httpServer.close(() => { clearTimeout(force); process.exit(exitCode); });
}

// Tiered rejection policy (Phase 12 review of the Phase 11 guard):
// - Expected request-scoped CastErrors (invalid ObjectIds in handlers that
//   predate ID guards): log sanitized message and keep serving — the process
//   state is not compromised by a rejected query.
// - Any other unhandled rejection: state is unknown, so log and initiate a
//   controlled shutdown (exit 1) instead of silently continuing.
// - uncaughtException: log and controlled-exit (process state untrusted).
process.on('unhandledRejection', (err) => {
  const msg = err && err.message ? String(err.message).slice(0, 300) : 'unknown error';
  if (err && err.name === 'CastError') {
    console.error(`[server] unhandledRejection (expected CastError, request-scoped): ${msg}`);
    return;
  }
  console.error(`[server] unhandledRejection (unexpected, controlled shutdown): ${msg}`);
  gracefulShutdown(1);
});
process.on('uncaughtException', (err) => {
  const msg = err && err.message ? String(err.message).slice(0, 300) : 'unknown error';
  console.error(`[server] uncaughtException (controlled shutdown): ${msg}`);
  gracefulShutdown(1);
});
connectDB().then(async () => {
  // Wait for the unique indexes before accepting any request, so duplicate
  // inserts cannot slip through during the first seconds after boot.
  await ensureDatabaseIndexes();

  startExamScheduler(10000);
  startSpeakingVolcanoScheduler(60 * 60 * 1000);
  httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[server] LinGrow AI backend running on http://0.0.0.0:${PORT} (http://localhost:${PORT})`);
    startDiscoverScheduler();
    preloadWhisperModel();
  });

  process.on('SIGINT', () => gracefulShutdown(0));
  process.on('SIGTERM', () => gracefulShutdown(0));
});
