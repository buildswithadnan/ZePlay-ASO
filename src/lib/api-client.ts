import { getActiveIdToken } from '@/lib/firebase/auth';

const CLIENT_TIMEOUT_MS = 45_000;

export async function authorizedPost<TResponse>(
  path: string,
  payload: unknown
): Promise<TResponse> {
  const token = await getActiveIdToken();
  if (!token) {
    throw new Error('Your Google session is not active. Please sign in again.');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(errBody.error || `Request failed (${response.status})`);
    }

    return (await response.json()) as TResponse;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'The AI request timed out after 45 seconds. Please try again with fewer or smaller screenshots.'
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
