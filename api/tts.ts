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

  const body = req.body as
    | { text?: string; language?: string; tone?: string; voiceId?: string }
    | undefined;

  if (!body?.text || typeof body.text !== 'string') {
    sendError(res, 400, 'bad_request', 'Missing text');
    return;
  }

  const elevenKey = process.env.ELEVENLABS_API_KEY;
  if (!elevenKey) {
    sendError(res, 502, 'upstream_error', 'TTS provider not configured');
    return;
  }

  const voiceId = body.voiceId || '21m00Tcm4TlvDq8ikWAM';

  try {
    const upstream = await fetchWithTimeout(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': elevenKey,
        },
        body: JSON.stringify({
          text: body.text,
          model_id: 'eleven_multilingual_v2',
        }),
      },
      8000
    );

    if (!upstream.ok) {
      sendError(res, 502, 'upstream_error', 'TTS upstream error');
      return;
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.status(200).json({
      audioBase64: buf.toString('base64'),
      mime: 'audio/mpeg',
      durationMs: Math.max(1000, body.text.split(/\s+/).length * 360),
      wordTimings: null,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      sendError(res, 504, 'upstream_timeout', 'TTS request timed out');
      return;
    }
    sendError(res, 502, 'upstream_error', 'TTS request failed');
  }
}
