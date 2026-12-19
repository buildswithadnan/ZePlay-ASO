import { GoogleGenAI } from '@google/genai';

const PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-4-hydrogen';
const REQUEST_TIMEOUT_MS = 30_000;

let cachedClient: GoogleGenAI | null = null;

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
