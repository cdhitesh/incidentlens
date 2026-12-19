import { env } from '../config/env.js';

const LLM_TIMEOUT_MS = 30 * 1000;

// A failed AI call. `reason` is a stable code that is saved as the analysis fallbackReason.
export class LlmError extends Error {
  constructor(reason, message = reason) {
    super(message);
    this.reason = reason;
  }
}

export function isLlmConfigured() {
  return Boolean(env.LLM_API_KEY && env.LLM_MODEL);
}

// Sends chat messages to an OpenAI-compatible API and returns the reply text.
// The API key is only sent in the Authorization header and is never logged or returned.
export async function askLlm(messages) {
  let res;
  try {
    res = await fetch(`${env.LLM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.LLM_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: env.LLM_MODEL, messages, temperature: 0.2 }),
      signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    });
  } catch (err) {
    if (err.name === 'TimeoutError') throw new LlmError('AI_TIMEOUT');
    throw new LlmError('AI_REQUEST_FAILED', err.message);
  }
  if (!res.ok) throw new LlmError('AI_REQUEST_FAILED', `AI API answered with status ${res.status}`);

  const body = await res.json().catch(() => null);
  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new LlmError('AI_INVALID_RESPONSE');
  return content;
}
