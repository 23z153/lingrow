process.env.NODE_ENV = 'test';
process.env.ALLOW_TEST_REGISTRATION = '1';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-do-not-use-in-prod';
require('dotenv').config();
process.env.NODE_ENV = 'test';
process.env.ALLOW_TEST_REGISTRATION = '1';
// Jest-compat shim: upstream suites (exam/reading/speaking) use jest.fn /
// jest.setTimeout; this repo runs Vitest (globals + 30s timeouts configured).
// Lazy: resolve vi at call time (setup runs before the vi global is wired).
if (!global.jest) {
  global.jest = {
    fn: (...args) => {
      const v = globalThis.vi;
      if (v && typeof v.fn === 'function') return v.fn(...args);
      return (...a) => undefined;
    },
    setTimeout: () => {},
  };
}
const dns = require('dns');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch (_) {}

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

    const db = dbName || 'lingrow_test';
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

let mongod;
let connected = false;

beforeAll(async () => {
  const baseUri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI || process.env.MONGO_URI;
  let remoteUri = null;
  if (baseUri) {
    const isLocal = baseUri.includes('127.0.0.1') || baseUri.includes('localhost');
    if (isLocal) {
      const root = baseUri.split('?')[0].replace(/\/+$/, '').replace(/\/lingrow_ai$/, '');
      remoteUri = `${root}/lingrow_test`;
    } else {
      const [basePart, queryPart] = baseUri.split('?');
      const root = basePart.replace(/\/+$/, '').replace(/\/lingrow_ai$/, '');
      remoteUri = `${root}/lingrow_test${queryPart ? '?' + queryPart : ''}`;
    }
  }
  if (remoteUri) {
    try {
      await mongoose.connect(remoteUri, { serverSelectionTimeoutMS: 5000 });
      connected = true;
    } catch (e) {
      if (remoteUri.startsWith('mongodb+srv://')) {
        const directUri = convertSrvToDirectUri(remoteUri);
        if (directUri) {
          try {
            await mongoose.connect(directUri, { serverSelectionTimeoutMS: 5000 });
            connected = true;
          } catch (_) {}
        }
      }
    }
  }
  // Try local MongoDB first if running
  if (!connected) {
    try {
      await mongoose.connect('mongodb://127.0.0.1:27017/lingrow_test', { serverSelectionTimeoutMS: 1500 });
      connected = true;
    } catch (e) {}
  }

  if (!connected) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        mongod = await MongoMemoryServer.create({
          instance: {
            ip: '127.0.0.1',
            launchTimeout: 12000,
          },
        });
        await mongoose.connect(mongod.getUri(), { serverSelectionTimeoutMS: 5000 });
        connected = true;
        break;
      } catch (err) {
        if (attempt === 1) {
          console.warn('[test:setup] MongoMemoryServer failed to start:', err.message);
        }
      }
    }
  }

  // Wait for every model's indexes (unique constraints) before the first test
  // runs. At this point the test file is fully loaded, so all its models are
  // registered. A failed build is reported, never silently ignored.
  if (connected) {
    for (const model of Object.values(mongoose.models)) {
      try {
        await model.init();
      } catch (err) {
        console.warn(`[test:setup] could not build indexes for ${model.modelName}: ${err.message}`);
      }
    }
  }
}, 30000);

afterEach(async () => {
  if (!connected || mongoose.connection.readyState !== 1) return;
  if (!mongoose.connection.name || !mongoose.connection.name.includes('test')) return;
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    try {
      await collections[key].deleteMany({});
    } catch (e) {}
  }
});

afterAll(async () => {
  if (connected && mongoose.connection.readyState === 1) {
    try {
      if (mongoose.connection.name && mongoose.connection.name.includes('test')) {
        await mongoose.connection.dropDatabase();
      }
      await mongoose.connection.close();
    } catch (e) {}
  }
  if (mongod) {
    try {
      await mongod.stop();
    } catch (e) {}
  }
});
