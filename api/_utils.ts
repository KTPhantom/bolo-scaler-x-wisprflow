export type ProxyErrorCode =
  | 'rate_limited'
  | 'upstream_timeout'
  | 'upstream_error'
  | 'bad_request';

export interface ProxyRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

export interface ProxyResponse {
  status: (code: number) => ProxyResponse;
  json: (payload: unknown) => void;
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;
const roomBuckets = new Map<string, { count: number; resetAt: number }>();

export function getRoomIdHeader(req: ProxyRequest): string | null {
  const raw = req.headers['x-room-id'];
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val || typeof val !== 'string' || !val.trim()) {
    return null;
  }
  return val.trim();
}

export function checkRateLimit(roomId: string): boolean {
  const now = Date.now();
  const bucket = roomBuckets.get(roomId);
  if (!bucket || now > bucket.resetAt) {
    roomBuckets.set(roomId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) {
    return false;
  }
  bucket.count += 1;
  return true;
}

export function sendError(
  res: ProxyResponse,
  status: number,
  code: ProxyErrorCode,
  message: string
): void {
  res.status(status).json({ error: { code, message } });
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
