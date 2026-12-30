import { afterEach, expect, it, vi } from 'vitest';
import { get } from './client';

afterEach(() => vi.unstubAllGlobals());

it.each([
  ['network failure', () => Promise.reject(new TypeError('Failed to fetch')), 0, /Couldn't reach the server/],
  ['empty 500 from a proxy', async () => new Response('', { status: 500 }), 500, /unexpected response \(500\)/],
  ['HTML instead of JSON', async () => new Response('<html>'), 200, /unexpected response/],
  ['server message', async () => new Response('{"message":"Panel not found"}', { status: 404 }), 404, /^Panel not found$/],
])('turns a %s into a readable ApiError', async (_name, fetchImpl, status, message) => {
  vi.stubGlobal('fetch', fetchImpl);
  await expect(get('/panels')).rejects.toMatchObject({ name: 'ApiError', status, message: expect.stringMatching(message) });
});
