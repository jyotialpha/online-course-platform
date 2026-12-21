// Lightweight in-memory TTL response cache with in-flight request deduplication
const cache = new Map();
const inflight = new Map();

export const getCached = (key) => {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.data;
};

export const setCached = (key, data, ttlMs = 30000) => {
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  return data;
};

export const invalidateCache = (prefix) => {
  if (!prefix) {
    cache.clear();
    return;
  }
  for (const key of cache.keys()) {
    if (key.startsWith(prefix)) {
      cache.delete(key);
    }
  }
};

export const cachedFetch = async (key, fetcher, ttlMs = 30000) => {
  const hit = getCached(key);
  if (hit !== undefined) return hit;

  if (inflight.has(key)) {
    return inflight.get(key);
  }

  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      setCached(key, data, ttlMs);
      inflight.delete(key);
      return data;
    })
    .catch((err) => {
      inflight.delete(key);
      throw err;
    });

  inflight.set(key, promise);
  return promise;
};
