import { GoogleGenAI } from '@google/genai';

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';
const REQUEST_TIMEOUT_MS = 30_000;

let cachedClient: GoogleGenAI | null = null;

function getProvider(): 'gemini' | 'openai-compatible' {
  const provider = process.env.AI_PROVIDER || 'gemini';
  if (provider !== 'gemini' && provider !== 'openai-compatible') {
    throw new Error('AI_PROVIDER must be "gemini" or "openai-compatible".');
  }
  return provider;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: REQUEST_TIMEOUT_MS,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedClient;
}

function parseJsonResponse<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(unfenced) as T;
}

async function runOpenAICompatibleInteraction<T>(params: {
  input:
    | string
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      >;
  systemInstruction: string;
}): Promise<T> {
  const baseUrl = process.env.OPENAI_COMPATIBLE_BASE_URL;
  const model = process.env.OPENAI_COMPATIBLE_MODEL;
  if (!baseUrl || !model) {
    throw new Error(
      'OPENAI_COMPATIBLE_BASE_URL and OPENAI_COMPATIBLE_MODEL must be configured when AI_PROVIDER is "openai-compatible".'
    );
  }

  let endpoint: URL;
  try {
    endpoint = new URL(`${baseUrl.replace(/\/+$/, '')}/chat/completions`);
  } catch {
    throw new Error('OPENAI_COMPATIBLE_BASE_URL must be a valid HTTP(S) URL.');
  }
  if (endpoint.protocol !== 'http:' && endpoint.protocol !== 'https:') {
    throw new Error('OPENAI_COMPATIBLE_BASE_URL must use HTTP or HTTPS.');
  }

  const inputContent =
    typeof params.input === 'string'
      ? params.input
      : params.input.map((block) =>
        block.type === 'text'
          ? { type: 'text', text: block.text }
          : {
              type: 'image_url',
              image_url: { url: `data:${block.mime_type};base64,${block.data}` },
            }
      );
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.OPENAI_COMPATIBLE_API_KEY
          ? { Authorization: 'Bearer ' + process.env.OPENAI_COMPATIBLE_API_KEY }
          : {}),
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: inputContent },
        ],
        response_format: { type: 'json_object' },
        stream: false,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`OpenAI-compatible LLM request failed (${response.status}).`);
    }

    const result = await response.json();
    const raw = result?.choices?.[0]?.message?.content;
    if (typeof raw !== 'string' || !raw.trim()) {
      throw new Error('OpenAI-compatible LLM returned an empty structured response.');
    }
    return parseJsonResponse<T>(raw);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('OpenAI-compatible LLM request timed out after 30 seconds.');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function runStructuredInteraction<T>(params: {
  input:
    | string
    | Array<
        | { type: 'text'; text: string }
        | { type: 'image'; mime_type: string; data: string }
      >;
  systemInstruction: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<T> {
  if (getProvider() === 'openai-compatible') {
    return runOpenAICompatibleInteraction<T>(params);
  }

  const ai = getGeminiClient();
  const modelOrder = [PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown;

  for (let i = 0; i < modelOrder.length; i++) {
    const model = modelOrder[i];
    const effectiveThinkingLevel =
      model === 'gemini-4-hydrogen' && params.thinkingLevel === 'minimal'
        ? 'low'
        : params.thinkingLevel;

    try {
      const interaction = await ai.interactions.create({
        model,
        input: params.input,
        system_instruction: params.systemInstruction,
        generation_config: effectiveThinkingLevel
          ? { thinking_level: effectiveThinkingLevel }
          : undefined,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('Gemini returned an empty structured response.');
      }
      return parseJsonResponse<T>(raw);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('500') ||
        msg.toLowerCase().includes('timeout') ||
        msg.toLowerCase().includes('high demand');

      if (!isTransient || i === modelOrder.length - 1) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400));
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Gemini request failed.');
}
