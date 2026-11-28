import { describe, expect, it } from 'vitest';
import { extractJsonFromText, fetchWithRetry, normalizeLocalAiUrls } from './aiService';

describe('aiService', () => {
  it('コードフェンス付きや前後にテキストがあるJSON応答を正しく抽出できる', () => {
    const fenced = '```json\n{"characters":[{"name":"メロス"}]}\n```';
    expect(extractJsonFromText<{ characters: Array<{ name: string }> }>(fenced)).toEqual({
      characters: [{ name: 'メロス' }],
    });

    const noisy = 'こちらが結果です:\n{"translations":[{"index":0,"text":"Melos was furious."}]}\n以上です。';
    expect(
      extractJsonFromText<{ translations: Array<{ index: number; text: string }> }>(noisy),
    ).toEqual({
      translations: [{ index: 0, text: 'Melos was furious.' }],
    });
  });

  it('HTTP 503が一時的に発生しても自動リトライして成功できる', async () => {
    let calls = 0;
    const retries: number[] = [];

    const mockFetch: typeof fetch = async () => {
      calls++;
      if (calls <= 2) {
        return new Response('Service Unavailable', { status: 503 });
      }
      return new Response('{"ok":true}', { status: 200 });
    };

    const res = await fetchWithRetry(
      'https://example.com/api',
      { method: 'POST' },
      {
        maxRetries: 3,
        baseDelayMs: 5,
        fetchImpl: mockFetch,
        onRetry: (attempt) => retries.push(attempt),
      },
    );

    expect(res.status).toBe(200);
    expect(calls).toBe(3);
    expect(retries).toEqual([1, 2]);
  });

  it('ローカル/Colab AI のURLを /v1 付きとルートに正しく正規化できる', () => {
    expect(normalizeLocalAiUrls('http://127.0.0.1:11434')).toEqual({
      v1Base: 'http://127.0.0.1:11434/v1',
      rootBase: 'http://127.0.0.1:11434',
    });
    expect(normalizeLocalAiUrls('https://demo.trycloudflare.com/v1/')).toEqual({
      v1Base: 'https://demo.trycloudflare.com/v1',
      rootBase: 'https://demo.trycloudflare.com',
    });
  });
});
