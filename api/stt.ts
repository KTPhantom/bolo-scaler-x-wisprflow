import {
  checkRateLimit,
  fetchWithTimeout,
  getRoomIdHeader,
  sendError,
  type ProxyRequest,
  type ProxyResponse,
} from './_utils';

export default async function handler(req: ProxyRequest, res: ProxyResponse) {
  if (req.method !== 'POST') {
    sendError(res, 400, 'bad_request', 'Method not allowed');
    return;
  }

  const roomId = getRoomIdHeader(req);
  if (!roomId) {
    sendError(res, 400, 'bad_request', 'Missing x-room-id header');
    return;
  }

  if (!checkRateLimit(roomId)) {
    sendError(res, 429, 'rate_limited', 'Rate limit exceeded');
    return;
  }

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    sendError(res, 502, 'upstream_error', 'STT provider not configured');
    return;
  }

  const body = req.body as { audioBase64?: string; language?: string } | undefined;
  if (!body?.audioBase64) {
    sendError(res, 400, 'bad_request', 'Missing audio payload');
    return;
  }

  try {
    const upstream = await fetchWithTimeout(
      'https://api.sarvam.ai/speech-to-text',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': apiKey,
        },
        body: JSON.stringify({
          audio: body.audioBase64,
          language_code: body.language === 'ta' ? 'ta-IN' : body.language === 'en' ? 'en-IN' : 'hi-IN',
        }),
      },
      8000
    );

    if (!upstream.ok) {
      sendError(res, 502, 'upstream_error', 'STT upstream error');
      return;
    }

    const data = (await upstream.json()) as { transcript?: string };
    const text = (data.transcript ?? '').trim();
    const words = text
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => ({ text: w, confidence: 0.9, startMs: 0, endMs: 0 }));

    res.status(200).json({
      text,
      words,
      avgConfidence: words.length > 0 ? 0.9 : 0,
      durationMs: 0,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      sendError(res, 504, 'upstream_timeout', 'STT request timed out');
      return;
    }
    sendError(res, 502, 'upstream_error', 'STT request failed');
  }
}
