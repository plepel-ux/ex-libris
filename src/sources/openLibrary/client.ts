import { SourceError } from '../types';

export interface ClientConfig {
  userAgent: string;
  minIntervalMs: number;
  timeoutMs: number;
  fetchImpl: typeof fetch;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
}

const config: ClientConfig = {
  userAgent: 'ExLibris/0.1 (private non-commercial Android app)',
  minIntervalMs: 1000, // Open Library: 1 request/second without contact details
  timeoutMs: 10000,
  fetchImpl: (...args) => fetch(...args),
  now: () => Date.now(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
};

export function configureClient(patch: Partial<ClientConfig>): void {
  Object.assign(config, patch);
}

// ---- throttle: requests start at least minIntervalMs apart ----
let nextSlot = 0;
async function waitForSlot(): Promise<void> {
  const now = config.now();
  const start = Math.max(now, nextSlot);
  nextSlot = start + config.minIntervalMs;
  if (start > now) await config.sleep(start - now);
}

export function resetThrottle(): void {
  nextSlot = 0;
}

// ---- small LRU cache for the current app session ----
const cache = new Map<string, unknown>();
const MAX_CACHE = 50;

function cacheGet(url: string): unknown | undefined {
  if (!cache.has(url)) return undefined;
  const v = cache.get(url);
  cache.delete(url);
  cache.set(url, v);
  return v;
}

function cacheSet(url: string, v: unknown): void {
  cache.set(url, v);
  if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value as string);
}

export function clearCache(): void {
  cache.clear();
}

function isAbort(e: unknown): boolean {
  return (e as { name?: string })?.name === 'AbortError';
}

/**
 * GET JSON with throttling, timeout, caching and friendly error kinds.
 * Returns null for 404. Retries once on network errors (not on HTTP errors).
 */
export async function getJson(url: string, signal?: AbortSignal, attempt = 0): Promise<unknown | null> {
  const cached = cacheGet(url);
  if (cached !== undefined) return cached;
  if (signal?.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });

  await waitForSlot();
  if (signal?.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, config.timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  let res: Response;
  try {
    res = await config.fetchImpl(url, {
      headers: { Accept: 'application/json', 'User-Agent': config.userAgent },
      signal: controller.signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    if (timedOut) throw new SourceError('timeout');
    if (isAbort(e)) throw e;
    if (attempt === 0) return getJson(url, signal, 1);
    throw new SourceError('offline', String((e as Error)?.message ?? e));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }

  if (res.status === 404) {
    cacheSet(url, null);
    return null;
  }
  if (res.status === 429 || res.status === 403) throw new SourceError('rate_limit');
  if (!res.ok) throw new SourceError('server', `HTTP ${res.status}`);
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new SourceError('invalid');
  }
  cacheSet(url, body);
  return body;
}
