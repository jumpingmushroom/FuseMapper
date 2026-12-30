const API_BASE = '/api';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Every failure becomes an ApiError with a readable message; status 0 means the server wasn't reached. */
async function request<T>(endpoint: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, init);
  } catch {
    throw new ApiError(0, "Couldn't reach the server. Check that FuseMapper is running.");
  }

  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    throw new ApiError(
      response.status,
      body?.message || `The server gave an unexpected response (${response.status}). Check that FuseMapper is running.`,
      body?.code
    );
  }
  return body.data;
}

const withBody = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const get = <T>(endpoint: string) => request<T>(endpoint);

export const post = <T>(endpoint: string, body: unknown) => request<T>(endpoint, withBody('POST', body));

export const patch = <T>(endpoint: string, body: unknown) => request<T>(endpoint, withBody('PATCH', body));

export const del = <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' });
