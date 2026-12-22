const dns = require('dns');
const mongoose = require('mongoose');

// Configure public DNS resolvers to handle SRV records on networks with restrictive local DNS
try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch (_) {}

// Fallback direct replica set mapping for Atlas clusters when DNS SRV resolution fails
const DIRECT_ATLAS_FALLBACKS = {
  'cluster0.4edcnvn.mongodb.net': {
    hosts: [
      'ac-ro5zqus-shard-00-00.4edcnvn.mongodb.net:27017',
      'ac-ro5zqus-shard-00-01.4edcnvn.mongodb.net:27017',
      'ac-ro5zqus-shard-00-02.4edcnvn.mongodb.net:27017',
    ],
    replicaSet: 'atlas-mtg9yu-shard-0',
    authSource: 'admin',
  },
};

function convertSrvToDirectUri(srvUri) {
  try {
    const match = srvUri.match(/^mongodb\+srv:\/\/([^:]+):([^@]+)@([^/?]+)(?:\/([^?]*))?(?:\?(.*))?$/);
    if (!match) return null;
    const [, user, pass, host, dbName, queryStr] = match;
    const fallback = DIRECT_ATLAS_FALLBACKS[host];
    if (!fallback) return null;

    const db = dbName || 'lingrow_ai';
    const params = new URLSearchParams(queryStr || '');
    params.set('ssl', 'true');
    params.set('replicaSet', fallback.replicaSet);
    params.set('authSource', fallback.authSource);
    if (!params.has('retryWrites')) params.set('retryWrites', 'true');
    if (!params.has('w')) params.set('w', 'majority');

    return `mongodb://${user}:${pass}@${fallback.hosts.join(',')}/${db}?${params.toString()}`;
  } catch (_) {
    return null;
  }
}

async function connectDB() {  const uri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lingrow_ai';
  const connectionOptions = {
    maxPoolSize: 50,
    minPoolSize: 5,
    serverSelectionTimeoutMS: 15000,
  };

  // Attempt 1: Connect with configured URI
  try {
    await mongoose.connect(uri, connectionOptions);
    const sanitizedUri = uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
    console.log(`[db] connected -> ${sanitizedUri}`);
    return;
  } catch (err) {
    const sanitizedUri = uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
    console.warn(`[db] Connection to ${sanitizedUri} failed: ${err.message}`);

    // Attempt 2: If SRV resolution failed on mongodb+srv://, use direct replica set URI
    const directUri = convertSrvToDirectUri(uri);
    if (directUri) {
      try {
        console.log('[db] Attempting direct Atlas replica set connection fallback...');
        await mongoose.connect(directUri, connectionOptions);
        const sanitizedDirect = directUri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
        console.log(`[db] connected -> ${sanitizedDirect}`);
        return;
      } catch (directErr) {
        console.warn(`[db] Direct Atlas connection failed: ${directErr.message}`);
      }
    }

    // In production, a failed configured URI must fail fast: silently falling
    // back to a local or in-memory database would diverge data invisibly.
    if (process.env.NODE_ENV === 'production') {
      console.error('[db] Fatal: Could not connect to any MongoDB database.');
      process.exit(1);
    }

    // Attempt 3: Local MongoDB instance if available (non-production only)
    try {
      console.log('[db] Attempting local MongoDB connection (mongodb://127.0.0.1:27017/lingrow_ai)...');
      await mongoose.connect('mongodb://127.0.0.1:27017/lingrow_ai', { serverSelectionTimeoutMS: 3000 });
      console.log('[db] connected -> mongodb://127.0.0.1:27017/lingrow_ai');
      return;
    } catch (_) {}

    // Attempt 4: In-memory fallback (non-production only)
    console.log('[db] Attempting in-memory MongoDB fallback...');
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const memUri = mongod.getUri();
      await mongoose.connect(memUri);
      console.log(`[db] Connected to In-Memory MongoDB -> ${memUri}`);
    } catch (memErr) {
      console.error('[db] In-memory MongoDB fallback failed:', memErr.message);
      console.error('[db] Fatal: Could not connect to any MongoDB database.');
      process.exit(1);
    }
  }
}

/**
 * Build every registered model's indexes before the server accepts requests.
 *
 * Uses Model.createIndexes() (not init()) so the unique constraints are
 * created even when autoIndex is disabled in production.
 *
 * - Never drops indexes and never deletes data.
 * - If an index cannot be built (usually pre-existing duplicates), the error
 *   is logged for that model and the remaining models are still processed;
 *   the server then starts (availability) but the problem is loud in the log.
 *
 * @returns {Promise<{models:number, failed:Array<{model:string,error:string}>}>}
 */
async function ensureDatabaseIndexes() {
  const names = mongoose.modelNames();
  const failed = [];
  for (const name of names) {
    const model = mongoose.model(name);
    try {
      await model.createIndexes();
    } catch (err) {
      failed.push({ model: name, error: err.message });
      console.error(`[db] could not create indexes for ${name}: ${err.message}`);
    }
  }
  if (failed.length) {
    console.error(
      `[db] ${failed.length} model(s) still lack an index (likely duplicate documents). ` +
        'Resolve the duplicates and restart to enforce uniqueness. No data was deleted.'
    );
  }
  return { models: names.length, failed };
}

module.exports = connectDB;
module.exports.ensureDatabaseIndexes = ensureDatabaseIndexes;

