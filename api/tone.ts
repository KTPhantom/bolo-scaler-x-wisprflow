import {
  checkRateLimit,
  fetchWithTimeout,
  getRoomIdHeader,
  sendError,
  type ProxyRequest,
  type ProxyResponse,
} from './_utils';

const VALID_TONES = new Set([
  'neutral',
  'warm',
  'playful',
  'serious',
  'urgent',
  'apologetic',
]);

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

  const body = req.body as { text?: string; language?: string } | undefined;
  if (!body?.text || typeof body.text !== 'string') {
    sendError(res, 400, 'bad_request', 'Missing text');
    return;
  }

  const llmKey = process.env.LLM_API_KEY;
  if (!llmKey) {
    sendError(res, 502, 'upstream_error', 'Tone classifier not configured');
    return;
  }

  try {
    const upstream = await fetchWithTimeout(
      'https://api.openai.com/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llmKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Classify the message tone as one of: neutral, warm, playful, serious, urgent, apologetic. Reply with JSON {"tone": "...", "reason": "..."}.',
            },
            { role: 'user', content: body.text },
          ],
        }),
      },
      8000
    );

    if (!upstream.ok) {
      sendError(res, 502, 'upstream_error', 'Tone upstream error');
      return;
    }

    const data = (await upstream.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content ?? '{}';
    const parsed = JSON.parse(rawContent) as { tone?: string; reason?: string };
    const tone =
      parsed.tone && VALID_TONES.has(parsed.tone) ? parsed.tone : 'neutral';

    res.status(200).json({
      tone,
      reason: parsed.reason || `Suggested ${tone}`,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      sendError(res, 504, 'upstream_timeout', 'Tone request timed out');
      return;
    }
    sendError(res, 502, 'upstream_error', 'Tone request failed');
  }
}
