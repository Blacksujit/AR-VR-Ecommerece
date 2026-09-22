const redis = require('redis');

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

let client = null;
let initialized = false;

function createClient() {
  const c = redis.createClient({
    url: REDIS_URL,
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 1) return new Error('Redis connection failed after retries');
        return Math.min(Math.max(retries * 1000, 1000), 5000);
      },
      connectTimeout: 2000,
      timeout: 5000,
    },
  });
  let warned = false;
  c.on('error', () => {
    if (!warned) {
      warned = true;
    }
  });
  c.on('connect', () => console.log('[Redis] Connected'));
  c.on('reconnecting', () => {
    if (!warned) {
      warned = true;
      console.log('[Redis] Reconnecting... (Redis may not be running, caching disabled)');
    }
  });
  return c;
}

async function initRedis() {
  if (initialized) return client;
  try {
    client = createClient();
    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Redis connect timeout after 5s')), 5000)
    );
    await Promise.race([client.connect(), timeout]);
    initialized = true;
    console.log('[Redis] Ready at', REDIS_URL);
  } catch (err) {
    console.warn('[Redis] Redis not available, caching disabled:', err.message);
    try { await client.quit(); } catch {}
    client = null;
    initialized = true;
  }
  return client;
}

function getClient() {
  if (!client || !client.isOpen) return null;
  return client;
}

async function get(key) {
  const c = getClient();
  if (!c) return null;
  try {
    const val = await c.get(key);
    return val ? JSON.parse(val) : null;
  } catch {
    return null;
  }
}

async function set(key, value, ttlSeconds = 300) {
  const c = getClient();
  if (!c) return false;
  try {
    await c.setEx(key, ttlSeconds, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

async function del(key) {
  const c = getClient();
  if (!c) return false;
  try {
    await c.del(key);
    return true;
  } catch {
    return false;
  }
}

async function invalidatePattern(pattern) {
  const c = getClient();
  if (!c) return 0;
  try {
    let cursor = '0';
    let removed = 0;
    do {
      const [next, keys] = await c.scan(cursor, { MATCH: pattern, COUNT: 100 });
      if (keys.length) {
        await c.del(keys);
        removed += keys.length;
      }
      cursor = next;
    } while (cursor !== '0');
    return removed;
  } catch {
    return 0;
  }
}

const CACHE = {
  product: (id) => `product:${id}`,
  productList: (page, limit, ...filters) => `products:${page}:${limit}:${filters.join(',')}`,
  category: (slug) => `category:${slug}`,
  categories: () => 'categories:all',
  featured: (limit) => `featured:${limit}`,
  search: (q) => `search:${q}`,
};

const TTL = {
  productDetail: 900,
  productList: 300,
  category: 600,
  categories: 900,
  featured: 300,
  search: 120,
};

async function disconnect() {
  if (client) {
    await client.quit();
    initialized = false;
    client = null;
  }
}

module.exports = {
  initRedis,
  getClient,
  get,
  set,
  del,
  invalidatePattern,
  disconnect,
  CACHE,
  TTL,
};
