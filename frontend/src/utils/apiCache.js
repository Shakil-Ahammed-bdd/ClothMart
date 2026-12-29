// frontend/src/utils/apiCache.js
// Lightweight in-memory Stale-While-Revalidate (SWR) cache with in-flight request deduplication.
// STRICT SECURITY RULE: Only use for PUBLIC storefront data (categories, config, public retail products).
// NEVER cache authenticated user profiles, carts, wishlists, orders, or wholesale private data.

const cacheStore = new Map();
const inFlightStore = new Map();

export const DEFAULT_FRESH_MS = 60 * 1000;      // 1 minute fresh
export const DEFAULT_STALE_MS = 5 * 60 * 1000;  // 5 minutes usable while revalidating

export function buildCacheKey(prefix, params = null) {
  if (!params || typeof params !== 'object') return prefix;
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0) return prefix;
  return `${prefix}?${entries.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&')}`;
}

export function getCachedData(key, maxAgeMs = DEFAULT_STALE_MS) {
  const entry = cacheStore.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > maxAgeMs) {
    cacheStore.delete(key);
    return null;
  }
  return entry.data;
}

export function setCachedData(key, data) {
  cacheStore.set(key, { data, ts: Date.now() });
}

export function isCacheFresh(key, freshMs = DEFAULT_FRESH_MS) {
  const entry = cacheStore.get(key);
  if (!entry) return false;
  return Date.now() - entry.ts < freshMs;
}

/**
 * Deduplicate identical concurrent requests and store result in cache.
 */
export function fetchWithCache(key, fetcher, { freshMs = DEFAULT_FRESH_MS, force = false } = {}) {
  if (!force && isCacheFresh(key, freshMs)) {
    return Promise.resolve(cacheStore.get(key).data);
  }
  if (!force && inFlightStore.has(key)) {
    return inFlightStore.get(key);
  }

  const promise = Promise.resolve()
    .then(fetcher)
    .then((data) => {
      setCachedData(key, data);
      return data;
    })
    .finally(() => {
      inFlightStore.delete(key);
    });

  inFlightStore.set(key, promise);
  return promise;
}

/**
 * Invalidate cache entries matching a prefix (or all entries if no prefix provided).
 */
export function invalidateCache(prefix = '') {
  if (!prefix) {
    cacheStore.clear();
    return;
  }
  for (const key of cacheStore.keys()) {
    if (key.startsWith(prefix)) {
      cacheStore.delete(key);
    }
  }
}

// Automatically invalidate public product caches whenever stock updates occur
if (typeof window !== 'undefined') {
  window.addEventListener('clothmart:stock-updated', () => {
    invalidateCache('/products/retail');
  });
}
